import { documentTypesFor, isRequiredDocument } from '@/features/host-applications/lib/documents';
import type { HostIdentityType } from '@/features/host-applications/types';
import { commissionPercent, hostingCommissionValues } from '@/features/hosting/commission';

/**
 * What the agent recites to someone who is thinking about hosting
 * (2026-12 host recruiter). Like the FAQ part of the knowledge base it
 * is rendered from the SAME strings the public `/hosting` page shows, so
 * the agent can never quote a prospect something the page contradicts.
 * Kept pure (no next-intl, no server-only) so the test can pin the keys
 * and their ICU arguments to both catalogs.
 */

/** `hosting.*` message paths recited, in order. */
export const HOSTING_KNOWLEDGE_KEYS = [
  'audience.intro',
  'audience.individuals.body',
  'audience.companies.body',
  'documents.identity.body',
  'documents.licence.body',
  'documents.vat.body',
  'documents.iban.body',
  'documents.privacy',
  'payout.revenueShare',
  'payout.payouts',
  'payout.liability',
] as const;

/** Every ICU argument the recited `hosting.*` strings use. */
export function hostingKnowledgeValues(commissionBps: number): { commission: string } {
  return hostingCommissionValues(commissionBps);
}

const DOCUMENT_LABELS: Record<string, string> = {
  national_id: 'national ID or Iqama',
  cr_certificate: 'commercial registration certificate',
  tourism_license: 'tourism licence',
  signatory_id: "the authorised signatory's ID",
  vat_certificate: 'VAT registration certificate',
  iban_letter: 'IBAN letter from the bank',
};

/** An individual's tourism licence is the Ministry of Tourism freelance permit. */
export function documentLabel(identity: HostIdentityType, type: string): string {
  if (type === 'tourism_license' && identity === 'national_id') {
    return 'Ministry of Tourism freelance permit';
  }
  return DOCUMENT_LABELS[type] ?? type;
}

function documentLine(identity: HostIdentityType): string {
  const types = documentTypesFor(identity);
  const required = types.filter((t) => isRequiredDocument(identity, t));
  const optional = types.filter((t) => !isRequiredDocument(identity, t));
  const label = (t: string) => documentLabel(identity, t);
  return `required — ${required.map(label).join('; ')}${
    optional.length ? `. Optional — ${optional.map(label).join('; ')}` : ''
  }`;
}

/**
 * Facts the page states in prose or not at all, as plain lines. The
 * document lists come from the application's own matrix, so a change to
 * what the form requires changes what the agent asks for.
 */
export function hostingFacts(input: { commissionBps: number; siteUrl: string }): string[] {
  const pct = commissionPercent(input.commissionBps);
  return [
    '## Hosting on Gharmish — facts',
    `- Commission: Gharmish keeps ${pct}% of each booking and the host is paid the rest. This is the standard rate for a new experience.`,
    '- Payouts go by bank transfer to the host’s Saudi IBAN after a booking is completed.',
    '- Who can host: individuals (Saudi nationals and residents, 18 or older) and registered companies.',
    `- Documents, individual: ${documentLine('national_id')}.`,
    `- Documents, company: ${documentLine('cr')}.`,
    '- Documents are photos or PDFs up to 4MB each, stored privately and never shown to guests.',
    '- Every application is reviewed by the partnerships team, who verify the documents. Approval is not automatic and no review time is promised.',
    '- Gharmish does not provide insurance. Hosts are fully responsible and liable for the experiences they deliver.',
    '- Experiences are live in the Aseer region (Abha and nearby). Someone elsewhere in Saudi Arabia can still be saved as a prospective host for the team to contact.',
    `- Public page about hosting: ${input.siteUrl}/hosting. Application form: ${input.siteUrl}/host/apply (sign-in with a phone number).`,
  ];
}
