'use server';

import { matchesDeclaredType } from '@/lib/file-signature';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { serverEnv, hasSupabaseAuth } from '@/lib/env';
import { redirect } from '@/lib/i18n';
import { reportError } from '@/lib/log';
import { getCurrentUser } from '@/features/auth/queries';
import { getSupabaseUserStorage, uploadAsUser } from '@/lib/supabase/server';
import {
  HOST_APPLICATION_COOKIE,
  HOST_APPLICATION_COOKIE_MAX_AGE_SECONDS,
  serializeHostApplicationCookie,
} from '@/features/host-applications/cookie';
import { hostApplicationSchema } from '@/features/host-applications/schemas';
import {
  KYC_DOCUMENTS_BUCKET,
  documentTypesFor,
  isRequiredDocument,
  kycObjectKey,
  validateDocument,
} from '@/features/host-applications/lib/documents';
import type {
  HostApplicationView,
  HostDocumentType,
  HostIdentityType,
} from '@/features/host-applications/types';
import { HOST_LANGUAGE_OPTIONS } from '@/features/host-applications/types';
import {
  announceSubmission,
  loadExistingApplication,
  persistApplication,
  replacedObjectKeys,
  resubmissionBlock,
  type StoredDocument,
} from '@/features/host-applications/lib/submit-core';

/**
 * Server action for the host-apply form. Mirrors the booking action
 * pattern (features/bookings/actions.ts):
 *
 *   - validate with the shared zod schema → render field errors
 *   - persist (DB or cookie depending on the boundary)
 *   - redirect to /host/apply/submitted on success — observable
 *     state on the client is therefore always a failure shape
 *
 * KYC documents (2026-07-07): file inputs named `doc_{type}` ride the
 * same multipart submit. Order of operations is deliberate — validate
 * everything, upload to the private `kyc-documents` bucket, and only
 * then write the DB (application upsert + document upserts + audit
 * event in one transaction). A failed upload therefore leaves no
 * half-filed application behind: the user still sees the form, fixes
 * the file, and resubmits. The cost is possible orphaned storage
 * objects when the DB write fails after uploads — harmless, private,
 * and overwritten on the next attempt.
 */

export type HostApplyFieldName =
  | 'displayName'
  | 'bioEn'
  | 'bioAr'
  | 'languages'
  | 'identityType'
  | 'identityNumber'
  | 'legalName'
  | 'dateOfBirth'
  | 'iban'
  | 'bankName'
  | 'bankAccountHolder'
  | 'vatNumber'
  | 'termsAccepted'
  | 'contactEmail'
  | 'city'
  | 'region';

/** Error codes for one `doc_{type}` file input. */
export type HostApplyDocumentError = 'doc_required' | 'doc_type' | 'doc_size' | 'doc_total';

export interface HostApplyState {
  success: false;
  message?:
    | 'validation'
    | 'auth_required'
    | 'cooldown'
    | 'upload_failed'
    | 'already_approved'
    | 'server';
  fields?: Partial<Record<HostApplyFieldName, string>>;
  /** Per-document-type errors for the upload inputs. */
  documents?: Partial<Record<HostDocumentType, HostApplyDocumentError>>;
  values?: Partial<Record<Exclude<HostApplyFieldName, 'languages'>, string>> & {
    languages?: string[];
  };
}

type ScalarFieldName = Exclude<HostApplyFieldName, 'languages'>;

const FIELD_NAMES: readonly HostApplyFieldName[] = [
  'displayName',
  'bioEn',
  'bioAr',
  'languages',
  'identityType',
  'identityNumber',
  'legalName',
  'dateOfBirth',
  'iban',
  'bankName',
  'bankAccountHolder',
  'vatNumber',
  'termsAccepted',
  'contactEmail',
  'city',
  'region',
];

function formValue(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === 'string' ? value : '';
}

function formValues(formData: FormData, key: string): string[] {
  return formData.getAll(key).filter((v): v is string => typeof v === 'string');
}

function currentValues(formData: FormData): HostApplyState['values'] {
  const out: HostApplyState['values'] = {};
  for (const key of FIELD_NAMES) {
    if (key === 'languages') {
      out.languages = formValues(formData, key).filter((l) =>
        HOST_LANGUAGE_OPTIONS.includes(l as (typeof HOST_LANGUAGE_OPTIONS)[number]),
      );
    } else {
      // `key` is narrowed to ScalarFieldName here, but the indexed
      // assignment still confuses TS — cast through the narrower type.
      (out as Record<ScalarFieldName, string>)[key as ScalarFieldName] = formValue(formData, key);
    }
  }
  return out;
}

