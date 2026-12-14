import type { HostLeadDocument, HostLeadDraft } from '@/db/schema';
import { documentTypesFor, isRequiredDocument } from '@/features/host-applications/lib/documents';
import type {
  HostDocumentStatus,
  HostDocumentType,
  HostIdentityType,
} from '@/features/host-applications/types';

/**
 * What an application in the chat still needs (2026-12 host recruiter).
 * Pure: the agent never tracks progress itself, it asks this after every
 * step, and the submit tool refuses unless this says ready. The rules
 * are the web form's — same required fields, same document matrix, a
 * document on file from an earlier cycle carries over unless it was
 * rejected (actions.ts `stageDocuments`).
 */

/** The application so far, PII already decrypted by the caller. */
export interface ApplicationDraftState {
  identityType: HostIdentityType | null;
  city: string | null;
  draft: HostLeadDraft;
  identityNumber: string | null;
  iban: string | null;
  documents: readonly HostLeadDocument[];
}

/** Detail fields in the order the agent should ask for them. */
export const DETAIL_ORDER = [
  'applicant_type',
  'display_name',
  'bio_en',
  'languages',
  'city',
  'legal_name',
  'date_of_birth',
  'identity_number',
  'bank_name',
  'bank_account_holder',
  'iban',
  'contact_email',
] as const;
export type DetailField = (typeof DETAIL_ORDER)[number];

/** Last four characters only — what the agent may say back about an ID number or IBAN. */
export function maskTail(value: string): string {
  const compact = value.replace(/\s+/g, '');
  return `ending ${compact.slice(-4)}`;
}

function detailValues(state: ApplicationDraftState): Record<DetailField, string | null> {
  const d = state.draft;
  return {
    applicant_type:
      state.identityType === 'cr'
        ? 'company'
        : state.identityType === 'national_id'
          ? 'individual'
          : null,
    display_name: d.displayName ?? null,
    bio_en: d.bioEn ?? null,
    languages: d.languages?.length ? d.languages.join(', ') : null,
    city: state.city && state.city.trim().length >= 2 ? state.city : null,
    legal_name: d.legalName ?? null,
    date_of_birth: d.dateOfBirth ?? null,
    identity_number: state.identityNumber ? maskTail(state.identityNumber) : null,
    bank_name: d.bankName ?? null,
    bank_account_holder: d.bankAccountHolder ?? null,
    iban: state.iban ? maskTail(state.iban) : null,
    contact_email: d.contactEmail ?? null,
  };
}

export interface ApplicationChecklist {
  /** Saved answers. ID number and IBAN appear as their last four characters only. */
  saved: Partial<Record<DetailField | 'bio_ar' | 'vat_number', string>>;
  missingDetails: DetailField[];
  documentsReceived: HostDocumentType[];
  documentsMissing: HostDocumentType[];
  documentsOptional: HostDocumentType[];
  ready: boolean;
}

export function applicationChecklist(
  state: ApplicationDraftState,
  onFile: ReadonlyArray<{ type: HostDocumentType; status: HostDocumentStatus }> = [],
): ApplicationChecklist {
  const values = detailValues(state);
  const saved: ApplicationChecklist['saved'] = {};
  const missingDetails: DetailField[] = [];
  for (const field of DETAIL_ORDER) {
    // Companies have no date of birth.
    if (field === 'date_of_birth' && state.identityType === 'cr') continue;
    const value = values[field];
    if (value) saved[field] = value;
    else missingDetails.push(field);
  }
  if (state.draft.bioAr) saved.bio_ar = state.draft.bioAr;
  if (state.draft.vatNumber && state.identityType === 'cr')
    saved.vat_number = state.draft.vatNumber;

  const documentsReceived: HostDocumentType[] = [];
  const documentsMissing: HostDocumentType[] = [];
  const documentsOptional: HostDocumentType[] = [];
  if (state.identityType) {
    const staged = new Set(state.documents.map((d) => d.type));
    const carried = new Set(onFile.filter((d) => d.status !== 'rejected').map((d) => d.type));
    for (const type of documentTypesFor(state.identityType)) {
      if (staged.has(type) || carried.has(type)) documentsReceived.push(type);
      else if (isRequiredDocument(state.identityType, type)) documentsMissing.push(type);
      else documentsOptional.push(type);
    }
  }

  return {
    saved,
    missingDetails,
    documentsReceived,
    documentsMissing,
    documentsOptional,
    ready:
      state.identityType !== null && missingDetails.length === 0 && documentsMissing.length === 0,
  };
}

/**
 * The draft in the shape `hostApplicationSchema` parses — the same keys
 * and string encodings the web form posts, so one schema judges both.
 * `termsAccepted` is 'on' only when the caller has the applicant's
 * confirming message in hand.
 */
export function applicationFormInput(
  state: ApplicationDraftState,
  options: { locale: 'en' | 'ar'; termsAccepted: boolean },
): Record<string, unknown> {
  const d = state.draft;
  return {
    displayName: d.displayName ?? '',
    bioEn: d.bioEn ?? '',
    bioAr: d.bioAr ?? '',
    languages: d.languages ?? [],
    identityType: state.identityType ?? '',
    identityNumber: state.identityNumber ?? '',
    legalName: d.legalName ?? '',
    dateOfBirth: d.dateOfBirth ?? '',
    iban: state.iban ?? '',
    bankName: d.bankName ?? '',
    bankAccountHolder: d.bankAccountHolder ?? '',
    vatNumber: d.vatNumber ?? '',
    termsAccepted: options.termsAccepted ? 'on' : '',
    contactEmail: d.contactEmail ?? '',
    city: state.city ?? '',
    ...(d.region ? { region: d.region } : {}),
    locale: options.locale,
  };
}
