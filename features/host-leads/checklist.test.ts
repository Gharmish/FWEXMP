import { describe, expect, it } from 'vitest';
import { hostApplicationSchema } from '@/features/host-applications/schemas';
import {
  applicationChecklist,
  applicationFormInput,
  maskTail,
  type ApplicationDraftState,
} from './checklist';

const complete: ApplicationDraftState = {
  identityType: 'national_id',
  city: 'Tanomah',
  draft: {
    displayName: 'Saad',
    bioEn: 'I grow coffee on terraces above Tanomah and roast it myself.',
    languages: ['ar', 'en'],
    legalName: 'Saad bin Nasser Al-Shahrani',
    dateOfBirth: '1988-04-02',
    bankName: 'Al Rajhi Bank',
    bankAccountHolder: 'Saad bin Nasser Al-Shahrani',
    contactEmail: 'saad@example.com',
  },
  identityNumber: '1234567890',
  iban: 'SA0380000000608010167519',
  documents: [
    {
      type: 'national_id',
      objectKey: 'u/national_id-1.jpg',
      fileName: 'a',
      contentType: 'image/jpeg',
      sizeBytes: 1,
    },
    {
      type: 'iban_letter',
      objectKey: 'u/iban_letter-1.pdf',
      fileName: 'b',
      contentType: 'application/pdf',
      sizeBytes: 1,
    },
  ],
};

describe('applicationChecklist', () => {
  it('asks for everything, in order, on an empty draft', () => {
    const list = applicationChecklist({
      identityType: null,
      city: null,
      draft: {},
      identityNumber: null,
      iban: null,
      documents: [],
    });
    expect(list.ready).toBe(false);
    expect(list.missingDetails[0]).toBe('applicant_type');
    expect(list.missingDetails).toContain('iban');
    // No document list until we know which matrix applies.
    expect(list.documentsMissing).toEqual([]);
  });

  it('is ready for an individual with every answer and both required documents', () => {
    const list = applicationChecklist(complete);
    expect(list.missingDetails).toEqual([]);
    expect(list.documentsMissing).toEqual([]);
    expect(list.documentsOptional).toEqual(['tourism_license']);
    expect(list.ready).toBe(true);
  });

  it('never shows an ID number or IBAN in full', () => {
    const list = applicationChecklist(complete);
    expect(list.saved.identity_number).toBe('ending 7890');
    expect(list.saved.iban).toBe('ending 7519');
    expect(JSON.stringify(list)).not.toContain('1234567890');
    expect(maskTail('SA03 8000 0000 6080 1016 7519')).toBe('ending 7519');
  });

  it('does not ask a company for a date of birth, and wants its four documents', () => {
    const list = applicationChecklist({
      ...complete,
      identityType: 'cr',
      draft: { ...complete.draft, dateOfBirth: undefined },
      documents: [],
    });
    expect(list.missingDetails).not.toContain('date_of_birth');
    expect(list.documentsMissing).toEqual([
      'cr_certificate',
      'tourism_license',
      'signatory_id',
      'iban_letter',
    ]);
  });

  it('carries a document on file from an earlier application unless it was rejected', () => {
    const list = applicationChecklist({ ...complete, documents: [] }, [
      { type: 'national_id', status: 'approved' },
      { type: 'iban_letter', status: 'rejected' },
    ]);
    expect(list.documentsReceived).toEqual(['national_id']);
    expect(list.documentsMissing).toEqual(['iban_letter']);
    expect(list.ready).toBe(false);
  });
});

describe('applicationFormInput', () => {
  it('produces what the form schema accepts', () => {
    const parsed = hostApplicationSchema.safeParse(
      applicationFormInput(complete, { locale: 'ar', termsAccepted: true }),
    );
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.identityNumber).toBe('1234567890');
      expect(parsed.data.city).toBe('Tanomah');
      expect(parsed.data.region).toBe('Aseer');
    }
  });

  it('cannot pass the schema without the consent', () => {
    const parsed = hostApplicationSchema.safeParse(
      applicationFormInput(complete, { locale: 'ar', termsAccepted: false }),
    );
    expect(parsed.success).toBe(false);
  });
});
