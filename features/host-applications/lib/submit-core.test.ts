import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/db', () => ({ db: {} }));
vi.mock('@/lib/log', () => ({ reportError: vi.fn() }));
vi.mock('@/lib/admin-alerts', () => ({ notifyAdmin: vi.fn() }));
vi.mock('@/lib/pii-crypto', () => ({
  decryptPii: (v: string | null) => v,
  encryptPii: (v: string | null) => v,
}));
vi.mock('@/features/host-applications/lib/application-email', () => ({
  sendApplicationReceivedEmail: vi.fn(),
}));

import {
  REAPPLY_COOLDOWN_MS,
  identityChangedSince,
  replacedObjectKeys,
  resubmissionBlock,
  type ExistingApplication,
} from './submit-core';

const onFile: ExistingApplication = {
  id: 'app-1',
  status: 'rejected',
  reviewedAt: new Date('2026-12-10T10:00:00Z'),
  identityType: 'national_id',
  identityNumber: '1234567890',
  legalName: 'Saad bin Nasser Al-Shahrani',
  iban: 'SA0380000000608010167519',
  documents: [
    { type: 'national_id', status: 'approved', objectKey: 'u/national_id-1.jpg' },
    { type: 'iban_letter', status: 'rejected', objectKey: 'u/iban_letter-1.pdf' },
  ],
};
const decided = onFile.reviewedAt?.getTime() ?? 0;

describe('resubmissionBlock', () => {
  it('lets a first application and a pending resubmission through', () => {
    expect(resubmissionBlock(undefined)).toBeNull();
    expect(resubmissionBlock({ status: 'pending', reviewedAt: null })).toBeNull();
  });

  it('refuses an approved host', () => {
    expect(resubmissionBlock({ status: 'approved', reviewedAt: new Date() })).toBe(
      'already_approved',
    );
  });

  it('holds a declined applicant for a day from the decision, then lets them back', () => {
    expect(resubmissionBlock(onFile, decided + REAPPLY_COOLDOWN_MS - 1)).toBe('cooldown');
    expect(resubmissionBlock(onFile, decided + REAPPLY_COOLDOWN_MS)).toBeNull();
  });
});

describe('identityChangedSince', () => {
  const same = {
    identityType: 'national_id' as const,
    identityNumber: '1234567890',
    legalName: 'Saad bin Nasser Al-Shahrani',
    iban: 'SA0380000000608010167519',
  };

  it('is false for a first application and for unchanged details', () => {
    expect(identityChangedSince(undefined, same)).toBe(false);
    expect(identityChangedSince(onFile, same)).toBe(false);
  });

  it.each([
    ['identityNumber', '1098765432'],
    ['legalName', 'Someone Else'],
    ['iban', 'SA4420000001234567891234'],
  ])('is true when %s changes', (field, value) => {
    expect(identityChangedSince(onFile, { ...same, [field]: value })).toBe(true);
  });
});

describe('replacedObjectKeys', () => {
  it('lists only the stored objects a new upload replaces', () => {
    expect(
      replacedObjectKeys(onFile, [
        {
          type: 'iban_letter',
          objectKey: 'u/iban_letter-2.pdf',
          fileName: 'x',
          contentType: 'application/pdf',
          sizeBytes: 1,
        },
      ]),
    ).toEqual(['u/iban_letter-1.pdf']);
    expect(replacedObjectKeys(undefined, [])).toEqual([]);
  });
});
