import 'server-only';

import { and, asc, eq, gt, inArray, isNull, lt, lte, notExists, or, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import {
  conversationMessages,
  conversations,
  hostApplicationDocuments,
  hostApplications,
  hostLeads,
  type HostLeadDocument,
} from '@/db/schema';
import { reportError } from '@/lib/log';
import { getWhatsAppTemplate, whatsappPayload } from '@/lib/notifications/whatsapp';
import { whatsappContentSid } from '@/lib/notifications/whatsapp/provider';
import { getSupabaseServiceStorage } from '@/lib/supabase/server';
import { sendSupportTemplate } from '@/features/conversations/inbound';
import { KYC_DOCUMENTS_BUCKET } from '@/features/host-applications/lib/documents';
import type { HostApplicationStatus } from '@/features/host-applications/types';
import { FOLLOWUP_MAX, type HostLeadStage } from '@/features/host-leads/types';

/**
 * What happens to a prospective host after the chat goes quiet
 * (2026-12 host recruiter, PR 3). Three hourly jobs, all bounded and
 * idempotent:
 *
 *  - **Follow-up.** At most two template messages, about two and six
 *    days after the person last wrote, then silence. BRIEF §2 "never
 *    markety" binds this as much as the agent: no third message, no
 *    countdown, nothing after a person on the team has taken the thread.
 *  - **Stage sync.** The pipeline stage follows the application's
 *    status, never the model's say-so.
 *  - **Expiry.** A lead silent for a month is closed, and whatever it
 *    had sent for an application that was never filed is deleted.
 */

const DAY_MS = 24 * 3_600_000;
export { FOLLOWUP_MAX };
/** Silence before the first and the second message. */
export const FIRST_FOLLOWUP_AFTER_MS = 2 * DAY_MS;
export const SECOND_FOLLOWUP_AFTER_MS = 6 * DAY_MS;
/** The second message never lands closer than this to the first. */
export const FOLLOWUP_MIN_GAP_MS = 3 * DAY_MS;
/** Past this much silence a follow-up is late, not helpful: none is sent. */
export const FOLLOWUP_TOO_LATE_MS = 14 * DAY_MS;
/** A lead silent this long is closed and its unfiled draft deleted. */
export const LEAD_IDLE_EXPIRY_DAYS = 30;
/** Daytime in Riyadh only: nobody wants a business message at 3 a.m. */
export const FOLLOWUP_HOURS_RIYADH = { from: 10, until: 20 } as const;

const FOLLOWUP_TEMPLATE = 'host_lead_followup';

export interface FollowupCandidate {
  nudgeCount: number;
  lastNudgeAt: Date | null;
  /** When the person last wrote (or, failing that, when the lead was saved). */
  lastActivityAt: Date;
}

/** Which follow-up, if any, is due now: 1, 2 or null. */
export function followupDue(lead: FollowupCandidate, now: Date): 1 | 2 | null {
  const idle = now.getTime() - lead.lastActivityAt.getTime();
  if (idle >= FOLLOWUP_TOO_LATE_MS) return null;
  if (lead.nudgeCount === 0) return idle >= FIRST_FOLLOWUP_AFTER_MS ? 1 : null;
  if (lead.nudgeCount === 1) {
    const sinceFirst = lead.lastNudgeAt
      ? now.getTime() - lead.lastNudgeAt.getTime()
      : Number.POSITIVE_INFINITY;
    return idle >= SECOND_FOLLOWUP_AFTER_MS && sinceFirst >= FOLLOWUP_MIN_GAP_MS ? 2 : null;
  }
  return null;
}

export function inFollowupHours(now: Date): boolean {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Riyadh',
      hour: 'numeric',
      hour12: false,
    }).format(now),
  );
  return hour >= FOLLOWUP_HOURS_RIYADH.from && hour < FOLLOWUP_HOURS_RIYADH.until;
}

/**
 * Send the follow-ups that are due. Returns how many went out.
 *
 * Only to a lead that told us what they would host (`qualified`) or
 * opened an application (`applying`), on a thread the agent still owns,
 * whose sender is not already a host. The count is claimed BEFORE the
 * send, so a crash between the two can lose a message but never send
 * one twice. Skipped entirely for a locale whose template has no
 * approved Content SID: counting a message nobody received would use up
 * the person's two follow-ups on nothing.
 */
