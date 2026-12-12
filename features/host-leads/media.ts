import 'server-only';

import { and, desc, eq, gt, gte, inArray, isNotNull, lte } from 'drizzle-orm';
import { db } from '@/lib/db';
import { conversationMessages, hostLeads } from '@/db/schema';
import { serverEnv } from '@/lib/env';
import { reportError } from '@/lib/log';
import { matchesDeclaredType } from '@/lib/file-signature';
import { getSupabaseServiceStorage } from '@/lib/supabase/server';
import {
  ACCEPTED_DOCUMENT_MIME,
  KYC_DOCUMENTS_BUCKET,
  MAX_DOCUMENT_BYTES,
  kycObjectKey,
  validateDocument,
} from '@/features/host-applications/lib/documents';
import type { HostDocumentType } from '@/features/host-applications/types';
import type { StoredDocument } from '@/features/host-applications/lib/submit-core';

/**
 * Taking a KYC document sent in the WhatsApp thread (2026-12 host
 * recruiter; owner decision: the whole application in the chat).
 *
 * The file goes Twilio → this function → the private `kyc-documents`
 * bucket, under the same checks as an upload on the form. The model
 * never receives the bytes or the link: it is told only that a file
 * arrived, and a person reviews it in /admin/host-applications. Once
 * stored, Twilio's copy is deleted and the link is cleared from the
 * message row, so the bucket is the only place the document exists.
 */

const TWILIO_HOST = 'api.twilio.com';
const FETCH_TIMEOUT_MS = 20_000;

function twilioAuth(): string {
  return `Basic ${Buffer.from(
    `${serverEnv.TWILIO_ACCOUNT_SID}:${serverEnv.TWILIO_AUTH_TOKEN}`,
  ).toString('base64')}`;
}

/**
 * Is this a media link on OUR Twilio account? The link comes from a
 * signed webhook, but the account credentials are about to be sent to
 * it, so it is checked again here rather than trusted from the row.
 */
export function isOwnTwilioMediaUrl(raw: string, accountSid: string): boolean {
  if (!accountSid) return false;
  try {
    const url = new URL(raw);
    return (
      url.protocol === 'https:' &&
      url.hostname === TWILIO_HOST &&
      url.username === '' &&
      url.password === '' &&
      url.pathname.startsWith(`/2010-04-01/Accounts/${accountSid}/Messages/`) &&
      url.pathname.includes('/Media/')
    );
  } catch {
    return false;
  }
}

export type MediaIntakeFailure =
  /** Nothing was sent since our last reply. */
  | 'no_file'
  /** Not a JPEG, PNG, WebP or PDF — or the bytes are not what they claim to be. */
  | 'type'
  /** Over the per-document limit. */
  | 'size'
  /** Twilio or storage is not configured, or one of them failed. */
  | 'unavailable';

export type MediaIntakeResult =
  | { ok: true; document: StoredDocument; extraFilesDiscarded: number }
  | { ok: false; reason: MediaIntakeFailure };

interface PendingMedia {
  id: string;
  mediaUrl: string;
  mediaContentType: string | null;
}

/**
 * Attachments the applicant sent since our last reply, newest first.
 * Bounded to that window on purpose: an older photo in the thread is
 * not an answer to the document the agent just asked for.
 */
async function pendingMedia(conversationId: string): Promise<PendingMedia[]> {
  const [lastOut] = await db
    .select({ createdAt: conversationMessages.createdAt })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.conversationId, conversationId),
        eq(conversationMessages.direction, 'out'),
      ),
    )
    .orderBy(desc(conversationMessages.createdAt))
    .limit(1);
  const rows = await db
    .select({
      id: conversationMessages.id,
      mediaUrl: conversationMessages.mediaUrl,
      mediaContentType: conversationMessages.mediaContentType,
    })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.conversationId, conversationId),
        eq(conversationMessages.direction, 'in'),
        isNotNull(conversationMessages.mediaUrl),
        ...(lastOut ? [gt(conversationMessages.createdAt, lastOut.createdAt)] : []),
      ),
    )
    .orderBy(desc(conversationMessages.createdAt))
    .limit(10);
  return rows.flatMap((r) => (r.mediaUrl ? [{ ...r, mediaUrl: r.mediaUrl }] : []));
}