/** A validated, not-yet-uploaded document from the form. */
interface StagedDocument {
  type: HostDocumentType;
  file: File;
  objectKey: string;
  contentType: string;
}

/**
 * Pull the `doc_{type}` files out of the form and validate them against
 * the per-identity-type matrix. A file is required when the applicant
 * has no prior upload of that type, or the prior upload was rejected —
 * an approved or still-pending document carries over untouched.
 */
async function stageDocuments(
  formData: FormData,
  identityType: HostIdentityType,
  userId: string,
  existingByType: ReadonlyMap<HostDocumentType, { status: string }>,
): Promise<{ staged: StagedDocument[] } | { errors: NonNullable<HostApplyState['documents']> }> {
  const staged: StagedDocument[] = [];
  const errors: NonNullable<HostApplyState['documents']> = {};
  // Token shared across this submission — keys stay unique per attempt
  // without a per-file clock read.
  const token = Date.now();

  for (const type of documentTypesFor(identityType)) {
    const file = formData.get(`doc_${type}`);
    const provided = file instanceof File && file.size > 0;
    if (!provided) {
      const existing = existingByType.get(type);
      const carriesOver = existing && existing.status !== 'rejected';
      if (isRequiredDocument(identityType, type) && !carriesOver) {
        errors[type] = 'doc_required';
      }
      continue;
    }
    const check = validateDocument({ size: file.size, type: file.type });
    if (!check.ok) {
      errors[type] = check.reason === 'size' ? 'doc_size' : 'doc_type';
      continue;
    }
    // A PDF or image by declaration only is refused (SEC-05).
    if (!(await matchesDeclaredType(file, check.contentType))) {
      errors[type] = 'doc_type';
      continue;
    }
    staged.push({
      type,
      file,
      objectKey: kycObjectKey(userId, type, token, check.ext),
      contentType: check.contentType,
    });
  }

  return Object.keys(errors).length > 0 ? { errors } : { staged };
}