export async function sendLeadFollowups(
  now: Date = new Date(),
  limit = 25,
  stop: () => boolean = () => false,
): Promise<number> {
  if (!inFollowupHours(now)) return 0;
  const template = getWhatsAppTemplate(FOLLOWUP_TEMPLATE);
  if (!template) return 0;

  const rows = await db
    .select({
      leadId: hostLeads.id,
      nudgeCount: hostLeads.nudgeCount,
      lastNudgeAt: hostLeads.lastNudgeAt,
      createdAt: hostLeads.createdAt,
      conversationId: conversations.id,
      address: conversations.address,
      locale: conversations.locale,
      lastInboundAt: conversations.lastInboundAt,
    })
    .from(hostLeads)
    .innerJoin(conversations, eq(hostLeads.conversationId, conversations.id))
    .where(
      and(
        inArray(hostLeads.stage, ['qualified', 'applying']),
        lt(hostLeads.nudgeCount, FOLLOWUP_MAX),
        eq(conversations.state, 'bot'),
        isNull(conversations.hostId),
        lte(conversations.lastInboundAt, new Date(now.getTime() - FIRST_FOLLOWUP_AFTER_MS)),
        // The too-late cutoff belongs in SQL, not only in `followupDue`:
        // filtered after the LIMIT, leads silent past it (oldest first)
        // would fill every batch and starve the ones still due.
        gt(conversations.lastInboundAt, new Date(now.getTime() - FOLLOWUP_TOO_LATE_MS)),
        // So does the rest of "is it due" (2026-12-25 scan): a lead that
        // has had its first message and is not yet owed the second is
        // not a candidate, and enough of them, oldest first, would fill
        // the batch the same way. `followupDue` below stays the arbiter.
        or(
          eq(hostLeads.nudgeCount, 0),
          and(
            lte(conversations.lastInboundAt, new Date(now.getTime() - SECOND_FOLLOWUP_AFTER_MS)),
            or(
              isNull(hostLeads.lastNudgeAt),
              lte(hostLeads.lastNudgeAt, new Date(now.getTime() - FOLLOWUP_MIN_GAP_MS)),
            ),
          ),
        ),
        // "Nothing after a person on the team has taken the thread" has
        // to outlive the take-over itself: a thread handed back to the
        // agent, or closed and reopened by a later message, is `bot`
        // again, and a template then landed on top of whatever the
        // person and our colleague had agreed. A thread a person has
        // written in is theirs to follow up.
        notExists(
          db
            .select({ one: sql`1` })
            .from(conversationMessages)
            .where(
              and(
                eq(conversationMessages.conversationId, conversations.id),
                eq(conversationMessages.author, 'admin'),
              ),
            ),
        ),
      ),
    )
    .orderBy(asc(conversations.lastInboundAt))
    .limit(limit);

  let sent = 0;
  for (const row of rows) {
    if (stop()) break;
    const due = followupDue(
      {
        nudgeCount: row.nudgeCount,
        lastNudgeAt: row.lastNudgeAt,
        lastActivityAt: row.lastInboundAt ?? row.createdAt,
      },
      now,
    );
    if (!due) continue;
    const payload = whatsappPayload(FOLLOWUP_TEMPLATE, row.locale, {});
    if (payload.invalid || !whatsappContentSid(payload.template, row.locale)) continue;

    const claimed = await db
      .update(hostLeads)
      .set({ nudgeCount: due, lastNudgeAt: now, updatedAt: now })
      .where(and(eq(hostLeads.id, row.leadId), eq(hostLeads.nudgeCount, due - 1)))
      .returning({ id: hostLeads.id });
    if (claimed.length === 0) continue;

    try {
      const result = await sendSupportTemplate({
        conversationId: row.conversationId,
        address: row.address,
        locale: row.locale,
        type: FOLLOWUP_TEMPLATE,
        templateId: FOLLOWUP_TEMPLATE,
        vars: {},
        dedupeKey: `${FOLLOWUP_TEMPLATE}:${row.leadId}:${due}`,
        // The thread shows, and the agent later reads, what was actually said.
        transcript: template.locales[row.locale].body,
      });
      if (result.ok) sent += 1;
      else reportError(new Error(result.error), { surface: 'host-leads:followup:send' });
    } catch (error) {
      reportError(error, { surface: 'host-leads:followup:send', leadId: row.leadId });
    }
  }
  return sent;
}

/**
 * Delete what an unfiled application left behind: the staged documents
 * (objects first, then the row — a cleared row with a surviving object
 * would be an ID scan nothing points at) and the saved answers. Returns
 * false, changing nothing, when there are documents but no storage
 * client to delete them with.
 */
