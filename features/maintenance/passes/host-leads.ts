import 'server-only';

import {
  expireStaleLeads,
  sendLeadFollowups,
  syncLeadStages,
} from '@/features/host-leads/followup';
import { sweepLeadMedia } from '@/features/host-leads/media';
import type { PassRunner } from '@/features/maintenance/runner';

/**
 * Prospective-host pipeline upkeep (2026-12 host recruiter). Four
 * best-effort passes, in an order that matters: stages are synced first
 * so someone who has since applied on the web is not followed up, and
 * expiry runs after the follow-ups so a lead is never closed in the
 * same hour it was written to.
 */
export async function sweepHostLeads(run: PassRunner) {
  const leadsSynced = await run.pass('3d-lead-sync', () => syncLeadStages(), 0, {
    bestEffort: true,
  });
  // Checked per send (runner contract): each one is a provider call.
  const stopFollowups = (): boolean => {
    const late = run.overBudget();
    if (late) run.truncate('3d-lead-followup');
    return late;
  };
  const leadsFollowedUp = await run.pass(
    '3d-lead-followup',
    () => sendLeadFollowups(undefined, undefined, stopFollowups),
    0,
    { bestEffort: true },
  );
  const leadsExpired = await run.pass('3d-lead-expiry', () => expireStaleLeads(), 0, {
    bestEffort: true,
  });
  const leadMediaCleared = await run.pass('3d-lead-media', () => sweepLeadMedia(), 0, {
    bestEffort: true,
  });
  return { leadsSynced, leadsFollowedUp, leadsExpired, leadMediaCleared };
}
