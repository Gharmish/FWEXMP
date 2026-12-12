import 'server-only';

import type Anthropic from '@anthropic-ai/sdk';
import { and, desc, eq } from 'drizzle-orm';
import { getTranslations } from 'next-intl/server';
import type { z } from 'zod';
import { db } from '@/lib/db';
import { conversationMessages, type HostLeadDraft } from '@/db/schema';
import { SITE_URL } from '@/lib/site';
import { documentTypesFor } from '@/features/host-applications/lib/documents';
import {
  announceSubmission,
  loadExistingApplication,
  persistApplication,
  replacedObjectKeys,
  resubmissionBlock,
  type ExistingApplication,
  type StoredDocument,
} from '@/features/host-applications/lib/submit-core';
import {
  hostApplicationFields,
  hostApplicationSchema,
  isAtLeast18,
} from '@/features/host-applications/schemas';
import type { HostDocumentType, HostIdentityType } from '@/features/host-applications/types';
import { maskInConversation } from '@/features/conversations/mask';
import { findOrCreateAccountForPhone } from '@/features/host-leads/account';
import {
  getLeadApplication,
  markLeadSubmitted,
  prefillFromApplication,
  saveApplicationDetails,
  setLeadDocument,
  startApplication,
  type ApplicationDetailsPatch,
  type LeadApplication,
} from '@/features/host-leads/application';
import {
  applicationChecklist,
  applicationFormInput,
  type ApplicationChecklist,
} from '@/features/host-leads/checklist';
import { intakeDocument, removeKycObjects } from '@/features/host-leads/media';
import { confirmationPresent, statementShown } from './confirmation';
import { documentLabel } from './knowledge-hosting';

/**
 * The host application, filled in over WhatsApp (2026-12 host recruiter;
 * owner decision: the whole application in the chat, documents and IBAN
 * included).
 *
 * The model drives the conversation and nothing else. Every rule lives
 * here or below here: the account is the one behind the sender's own
 * number, each answer is validated by the form's own schema, documents
 * are taken by the server and never shown to the model, the checklist
 * decides what is missing, and filing runs the same core as the form —
 * only after the applicant has answered the consent statement that was
 * actually sent to them.
 */

/** What these tools need of the turn's context; `ToolContext` satisfies it. */
export interface ApplicationToolContext {
  conversationId: string;
  /** The sender's number — the only identity these tools act for. */
  address: string;
  hostId: string | null;
  locale: 'en' | 'ar';
  /** The message that triggered this turn — the only place a confirmation can come from. */
  lastInbound: string;
}

export const START_APPLICATION_TOOL = 'start_host_application';

/** Offered only while the conversation's lead is in the `applying` stage. */
export const APPLICATION_TOOL_NAMES = new Set([
  'application_checklist',
  'save_application_details',
  'attach_application_document',
  'submit_host_application',
]);

const DOCUMENT_TYPES: HostDocumentType[] = [
  'national_id',
  'cr_certificate',
  'tourism_license',
  'signatory_id',
  'vat_certificate',
  'iban_letter',
];