const baseType = (contentType: string | null) =>
  (contentType ?? '').split(';')[0].trim().toLowerCase();

/**
 * Delete Twilio's copy and clear the link. A failed delete keeps the
 * link so `sweepLeadMedia` can retry it. Returns how many were cleared.
 */
async function discardFromTwilio(media: PendingMedia[]): Promise<number> {
  const cleared: string[] = [];
  for (const item of media) {
    try {
      const res = await fetch(item.mediaUrl, {
        method: 'DELETE',
        headers: { Authorization: twilioAuth() },
        cache: 'no-store',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
      // 404: already gone, which is what we wanted.
      if (res.ok || res.status === 404) cleared.push(item.id);
      else {
        reportError(new Error(`Twilio media delete failed (HTTP ${res.status})`), {
          surface: 'host-leads:media:delete',
          messageId: item.id,
        });
      }
    } catch (error) {
      reportError(error, { surface: 'host-leads:media:delete', messageId: item.id });
    }
  }
  if (cleared.length > 0) {
    await db
      .update(conversationMessages)
      .set({ mediaUrl: null })
      .where(inArray(conversationMessages.id, cleared));
  }
  return cleared.length;
}

/** Never throws: a clean-up failure must not change what the intake answers. */
async function discardQuietly(media: PendingMedia[]): Promise<void> {
  await discardFromTwilio(media).catch((error: unknown) =>
    reportError(error, { surface: 'host-leads:media:discard' }),
  );
}

export interface MediaIntakeInput {
  conversationId: string;
  /** Account the application is filed under — the document's folder in the bucket. */
  userId: string;
  type: HostDocumentType;
}

/**
 * Store the newest document-like attachment of the current batch as
 * `type`. One file per document type, as on the form; any other
 * document-like attachment in the same batch is deleted, and the count
 * is returned so the applicant can be told to combine pages.
 */
export async function intakeDocument(input: MediaIntakeInput): Promise<MediaIntakeResult> {
  const sid = serverEnv.TWILIO_ACCOUNT_SID;
  const storage = getSupabaseServiceStorage();
  if (!sid || !serverEnv.TWILIO_AUTH_TOKEN || !storage) return { ok: false, reason: 'unavailable' };

  try {
    const pending = (await pendingMedia(input.conversationId)).filter((m) =>
      isOwnTwilioMediaUrl(m.mediaUrl, sid),
    );
    if (pending.length === 0) return { ok: false, reason: 'no_file' };
    const documents = pending.filter((m) =>
      ACCEPTED_DOCUMENT_MIME.includes(baseType(m.mediaContentType)),
    );
    // A voice note, a video, a Word file: say so, and leave it alone.
    if (documents.length === 0) return { ok: false, reason: 'type' };
    const [chosen, ...extras] = documents;

    // Twilio answers with a redirect to its media store; fetch follows it
    // and drops the Authorization header on the cross-origin hop.
    const res = await fetch(chosen.mediaUrl, {
      headers: { Authorization: twilioAuth() },
      cache: 'no-store',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) {
      reportError(new Error(`Twilio media fetch failed (HTTP ${res.status})`), {
        surface: 'host-leads:media:fetch',
        messageId: chosen.id,
      });
      return { ok: false, reason: 'unavailable' };
    }
    // A file we refuse is still somebody's identity document: it is not
    // kept, so Twilio's copy goes too.
    // Refuse on the declared length before reading a large body at all.
    if (Number(res.headers.get('content-length') ?? 0) > MAX_DOCUMENT_BYTES) {
      await discardQuietly([chosen]);
      return { ok: false, reason: 'size' };
    }
    const bytes = new Uint8Array(await res.arrayBuffer());
    const contentType =
      baseType(res.headers.get('content-type')) || baseType(chosen.mediaContentType);
    const check = validateDocument({ size: bytes.byteLength, type: contentType });
    if (!check.ok) {
      await discardQuietly([chosen]);
      return { ok: false, reason: check.reason === 'size' ? 'size' : 'type' };
    }
    // A PDF or image by declaration only is refused, as on the form (SEC-05).
    if (!(await matchesDeclaredType(new Blob([bytes]), check.contentType))) {
      await discardQuietly([chosen]);
      return { ok: false, reason: 'type' };
    }

    const objectKey = kycObjectKey(input.userId, input.type, Date.now(), check.ext);
    const uploaded = await storage
      .from(KYC_DOCUMENTS_BUCKET)
      .upload(objectKey, bytes, { contentType: check.contentType, upsert: false });
    if (uploaded.error) {
      reportError(new Error('KYC document upload failed'), {
        surface: 'host-leads:media:upload',
        documentType: input.type,
      });
      return { ok: false, reason: 'unavailable' };
    }

    // Stored. Nothing below may fail the intake: the worst outcome is a
    // Twilio copy that outlives this call, which is reported and retried.
    await discardQuietly([chosen, ...extras]);

    return {
      ok: true,
      document: {
        type: input.type,
        objectKey,
        fileName: `whatsapp-${input.type}.${check.ext}`,
        contentType: check.contentType,
        sizeBytes: bytes.byteLength,
      },
      extraFilesDiscarded: extras.length,
    };
  } catch (error) {
    reportError(error, { surface: 'host-leads:media' });
    return { ok: false, reason: 'unavailable' };
  }
}

/** How long a document may sit at Twilio before the sweep goes after it. */
const MEDIA_SWEEP_MIN_AGE_MS = 3_600_000;

/**
 * Retry the deletes that failed, and catch documents the applicant sent
 * that no tool call picked up. Every document-like attachment received
 * since an application was opened in the chat is an identity document;
 * once it is an hour old it has either been stored or will not be, so
 * Twilio's copy has no purpose. Attachments from before the application
 * was opened (a photo of the farm, a question) are left alone. Returns
 * how many were cleared.
 */
export async function sweepLeadMedia(now: Date = new Date(), limit = 20): Promise<number> {
  const sid = serverEnv.TWILIO_ACCOUNT_SID;
  if (!sid || !serverEnv.TWILIO_AUTH_TOKEN) return 0;
  const rows = await db
    .select({
      id: conversationMessages.id,
      mediaUrl: conversationMessages.mediaUrl,
      mediaContentType: conversationMessages.mediaContentType,
    })
    .from(conversationMessages)
    .innerJoin(hostLeads, eq(hostLeads.conversationId, conversationMessages.conversationId))
    .where(
      and(
        eq(conversationMessages.direction, 'in'),
        isNotNull(conversationMessages.mediaUrl),
        isNotNull(hostLeads.applicationStartedAt),
        gte(conversationMessages.createdAt, hostLeads.applicationStartedAt),
        lte(conversationMessages.createdAt, new Date(now.getTime() - MEDIA_SWEEP_MIN_AGE_MS)),
      ),
    )
    .orderBy(desc(conversationMessages.createdAt))
    .limit(limit);
  const stale = rows.flatMap((r) =>
    r.mediaUrl &&
    isOwnTwilioMediaUrl(r.mediaUrl, sid) &&
    ACCEPTED_DOCUMENT_MIME.includes(baseType(r.mediaContentType))
      ? [{ ...r, mediaUrl: r.mediaUrl }]
      : [],
  );
  return stale.length > 0 ? discardFromTwilio(stale) : 0;
}

/** Best-effort removal of objects the application no longer references. */
export async function removeKycObjects(objectKeys: readonly string[]): Promise<void> {
  if (objectKeys.length === 0) return;
  try {
    await getSupabaseServiceStorage()
      ?.from(KYC_DOCUMENTS_BUCKET)
      .remove([...objectKeys]);
  } catch (error) {
    reportError(error, { surface: 'host-leads:media:cleanup' });
  }
}