export async function purgeLeadDraft(
  leadId: string,
  documents: readonly HostLeadDocument[],
): Promise<boolean> {
  const keys = documents.map((d) => d.objectKey);
  if (keys.length > 0) {
    const storage = getSupabaseServiceStorage();
    if (!storage) return false;
    // Never delete a file an application row points at.
    const referenced = await db
      .select({ objectKey: hostApplicationDocuments.objectKey })
      .from(hostApplicationDocuments)
      .where(inArray(hostApplicationDocuments.objectKey, keys));
    const keep = new Set(referenced.map((r) => r.objectKey));
    const remove = keys.filter((key) => !keep.has(key));
    if (remove.length > 0) {
      const { error } = await storage.from(KYC_DOCUMENTS_BUCKET).remove(remove);
      if (error) throw error;
    }
  }
  await db
    .update(hostLeads)
    .set({ draft: {}, identityNumber: null, iban: null, documents: [], updatedAt: new Date() })
    .where(eq(hostLeads.id, leadId));
  return true;
}

/**
 * The stage a lead should be in, given the application found for it, or
 * null to leave it alone.
 *
 * A declined application closes a lead only once it was `submitted`: a
 * lead that is `applying` against a declined application is refiling,
 * and one that is merely `qualified` is a prospect again.
 */
export function stageForApplication(
  stage: HostLeadStage,
  status: HostApplicationStatus,
): HostLeadStage | null {
  if (status === 'approved') return stage === 'approved' ? null : 'approved';
  if (status === 'pending') return stage === 'submitted' ? null : 'submitted';
  return stage === 'submitted' ? 'lost' : null;
}

/**
 * Move leads to the stage their application says. Finds the application
 * by the lead's own link, by the account opened for it, or by the
 * number it was filed from — so someone who asked in the chat and then
 * applied on the web stops being followed up. Returns how many moved.
 */
export async function syncLeadStages(limit = 200): Promise<number> {
  const rows = await db
    .select({
      leadId: hostLeads.id,
      stage: hostLeads.stage,
      documents: hostLeads.documents,
      applicationId: hostApplications.id,
      status: hostApplications.status,
    })
    .from(hostLeads)
    .innerJoin(conversations, eq(hostLeads.conversationId, conversations.id))
    .innerJoin(
      hostApplications,
      or(
        eq(hostApplications.id, hostLeads.applicationId),
        eq(hostApplications.userId, hostLeads.authUserId),
        eq(hostApplications.contactPhone, conversations.address),
      ),
    )
    .where(inArray(hostLeads.stage, ['new', 'qualified', 'applying', 'submitted']))
    .limit(limit);

  let moved = 0;
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.leadId)) continue;
    seen.add(row.leadId);
    const target = stageForApplication(row.stage, row.status);
    if (!target) continue;
    try {
      // Leaving `applying` for a filed application means it was filed
      // elsewhere (the web form): the chat draft is now a stray copy.
      if (row.stage === 'applying' && !(await purgeLeadDraft(row.leadId, row.documents))) continue;
      await db
        .update(hostLeads)
        .set({ stage: target, applicationId: row.applicationId, updatedAt: new Date() })
        .where(and(eq(hostLeads.id, row.leadId), eq(hostLeads.stage, row.stage)));
      moved += 1;
    } catch (error) {
      reportError(error, { surface: 'host-leads:sync', leadId: row.leadId });
    }
  }
  return moved;
}

/**
 * Close leads that have been silent for a month and delete what they
 * sent for an application they never filed. Returns how many closed.
 * Storage first, as in `purgeLeadDraft`: a lead whose documents cannot
 * be deleted this run stays open and is retried next hour.
 */
export async function expireStaleLeads(now: Date = new Date(), limit = 50): Promise<number> {
  const cutoff = new Date(now.getTime() - LEAD_IDLE_EXPIRY_DAYS * DAY_MS);
  const rows = await db
    .select({ leadId: hostLeads.id, stage: hostLeads.stage, documents: hostLeads.documents })
    .from(hostLeads)
    .innerJoin(conversations, eq(hostLeads.conversationId, conversations.id))
    .where(
      and(
        inArray(hostLeads.stage, ['new', 'qualified', 'applying']),
        lte(conversations.lastInboundAt, cutoff),
        lte(hostLeads.createdAt, cutoff),
      ),
    )
    .limit(limit);

  let closed = 0;
  for (const row of rows) {
    try {
      if (!(await purgeLeadDraft(row.leadId, row.documents))) continue;
      await db
        .update(hostLeads)
        .set({ stage: 'lost', updatedAt: new Date() })
        .where(and(eq(hostLeads.id, row.leadId), eq(hostLeads.stage, row.stage)));
      closed += 1;
    } catch (error) {
      reportError(error, { surface: 'host-leads:expire', leadId: row.leadId });
    }
  }
  return closed;
}
