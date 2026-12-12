import 'server-only';

import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { hostLeads, type HostLeadDocument, type HostLeadDraft } from '@/db/schema';
import { decryptPii, encryptPii } from '@/lib/pii-crypto';
import type { HostDocumentType, HostIdentityType } from '@/features/host-applications/types';
import type { ApplicationDraftState } from '@/features/host-leads/checklist';
import type { HostLeadStage } from '@/features/host-leads/types';

/**
 * The application a prospective host is filling in over WhatsApp, kept
 * on their lead row until it is submitted (2026-12 host recruiter).
 *
 * ID number and IBAN are encrypted exactly as on `host_applications`,
 * and everything here is erased from the lead the moment the
 * application is filed — from then on the application row is the only
 * copy. Callers are the agent's tools, one turn per conversation at a
 * time under the conversation lock, so read-then-write cannot race.
 */

export interface LeadApplication extends ApplicationDraftState {
  leadId: string;
  stage: HostLeadStage;
  /** The account the application will be filed under; set by `startApplication`. */
  authUserId: string | null;
  applicationId: string | null;
}

export async function getLeadApplication(conversationId: string): Promise<LeadApplication | null> {
  const [row] = await db
    .select({
      leadId: hostLeads.id,
      stage: hostLeads.stage,
      authUserId: hostLeads.authUserId,
      applicationId: hostLeads.applicationId,
      identityType: hostLeads.identityType,
      city: hostLeads.city,
      draft: hostLeads.draft,
      identityNumber: hostLeads.identityNumber,
      iban: hostLeads.iban,
      documents: hostLeads.documents,
    })
    .from(hostLeads)
    .where(eq(hostLeads.conversationId, conversationId))
    .limit(1);
  if (!row) return null;
  return {
    ...row,
    identityNumber: decryptPii(row.identityNumber),
    iban: decryptPii(row.iban),
  };
}

/** Open the application on this conversation's lead, creating the lead if the agent never saved one. */
export async function startApplication(
  conversationId: string,
  input: { authUserId: string; identityType?: HostIdentityType },
): Promise<void> {
  await db.insert(hostLeads).values({ conversationId }).onConflictDoNothing({
    target: hostLeads.conversationId,
  });
  await db
    .update(hostLeads)
    .set({
      stage: 'applying',
      authUserId: input.authUserId,
      ...(input.identityType ? { identityType: input.identityType } : {}),
      updatedAt: new Date(),
    })
    .where(eq(hostLeads.conversationId, conversationId));
}

/** Validated answers to merge into the draft; an absent key leaves the stored value alone. */
export interface ApplicationDetailsPatch {
  identityType?: HostIdentityType;
  city?: string;
  identityNumber?: string;
  iban?: string;
  draft?: HostLeadDraft;
}

export async function saveApplicationDetails(
  current: LeadApplication,
  patch: ApplicationDetailsPatch,
): Promise<void> {
  await db
    .update(hostLeads)
    .set({
      ...(patch.identityType ? { identityType: patch.identityType } : {}),
      ...(patch.city ? { city: patch.city } : {}),
      ...(patch.identityNumber ? { identityNumber: encryptPii(patch.identityNumber) } : {}),
      ...(patch.iban ? { iban: encryptPii(patch.iban) } : {}),
      ...(patch.draft ? { draft: { ...current.draft, ...patch.draft } } : {}),
      updatedAt: new Date(),
    })
    .where(eq(hostLeads.id, current.leadId));
}

/**
 * Record a document now in the private bucket. One file per type, like
 * the form: a second upload of the same type replaces the first, and
 * the replaced object key is returned so the caller can delete it.
 */
export async function setLeadDocument(
  current: LeadApplication,
  document: HostLeadDocument & { type: HostDocumentType },
): Promise<string | null> {
  const replaced = current.documents.find((d) => d.type === document.type)?.objectKey ?? null;
  const documents = [...current.documents.filter((d) => d.type !== document.type), document];
  await db
    .update(hostLeads)
    .set({ documents, updatedAt: new Date() })
    .where(eq(hostLeads.id, current.leadId));
  return replaced;
}

/**
 * The application is filed: link it, record the consent evidence, and
 * erase the draft. The answers and document keys now live on the
 * application; keeping a second copy on the lead would only be a second
 * place to leak from.
 */
export async function markLeadSubmitted(
  leadId: string,
  input: { applicationId: string; termsMessageId: string | null; acceptedAt: Date },
): Promise<void> {
  await db
    .update(hostLeads)
    .set({
      stage: 'submitted',
      applicationId: input.applicationId,
      termsAcceptedAt: input.acceptedAt,
      termsMessageId: input.termsMessageId,
      draft: {},
      identityNumber: null,
      iban: null,
      documents: [],
      updatedAt: new Date(),
    })
    .where(eq(hostLeads.id, leadId));
}