export const HOST_APPLICATION_TOOLS: Anthropic.Tool[] = [
  {
    name: START_APPLICATION_TOOL,
    description:
      'PROSPECTIVE HOSTS ONLY: open a host application for this person here in the chat. Call it only after they have clearly said they want to apply now. It answers with the checklist of what to collect; from their next message you will also have application_checklist, save_application_details, attach_application_document and submit_host_application. Starting an application submits nothing and promises nothing.',
    input_schema: {
      type: 'object',
      properties: {
        applicant_type: {
          type: 'string',
          enum: ['individual', 'company'],
          description:
            'individual = hosting in their own name; company = a registered business with a commercial registration. Leave out if they have not said.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'application_checklist',
    description:
      'What this application already has and what is still missing, in the order to ask. Call it whenever you are unsure what comes next, and before you tell the applicant anything is complete. It is the only source of truth: do not keep your own list. ID number and IBAN come back as their last four characters only.',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'save_application_details',
    description:
      'Save one or more answers to the application, exactly as the applicant gave them. Pass only the fields you were just told. A field that fails validation is NOT saved and comes back under `invalid` with a code: ask again for that one field. Never invent, guess or "fix" a value, and never pass an ID number or IBAN the applicant did not type themselves in this chat.',
    input_schema: {
      type: 'object',
      properties: {
        applicant_type: { type: 'string', enum: ['individual', 'company'] },
        display_name: {
          type: 'string',
          description: 'The name guests will see on the host profile (2–80 characters).',
        },
        bio_en: {
          type: 'string',
          description:
            'About the host, in English, 40–1200 characters, in their own voice. If they wrote it in Arabic, translate it faithfully without adding anything, and read the English back to them before you save it.',
        },
        bio_ar: {
          type: 'string',
          description:
            'The same bio in Arabic, when they wrote one (40–1200 characters). Optional.',
        },
        languages: {
          type: 'array',
          items: { type: 'string', enum: ['ar', 'en', 'fr', 'ur'] },
          description: 'Languages they can host in.',
        },
        city: { type: 'string', description: 'Town or area where they host, e.g. Abha.' },
        legal_name: {
          type: 'string',
          description:
            'Full legal name exactly as printed on the national ID / Iqama, or the company name on the commercial registration.',
        },
        date_of_birth: {
          type: 'string',
          description: 'Individuals only. YYYY-MM-DD, Gregorian. Hosts must be 18 or older.',
        },
        identity_number: {
          type: 'string',
          description:
            'National ID or Iqama number (individual) or commercial registration number (company): 10 digits, as the applicant typed it.',
        },
        bank_name: { type: 'string' },
        bank_account_holder: {
          type: 'string',
          description: 'The name on the bank account. It must match the legal name.',
        },
        iban: {
          type: 'string',
          description: 'Saudi IBAN (SA + 22 digits), as the applicant typed it.',
        },
        vat_number: {
          type: 'string',
          description: 'Companies only, optional: 15-digit VAT number starting with 3.',
        },
        contact_email: {
          type: 'string',
          description: 'Email for booking notifications and the application receipt.',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'attach_application_document',
    description:
      'Store the file the applicant just sent as one of the application documents. You cannot see the file; a person on the team reviews it. Ask for ONE named document per message ("please send a photo or PDF of your national ID"), and call this only when the applicant\'s latest message shows an attachment, with the document type you asked for. One file per document: for a two-sided ID ask for both sides in one photo or one PDF. Accepted: JPEG, PNG, WebP or PDF up to 4 MB.',
    input_schema: {
      type: 'object',
      properties: {
        document_type: {
          type: 'string',
          enum: DOCUMENT_TYPES,
          description:
            'national_id = ID or Iqama (individual); cr_certificate = commercial registration; tourism_license = tourism licence (company) or Ministry of Tourism freelance permit (individual); signatory_id = ID of the company signatory; vat_certificate = VAT certificate; iban_letter = IBAN letter from the bank.',
        },
      },
      required: ['document_type'],
      additionalProperties: false,
    },
  },
  {
    name: 'submit_host_application',
    description:
      'File the application for review. Two steps, both required. FIRST, when the checklist says everything is in, send the applicant the consent statement the checklist gives you, word for word, with its link, and ask them to reply that they agree. THEN, only after they reply agreeing, call this with their confirming words. It refuses if anything is missing, if the statement was not the last thing you sent, or if their reply is not a confirmation. Submitting is not approval: the team reviews every application.',
    input_schema: {
      type: 'object',
      properties: {
        confirmation_quote: {
          type: 'string',
          description:
            "The applicant's confirming words, copied exactly from their latest message (e.g. 'I agree', 'أوافق').",
        },
      },
      required: ['confirmation_quote'],
      additionalProperties: false,
    },
  },
];

const json = (value: Record<string, unknown>) => ({ result: JSON.stringify(value) });

/** The consent text is the form's own checkbox label — one statement, two channels. */
async function consentStatement(locale: 'en' | 'ar'): Promise<{ text: string; link: string }> {
  const t = await getTranslations({ locale, namespace: 'hostApply' });
  return { text: t('fields.terms.label'), link: `${SITE_URL}/${locale}/terms` };
}

function describeChecklist(
  state: LeadApplication,
  checklist: ApplicationChecklist,
): Record<string, unknown> {
  const identity = state.identityType;
  const labels = (types: HostDocumentType[]) =>
    identity ? types.map((t) => ({ document_type: t, name: documentLabel(identity, t) })) : [];
  const next = checklist.missingDetails.length
    ? `Ask for: ${checklist.missingDetails[0]}. One question at a time.`
    : checklist.documentsMissing.length
      ? `Ask them to send, as one photo or PDF: ${labels(checklist.documentsMissing)[0]?.name}. When it arrives, call attach_application_document.`
      : 'Everything is in. Send the consent statement word for word with its link and wait for their reply; then call submit_host_application.';
  return {
    saved: checklist.saved,
    missing_details: checklist.missingDetails,
    documents_received: labels(checklist.documentsReceived),
    documents_missing: labels(checklist.documentsMissing),
    documents_optional_not_sent: labels(checklist.documentsOptional),
    ready_to_submit: checklist.ready,
    next_step: next,
  };
}

async function checklistFor(
  state: LeadApplication,
  existing: ExistingApplication | undefined,
  locale: 'en' | 'ar',
): Promise<Record<string, unknown>> {
  const checklist = applicationChecklist(state, existing?.documents ?? []);
  const described = describeChecklist(state, checklist);
  if (!checklist.ready) return described;
  const consent = await consentStatement(locale);
  return { ...described, consent_statement: consent.text, consent_link: consent.link };
}

const NOT_STARTED = {
  error: 'application_not_started',
  note: 'There is no open application on this conversation. If the person wants to apply, call start_host_application first.',
};
const ALREADY_A_HOST = {
  error: 'already_a_host',
  note: 'This number already belongs to a Gharmish host. Help them as a host; they do not need to apply.',
};

/** The open application, or the refusal to return. The tool list is guidance; this is the check. */
async function openApplication(
  ctx: ApplicationToolContext,
): Promise<{ state: LeadApplication; userId: string } | { refusal: Record<string, unknown> }> {
  if (ctx.hostId) return { refusal: ALREADY_A_HOST };
  const state = await getLeadApplication(ctx.conversationId);
  if (!state || state.stage !== 'applying' || !state.authUserId) return { refusal: NOT_STARTED };
  return { state, userId: state.authUserId };
}

const identityOf = (applicantType: unknown): HostIdentityType | undefined =>
  applicantType === 'company' ? 'cr' : applicantType === 'individual' ? 'national_id' : undefined;

/** Validation codes are snake_case; a bare zod message is reported as `invalid`. */
const issueCode = (message: string | undefined) =>
  message && /^[a-z0-9_]+$/.test(message) ? message : 'invalid';

/** Parse one answer with the form's rule for it. Absent or blank ⇒ not given. */
function take<T>(
  schema: z.ZodType<T>,
  raw: unknown,
  field: string,
  invalid: Record<string, string>,
): T | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const parsed = schema.safeParse(raw);
  if (parsed.success) return parsed.data;
  invalid[field] = issueCode(parsed.error.issues[0]?.message);
  return undefined;
}

async function startTool(input: unknown, ctx: ApplicationToolContext) {
  if (ctx.hostId) return json(ALREADY_A_HOST);
  const account = await findOrCreateAccountForPhone(ctx.address);
  if (!account.ok) {
    return json({
      error: 'unavailable',
      note: `The application cannot be opened in the chat right now. Apologise briefly and give them the web form instead: ${SITE_URL}/host/apply`,
    });
  }
  const existing = await loadExistingApplication(account.userId);
  if (existing?.status === 'pending') {
    return json({
      error: 'application_under_review',
      note: 'This person already has an application the team is reviewing. Do not start another. Tell them it is under review; if they want to change something in it, open_ticket (category host_request).',
    });
  }
  const block = resubmissionBlock(existing);
  if (block === 'already_approved') {
    return json({
      error: 'already_approved',
      note: `This person's application is already approved. They can sign in with this number at ${SITE_URL}/host to set up their listing. Changes to verified details go through the team: open_ticket (category host_request).`,
    });
  }
  if (block === 'cooldown') {
    return json({
      error: 'cooldown',
      note: 'Their previous application was declined less than 24 hours ago. They can apply again a day after that decision. Say so kindly and do not start one now.',
    });
  }
  const applicantType =
    input && typeof input === 'object' ? (input as Record<string, unknown>).applicant_type : null;
  await startApplication(ctx.conversationId, {
    authUserId: account.userId,
    identityType: identityOf(applicantType),
  });
  // Refiling after a decline starts from what is on file, like the form.
  const prefilled =
    existing?.status === 'rejected'
      ? await prefillFromApplication(ctx.conversationId, existing.id)
      : false;
  const state = await getLeadApplication(ctx.conversationId);
  if (!state) return json({ error: 'unavailable', note: 'Try again in a moment.' });
  return json({
    started: true,
    ...(prefilled
      ? {
          prefilled_from_previous_application: true,
          prefilled_note:
            "Their earlier application was declined, and its answers are already filled in below. The team's notes on what to change are on their application page (sign in with this number at /host/apply); you cannot see them. Ask what they need to change, save only that, and ask again for any document the checklist lists as missing.",
        }
      : {}),
    ...(await checklistFor(state, existing, ctx.locale)),
    note: 'Collect the details one question at a time, saving each answer with save_application_details as you get it. Tell the applicant once, now, that ID and bank details go only to the Gharmish team for verification and payouts.',
  });
}

async function saveDetailsTool(input: unknown, ctx: ApplicationToolContext) {
  const open = await openApplication(ctx);
  if ('refusal' in open) return json(open.refusal);
  const { state, userId } = open;
  const raw = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const F = hostApplicationFields.shape;
  const invalid: Record<string, string> = {};
  const saved: string[] = [];
  const draft: HostLeadDraft = {};
  const patch: ApplicationDetailsPatch = {};

  const identityType = identityOf(raw.applicant_type);
  if (identityType) {
    patch.identityType = identityType;
    saved.push('applicant_type');
  }
  const effectiveIdentity = identityType ?? state.identityType;

  const text = (
    field: string,
    schema: z.ZodType<string>,
    assign: (value: string) => void,
  ): void => {
    const value = take(schema, raw[field], field, invalid);
    if (value === undefined) return;
    assign(value);
    saved.push(field);
  };

  text('display_name', F.displayName, (v) => (draft.displayName = v));
  text('bio_en', F.bioEn, (v) => (draft.bioEn = v));
  text('bio_ar', F.bioAr, (v) => (draft.bioAr = v));
  text('legal_name', F.legalName, (v) => (draft.legalName = v));
  text('bank_name', F.bankName, (v) => (draft.bankName = v));
  text('bank_account_holder', F.bankAccountHolder, (v) => (draft.bankAccountHolder = v));
  text('contact_email', F.contactEmail, (v) => (draft.contactEmail = v));
  text('city', F.city, (v) => (patch.city = v));
  text('identity_number', F.identityNumber, (v) => (patch.identityNumber = v));
  text('iban', F.iban, (v) => (patch.iban = v));

  const languages = take(F.languages, raw.languages, 'languages', invalid);
  if (languages) {
    draft.languages = Array.from(new Set(languages));
    saved.push('languages');
  }
  const dateOfBirth = take(F.dateOfBirth, raw.date_of_birth, 'date_of_birth', invalid);
  if (dateOfBirth) {
    if (!isAtLeast18(dateOfBirth)) invalid.date_of_birth = 'dob_underage';
    else {
      draft.dateOfBirth = dateOfBirth;
      saved.push('date_of_birth');
    }
  }
  const vatNumber = take(F.vatNumber, raw.vat_number, 'vat_number', invalid);
  if (vatNumber) {
    draft.vatNumber = vatNumber;
    saved.push('vat_number');
  }

  if (Object.keys(draft).length > 0) patch.draft = draft;
  if (saved.length > 0) await saveApplicationDetails(state, patch);
  // The application keeps these encrypted; the thread must not keep them readable.
  const sensitive = [patch.identityNumber, patch.iban].filter((v): v is string => Boolean(v));
  if (sensitive.length > 0) await maskInConversation(ctx.conversationId, sensitive);

  const fresh = (await getLeadApplication(ctx.conversationId)) ?? state;
  const existing = await loadExistingApplication(userId);
  return json({
    saved_fields: saved,
    ...(Object.keys(invalid).length > 0
      ? {
          invalid,
          invalid_note:
            'These were NOT saved. Ask again for each one. identity_invalid = must be exactly 10 digits. iban_invalid = not a valid Saudi IBAN (SA + 22 digits, checksum must pass): ask them to copy it from their bank app. dob_invalid = need YYYY-MM-DD. dob_underage = hosts must be 18 or older: say so kindly and stop the application. bio_short = at least 40 characters. vat_invalid = 15 digits starting with 3.',
        }
      : {}),
    ...(effectiveIdentity ? {} : { applicant_type_needed: true }),
    ...(sensitive.length > 0
      ? {
          privacy_note:
            'Saved and masked in the chat history. Do not repeat the full ID number or IBAN back; refer to them by their last four characters only.',
        }
      : {}),
    ...(await checklistFor(fresh, existing, ctx.locale)),
  });
}

const INTAKE_NOTES: Record<string, string> = {
  no_file:
    'No attachment has arrived since your last message. Ask them to send the document as a photo or PDF.',
  type: 'That attachment is not a JPEG, PNG, WebP or PDF. Ask them to send the document as a photo or a PDF.',
  size: 'The file is larger than 4 MB. Ask them to send a smaller photo, or a compressed PDF.',
  unavailable: `The file could not be stored right now. Ask them to send it again in a moment; if it fails twice, give them the web form: ${SITE_URL}/host/apply`,
};

async function attachDocumentTool(input: unknown, ctx: ApplicationToolContext) {
  const open = await openApplication(ctx);
  if ('refusal' in open) return json(open.refusal);
  const { state, userId } = open;
  if (!state.identityType) {
    return json({
      error: 'applicant_type_missing',
      note: 'Ask whether they are applying as an individual or a company, save it with save_application_details, then attach the document.',
    });
  }
  const requested =
    input && typeof input === 'object' ? (input as Record<string, unknown>).document_type : null;
  const type = documentTypesFor(state.identityType).find((t) => t === requested);
  if (!type) {
    return json({
      error: 'document_not_applicable',
      note: 'That document is not part of this applicant type. Call application_checklist for the ones that are.',
    });
  }
  const intake = await intakeDocument({ conversationId: ctx.conversationId, userId, type });
  if (!intake.ok)
    return json({ error: `document_${intake.reason}`, note: INTAKE_NOTES[intake.reason] });

  const replaced = await setLeadDocument(state, intake.document);
  if (replaced) await removeKycObjects([replaced]);
  const fresh = (await getLeadApplication(ctx.conversationId)) ?? state;
  const existing = await loadExistingApplication(userId);
  return json({
    stored: true,
    document: documentLabel(state.identityType, type),
    ...(intake.extraFilesDiscarded > 0
      ? {
          extra_files_discarded: intake.extraFilesDiscarded,
          extra_files_note:
            'They sent more than one file; only the last one was kept. If the document has several pages or two sides, ask for them together in one photo or one PDF.',
        }
      : {}),
    note: 'Stored securely for the team to review. You have not seen it and cannot say whether it is acceptable.',
    ...(await checklistFor(fresh, existing, ctx.locale)),
  });
}

async function latestMessage(
  conversationId: string,
  direction: 'in' | 'out',
): Promise<{ id: string; body: string } | null> {
  const [row] = await db
    .select({ id: conversationMessages.id, body: conversationMessages.body })
    .from(conversationMessages)
    .where(
      and(
        eq(conversationMessages.conversationId, conversationId),
        eq(conversationMessages.direction, direction),
      ),
    )
    .orderBy(desc(conversationMessages.createdAt))
    .limit(1);
  return row ?? null;
}

async function submitTool(input: unknown, ctx: ApplicationToolContext) {
  const open = await openApplication(ctx);
  if ('refusal' in open) return json(open.refusal);
  const { state, userId } = open;

  const existing = await loadExistingApplication(userId);
  const checklist = applicationChecklist(state, existing?.documents ?? []);
  if (!checklist.ready || !state.identityType) {
    return json({
      error: 'incomplete',
      note: 'The application is not complete, so nothing was submitted.',
      ...describeChecklist(state, checklist),
    });
  }

  // Consent only counts for the statement it answers: the statement must
  // be the last thing we sent, and the reply must be this turn's message.
  const consent = await consentStatement(ctx.locale);
  const lastOut = await latestMessage(ctx.conversationId, 'out');
  if (!lastOut || !statementShown(consent.text, lastOut.body)) {
    return json({
      error: 'consent_not_shown',
      note: 'Nothing was submitted. Send the statement below word for word, with the link, ask them to reply that they agree, and call this tool again only after they do.',
      consent_statement: consent.text,
      consent_link: consent.link,
    });
  }
  const quote =
    input && typeof input === 'object'
      ? (input as Record<string, unknown>).confirmation_quote
      : null;
  if (typeof quote !== 'string' || !confirmationPresent(quote.trim(), ctx.lastInbound)) {
    return json({
      error: 'confirmation_missing',
      note: 'Nothing was submitted. Their latest message is not a clear agreement to the statement. If they asked a question, answer it; then ask again whether they agree.',
    });
  }

  const parsed = hostApplicationSchema.safeParse(
    applicationFormInput(state, { locale: ctx.locale, termsAccepted: true }),
  );
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === 'string') fields[key] = issueCode(issue.message);
    }
    return json({
      error: 'invalid',
      fields,
      note: 'Nothing was submitted. Ask again for the flagged answers, save them, and repeat the consent step.',
    });
  }

  const block = resubmissionBlock(existing);
  if (block) {
    return json({
      error: block,
      note:
        block === 'cooldown'
          ? 'Nothing was submitted: their previous application was declined less than 24 hours ago. They can submit a day after that decision.'
          : 'Nothing was submitted: this person is already an approved host.',
    });
  }

  const applicable = new Set<string>(documentTypesFor(state.identityType));
  const documents: StoredDocument[] = state.documents.flatMap((doc) => {
    const type = DOCUMENT_TYPES.find((t) => t === doc.type);
    return type && applicable.has(type) ? [{ ...doc, type }] : [];
  });
  const acceptedAt = new Date();
  const applicationId = await persistApplication({
    userId,
    contactPhone: ctx.address,
    input: parsed.data,
    existing,
    documents,
  });
  const lastIn = await latestMessage(ctx.conversationId, 'in');
  await markLeadSubmitted(state.leadId, {
    applicationId,
    termsMessageId: lastIn?.id ?? null,
    acceptedAt,
  });
  // Files the application no longer references: ones this submission
  // replaced, and ones staged for a document type that no longer applies.
  const filed = new Set(documents.map((d) => d.objectKey));
  await removeKycObjects([
    ...replacedObjectKeys(existing, documents),
    ...state.documents.map((d) => d.objectKey).filter((key) => !filed.has(key)),
  ]);
  await announceSubmission({ userId, firstSubmission: !existing, input: parsed.data });

  return json({
    submitted: true,
    note: `The application is with the team for review. Tell them: it has been received; a person reviews every application and will reply here on WhatsApp; you cannot say how long it takes or what the outcome will be. A receipt goes to their email, and they can sign in with this same WhatsApp number at ${SITE_URL}/host/apply to see its status.`,
  });
}

export async function runHostApplicationTool(
  name: string,
  input: unknown,
  ctx: ApplicationToolContext,
): Promise<{ result: string } | null> {
  switch (name) {
    case START_APPLICATION_TOOL:
      return startTool(input, ctx);
    case 'application_checklist': {
      const open = await openApplication(ctx);
      if ('refusal' in open) return json(open.refusal);
      const existing = await loadExistingApplication(open.userId);
      return json(await checklistFor(open.state, existing, ctx.locale));
    }
    case 'save_application_details':
      return saveDetailsTool(input, ctx);
    case 'attach_application_document':
      return attachDocumentTool(input, ctx);
    case 'submit_host_application':
      return submitTool(input, ctx);
    default:
      return null;
  }
}
