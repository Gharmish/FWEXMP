import 'server-only';

import { and, eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { hostApplications, hostApplicationDocuments, hostApplicationEvents } from '@/db/schema';
import { reportError } from '@/lib/log';
import { notifyAdmin } from '@/lib/admin-alerts';
import { decryptPii, encryptPii } from '@/lib/pii-crypto';
import { sendApplicationReceivedEmail } from '@/features/host-applications/lib/application-email';
import type { HostApplicationInput } from '@/features/host-applications/schemas';
import type {
  HostApplicationStatus,
  HostDocumentStatus,
  HostDocumentType,
  HostIdentityType,
} from '@/features/host-applications/types';

/**
 * The part of filing a host application that does not depend on where it
 * came from (2026-12 host recruiter). The web form
 * (`features/host-applications/actions.ts`) and the WhatsApp agent
 * (`features/support-agent/tools.ts`) differ in how they authenticate
 * the applicant and how the documents reach the private bucket; from the
 * moment a validated input and a set of stored documents exist, both
 * run this — the same pattern as `features/bookings/lib/cancel-core.ts`.
 * `submit-core.structure.test.ts` pins that neither writes the tables
 * itself.
 */

/**
 * Anti-nuisance cooldown after a rejection (2026-07 audit L2). Kept
 * deliberately short: rejections usually mean "fix X and refile", and
 * supply is the scarcest resource — a genuine host must be able to come
 * back tomorrow. It only stops same-day refile spam of the review queue.
 */
export const REAPPLY_COOLDOWN_MS = 24 * 60 * 60 * 1000;

/** The applicant's application on file, as much of it as a resubmission needs. */
export interface ExistingApplication {
  id: string;
  status: HostApplicationStatus;
  reviewedAt: Date | null;
  identityType: HostIdentityType;
  identityNumber: string;
  legalName: string | null;
  iban: string | null;
  documents: Array<{ type: HostDocumentType; status: HostDocumentStatus; objectKey: string }>;
}

export async function loadExistingApplication(
  userId: string,
): Promise<ExistingApplication | undefined> {
  return db.query.hostApplications.findFirst({
    where: (a) => eq(a.userId, userId),
    columns: {
      id: true,
      status: true,
      reviewedAt: true,
      identityType: true,
      identityNumber: true,
      legalName: true,
      iban: true,
    },
    with: { documents: { columns: { type: true, status: true, objectKey: true } } },
  });
}

/**
 * Why a new submission must be refused before anything is uploaded or
 * written, or null when it may go ahead.
 *
 * An approved application is a compliance record; changing verified
 * details is admin-mediated (2026-07-28 fourth audit). A just-rejected
 * applicant waits out the cooldown: `reviewedAt` is nulled on every
 * resubmission, so the clock only runs from an actual admin decision.
 */
export function resubmissionBlock(
  existing: Pick<ExistingApplication, 'status' | 'reviewedAt'> | undefined,
  now: number = Date.now(),
): 'already_approved' | 'cooldown' | null {
  if (existing?.status === 'approved') return 'already_approved';
  if (
    existing?.status === 'rejected' &&
    existing.reviewedAt &&
    now - existing.reviewedAt.getTime() < REAPPLY_COOLDOWN_MS
  ) {
    return 'cooldown';
  }
  return null;
}

/**
 * A document verdict was given against the identity on file at the time
 * (2026-10-11, issue #43). When a resubmission changes any of the fields
 * a reviewer checks the documents against, a carried-over `approved`
 * verdict no longer vouches for anything. A value that fails to decrypt
 * comes back verbatim and so compares as changed: the safe side.
 */
export function identityChangedSince(
  existing: ExistingApplication | undefined,
  input: Pick<HostApplicationInput, 'identityType' | 'identityNumber' | 'legalName' | 'iban'>,
): boolean {
  return (
    existing !== undefined &&
    (existing.identityType !== input.identityType ||
      decryptPii(existing.identityNumber) !== input.identityNumber ||
      existing.legalName !== input.legalName ||
      decryptPii(existing.iban) !== input.iban)
  );
}

/** A KYC document already stored in the private bucket. */
export interface StoredDocument {
  type: HostDocumentType;
  objectKey: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface PersistApplicationInput {
  userId: string;
  /** Canonical E.164 phone of the applicant's account. */
  contactPhone: string;
  input: HostApplicationInput;
  existing: ExistingApplication | undefined;
  /** Freshly stored documents; ones not listed keep their row and verdict. */
  documents: readonly StoredDocument[];
}

/**
 * Write the application: upsert by user (a re-submission after rejection
 * updates the same row and resets it to pending), reset carried-over
 * document verdicts when the identity changed, upsert the new documents,
 * and log the `submitted` event — one transaction. Returns the
 * application id. Throws on a database error; the caller owns the
 * failure message.
 */
export async function persistApplication({
  userId,
  contactPhone,
  input,
  existing,
  documents,
}: PersistApplicationInput): Promise<string> {
  const identityChanged = identityChangedSince(existing, input);
  return db.transaction(async (tx) => {
    const applicationValues = {
      contactPhone,
      contactEmail: input.contactEmail ?? null,
      displayName: input.displayName,
      bioEn: input.bioEn,
      // Blank Arabic stays null — the approval step then seeds the host
      // row's notNull bioAr with a fallback marker (admin-actions.ts).
      bioAr: input.bioAr.length > 0 ? input.bioAr : null,
      languages: [...input.languages],
      identityType: input.identityType,
      // Identity + bank PII encrypted at rest (lib/pii-crypto.ts;
      // validated by the zod schema BEFORE encryption).
      identityNumber: encryptPii(input.identityNumber),
      legalName: input.legalName,
      dateOfBirth: input.dateOfBirth ?? null,
      iban: encryptPii(input.iban),
      bankName: input.bankName,
      bankAccountHolder: input.bankAccountHolder,
      vatNumber: input.vatNumber ?? null,
      termsAcceptedAt: new Date(),
      city: input.city,
      region: input.region,
    };

    let applicationId: string;
    if (existing) {
      applicationId = existing.id;
      await tx
        .update(hostApplications)
        .set({
          ...applicationValues,
          // Re-submissions reset to pending for re-review.
          status: 'pending',
          reviewerNotes: null,
          reviewedAt: null,
          updatedAt: new Date(),
        })
        .where(eq(hostApplications.id, existing.id));
    } else {
      const [inserted] = await tx
        .insert(hostApplications)
        .values({ userId, ...applicationValues, status: 'pending' })
        .returning({ id: hostApplications.id });
      applicationId = inserted.id;
    }

    if (existing && identityChanged) {
      await tx
        .update(hostApplicationDocuments)
        .set({
          status: 'pending',
          reviewerNotes: null,
          reviewedByUserId: null,
          reviewedAt: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(hostApplicationDocuments.applicationId, existing.id),
            eq(hostApplicationDocuments.status, 'approved'),
          ),
        );
    }

    // Upsert the freshly-stored documents. A replacement resets the
    // review verdict to pending; untouched documents keep theirs unless
    // the identity changed (above).
    for (const doc of documents) {
      await tx
        .insert(hostApplicationDocuments)
        .values({
          applicationId,
          type: doc.type,
          objectKey: doc.objectKey,
          fileName: doc.fileName,
          contentType: doc.contentType,
          sizeBytes: doc.sizeBytes,
        })
        .onConflictDoUpdate({
          target: [hostApplicationDocuments.applicationId, hostApplicationDocuments.type],
          set: {
            objectKey: doc.objectKey,
            fileName: doc.fileName,
            contentType: doc.contentType,
            sizeBytes: doc.sizeBytes,
            status: 'pending',
            reviewerNotes: null,
            reviewedByUserId: null,
            reviewedAt: null,
            updatedAt: new Date(),
          },
        });
    }

    // Audit row — captures every submission cycle, including
    // resubmissions after rejection. Admin decisions live in
    // admin-actions.ts.
    await tx.insert(hostApplicationEvents).values({
      applicationId,
      event: 'submitted',
      reviewerUserId: null,
      reviewerNotes: null,
    });
    return applicationId;
  });
}

/** Storage keys a submission replaced — the rows no longer reference them. */
export function replacedObjectKeys(
  existing: ExistingApplication | undefined,
  documents: readonly StoredDocument[],
): string[] {
  const byType = new Map((existing?.documents ?? []).map((d) => [d.type, d.objectKey]));
  return documents.map((doc) => byType.get(doc.type)).filter((key): key is string => Boolean(key));
}

/**
 * Tell the team and the applicant. Best-effort; never fails a submit.
 *
 * The admin alert fires on a FIRST submission only (2026-07-28 third
 * audit): `notifyAdmin` has no dedupe of its own and re-submission is
 * unlimited by design, so alerting on each one was an outbound-mail
 * amplifier. Re-submissions still show up in the admin queue. The
 * applicant's receipt goes out every time — it is ledgered, and the
 * applicant can only spam themselves.
 */
export async function announceSubmission(args: {
  userId: string;
  firstSubmission: boolean;
  input: Pick<HostApplicationInput, 'displayName' | 'city' | 'languages' | 'contactEmail'>;
}): Promise<void> {
  const { input } = args;
  if (args.firstSubmission) {
    await notifyAdmin('host_application_submitted', {
      displayName: input.displayName,
      city: input.city,
      languages: input.languages.join(', '),
    });
  }
  try {
    await sendApplicationReceivedEmail({
      contactEmail: input.contactEmail,
      displayName: input.displayName,
      languages: input.languages,
    });
  } catch (error) {
    reportError(error, { surface: 'host-applications:receivedEmail', userId: args.userId });
  }
}
