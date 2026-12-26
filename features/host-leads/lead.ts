import 'server-only';

import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { hostLeads } from '@/db/schema';
import type { SaveHostLeadInput } from '@/features/host-leads/schemas';
import {
  FOLLOWUP_MAX,
  type HostLeadStage,
  type HostLeadSummary,
} from '@/features/host-leads/types';

/**
 * Writes and reads for the prospective-host lead on a WhatsApp
 * conversation (2026-12 host recruiter). Called by the support agent's
 * tools, which run one turn per conversation at a time under the
 * conversation lock — so the read-then-write below cannot race itself.
 */

const SUMMARY_COLUMNS = {
  id: hostLeads.id,
  stage: hostLeads.stage,
  name: hostLeads.name,
  city: hostLeads.city,
  activity: hostLeads.activity,
  identityType: hostLeads.identityType,
} as const;

export async function getLeadForConversation(
  conversationId: string,
): Promise<HostLeadSummary | null> {
  const [row] = await db
    .select(SUMMARY_COLUMNS)
    .from(hostLeads)
    .where(eq(hostLeads.conversationId, conversationId))
    .limit(1);
  return row ?? null;
}

/**
 * A lead is worth a person's attention once we know what they would
 * host and where. Only ever promotes `new`: a lead already applying,
 * submitted, approved or lost keeps its stage whatever else is learned.
 *
 * A person who says they are not interested closes a `new` or
 * `qualified` lead. One with an application open keeps its stage — the
 * answers and documents they sent are deleted by the idle expiry, not on
 * the model's reading of one message — and a filed application is the
 * team's to decide. Either way the follow-ups stop (`saveHostLead`).
 */
export function stageAfterSave(
  current: HostLeadStage,
  known: { activity: string | null; city: string | null },
  notInterested = false,
): HostLeadStage {
  if (notInterested) return current === 'new' || current === 'qualified' ? 'lost' : current;
  if (current !== 'new') return current;
  return known.activity && known.city ? 'qualified' : 'new';
}

export interface SavedHostLead {
  lead: HostLeadSummary;
  /** True on the one save that moved the lead from `new` to `qualified`. */
  becameQualified: boolean;
}

/**
 * Create the conversation's lead or add to it. A field the caller did
 * not pass keeps its stored value — the agent saves as it learns, not
 * all at once.
 */
export async function saveHostLead(
  conversationId: string,
  input: SaveHostLeadInput,
): Promise<SavedHostLead> {
  await db.insert(hostLeads).values({ conversationId }).onConflictDoNothing({
    target: hostLeads.conversationId,
  });
  const existing = await getLeadForConversation(conversationId);
  if (!existing) throw new Error('host lead could not be created');

  const identityType =
    input.applicant_type === 'company'
      ? 'cr'
      : input.applicant_type === 'individual'
        ? 'national_id'
        : existing.identityType;
  const merged = {
    name: input.name ?? existing.name,
    city: input.city ?? existing.city,
    activity: input.activity ?? existing.activity,
    identityType,
  };
  const notInterested = input.not_interested === true;
  const stage = stageAfterSave(existing.stage, merged, notInterested);

  await db
    .update(hostLeads)
    .set({
      ...merged,
      stage,
      // They said no: use up the follow-ups, whatever the stage, so the
      // hourly job never writes to them again (2026-12-25 scan — before
      // this there was no way to stop the two templates short of a
      // person taking the thread).
      ...(notInterested ? { nudgeCount: FOLLOWUP_MAX } : {}),
      ...(input.notes ? { notes: input.notes } : {}),
      updatedAt: new Date(),
    })
    .where(eq(hostLeads.id, existing.id));

  return {
    lead: { id: existing.id, stage, ...merged },
    becameQualified: existing.stage === 'new' && stage === 'qualified',
  };
}