export async function submitHostApplication(
  _previous: HostApplyState,
  formData: FormData,
): Promise<HostApplyState> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, message: 'auth_required', values: currentValues(formData) };
  }

  const parsed = hostApplicationSchema.safeParse({
    displayName: formValue(formData, 'displayName'),
    bioEn: formValue(formData, 'bioEn'),
    bioAr: formValue(formData, 'bioAr'),
    languages: formValues(formData, 'languages'),
    identityType: formValue(formData, 'identityType'),
    identityNumber: formValue(formData, 'identityNumber'),
    legalName: formValue(formData, 'legalName'),
    dateOfBirth: formValue(formData, 'dateOfBirth'),
    iban: formValue(formData, 'iban'),
    bankName: formValue(formData, 'bankName'),
    bankAccountHolder: formValue(formData, 'bankAccountHolder'),
    vatNumber: formValue(formData, 'vatNumber'),
    termsAccepted: formValue(formData, 'termsAccepted'),
    contactEmail: formValue(formData, 'contactEmail'),
    city: formValue(formData, 'city') || 'Abha',
    region: formValue(formData, 'region') || 'Aseer',
    locale: formValue(formData, 'locale'),
  });

  if (!parsed.success) {
    const fields: HostApplyState['fields'] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === 'string' && FIELD_NAMES.includes(key as HostApplyFieldName)) {
        fields[key as HostApplyFieldName] = issue.message;
      }
    }
    return { success: false, message: 'validation', fields, values: currentValues(formData) };
  }

  const input = parsed.data;
  const nowIso = new Date().toISOString();

  if (!serverEnv.DATABASE_URL) {
    // Stub path: write the application to a cookie tied to this user id.
    // Documents can't exist without real storage — the form hides the
    // upload section in stub mode and this path never stages files.
    const view: HostApplicationView = {
      id: null,
      userId: user.id,
      contactPhone: user.phone,
      contactEmail: input.contactEmail ?? null,
      displayName: input.displayName,
      bioEn: input.bioEn,
      bioAr: input.bioAr.length > 0 ? input.bioAr : null,
      languages: input.languages,
      identityType: input.identityType,
      identityNumber: input.identityNumber,
      legalName: input.legalName,
      dateOfBirth: input.dateOfBirth ?? null,
      iban: input.iban,
      bankName: input.bankName,
      bankAccountHolder: input.bankAccountHolder,
      vatNumber: input.vatNumber ?? null,
      city: input.city,
      region: input.region,
      status: 'pending',
      reviewerNotes: null,
      createdAt: nowIso,
      reviewedAt: null,
      documents: [],
    };
    const store = await cookies();
    store.set(HOST_APPLICATION_COOKIE, serializeHostApplicationCookie(view), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: HOST_APPLICATION_COOKIE_MAX_AGE_SECONDS,
    });
    revalidatePath('/[locale]/(site)/host/apply', 'page');
    redirect({ href: '/host/apply/submitted', locale: input.locale });
  }

  // DB path. Everything from "is a new submission allowed" to the audit
  // row lives in lib/submit-core.ts, shared with the WhatsApp agent; this
  // action owns only what is specific to the form: staging the uploaded
  // files and putting them in the bucket under the applicant's session.
  let firstSubmission = false;
  try {
    const existing = await loadExistingApplication(user.id);
    firstSubmission = !existing;

    // Refuse HERE, before the KYC upload loop below (2026-07-28 fourth
    // audit). Refusing inside the transaction still let the files land
    // in the private bucket first, and the early return skipped the
    // replaced-object cleanup — so an approved host could push unbounded
    // uploads that nothing would ever reclaim.
    const block = resubmissionBlock(existing);
    if (block) {
      return { success: false, message: block, values: currentValues(formData) };
    }

    // --- Documents: validate, then upload, then persist. ---
    const existingByType = new Map<HostDocumentType, { status: string; objectKey: string }>(
      (existing?.documents ?? []).map((d) => [
        d.type,
        { status: d.status, objectKey: d.objectKey },
      ]),
    );
    const documentsEnabled = hasSupabaseAuth();
    let staged: StagedDocument[] = [];
    if (documentsEnabled) {
      const result = await stageDocuments(formData, input.identityType, user.id, existingByType);
      if ('errors' in result) {
        return {
          success: false,
          message: 'validation',
          documents: result.errors,
          values: currentValues(formData),
        };
      }
      staged = result.staged;

      for (const doc of staged) {
        // The applicant's own token writes their own KYC folder (SEC-06);
        // the helper reports and falls back to the service key only on a
        // policy refusal.
        const uploaded = await uploadAsUser(KYC_DOCUMENTS_BUCKET, {
          key: doc.objectKey,
          file: doc.file,
          contentType: doc.contentType,
        });
        if (uploaded.error === 'no_session') {
          return { success: false, message: 'auth_required', values: currentValues(formData) };
        }
        if (uploaded.error) {
          reportError(new Error('KYC document upload failed'), {
            surface: 'host-applications:uploadDocument',
            userId: user.id,
            documentType: doc.type,
          });
          return {
            success: false,
            message: 'upload_failed',
            values: currentValues(formData),
          };
        }
      }
    }

    const documents: StoredDocument[] = staged.map((doc) => ({
      type: doc.type,
      objectKey: doc.objectKey,
      fileName: doc.file.name || doc.type,
      contentType: doc.contentType,
      sizeBytes: doc.file.size,
    }));
    await persistApplication({
      userId: user.id,
      contactPhone: user.phone,
      input,
      existing,
      documents,
    });

    // Best-effort cleanup of replaced storage objects — the DB rows no
    // longer reference them. A failure here never fails the submit.
    const replacedKeys = documentsEnabled ? replacedObjectKeys(existing, documents) : [];
    if (replacedKeys.length > 0) {
      try {
        const storage = await getSupabaseUserStorage();
        await storage?.from(KYC_DOCUMENTS_BUCKET).remove(replacedKeys);
      } catch (error) {
        reportError(error, { surface: 'host-applications:cleanupDocuments', userId: user.id });
      }
    }
  } catch (error) {
    reportError(error, { surface: 'host-applications:submit', userId: user.id });
    return { success: false, message: 'server', values: currentValues(formData) };
  }

  // The team hears about a first submission; the applicant gets a
  // receipt for every one. Best-effort, never blocks the submit.
  await announceSubmission({ userId: user.id, firstSubmission, input });

  revalidatePath('/[locale]/(site)/host/apply', 'page');
  redirect({ href: '/host/apply/submitted', locale: input.locale });
}
