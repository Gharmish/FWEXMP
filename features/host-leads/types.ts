import type { HostIdentityType } from '@/features/host-applications/types';

/** Pipeline stage of a prospective host — mirrors `host_lead_stage` in db/schema.ts. */
export type HostLeadStage = 'new' | 'qualified' | 'applying' | 'submitted' | 'approved' | 'lost';

export const HOST_LEAD_STAGES: readonly HostLeadStage[] = [
  'new',
  'qualified',
  'applying',
  'submitted',
  'approved',
  'lost',
];

/** Follow-up messages a silent lead may receive before we stop writing for good. */
export const FOLLOWUP_MAX = 2;

/** What the agent is told about the lead on this conversation. */
export interface HostLeadSummary {
  id: string;
  stage: HostLeadStage;
  name: string | null;
  city: string | null;
  activity: string | null;
  identityType: HostIdentityType | null;
}

/** One row of the `/admin/host-leads` pipeline. */
export interface AdminHostLeadRow extends HostLeadSummary {
  conversationId: string;
  address: string;
  profileName: string | null;
  locale: 'en' | 'ar';
  notes: string | null;
  applicationId: string | null;
  lastInboundAt: string | null;
  createdAt: string;
  updatedAt: string;
}
