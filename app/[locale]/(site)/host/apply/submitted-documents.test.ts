import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { hasSubmittedNewFile, submittedDocumentBytes } from './submitted-documents';

const MB = 1024 * 1024;

describe('submittedDocumentBytes', () => {
  it('ignores files picked for the other identity type after a switch', () => {
    // Picked as a company, then switched to individual: the CR and
    // signatory inputs unmount, so only the individual's slots post.
    const docBytes = {
      cr_certificate: 2 * MB,
      signatory_id: 1.2 * MB,
      national_id: 0.6 * MB,
      iban_letter: 0.5 * MB,
    };
    expect(submittedDocumentBytes(docBytes, 'national_id')).toBe(1.1 * MB);
    expect(submittedDocumentBytes(docBytes, 'cr')).toBe(3.7 * MB);
  });

  it('counts a slot both identity types render', () => {
    expect(submittedDocumentBytes({ tourism_license: MB }, 'national_id')).toBe(MB);
    expect(submittedDocumentBytes({ tourism_license: MB }, 'cr')).toBe(MB);
  });

  it('is zero with nothing picked', () => {
    expect(submittedDocumentBytes({}, 'cr')).toBe(0);
  });
});

describe('hasSubmittedNewFile', () => {
  it('only counts files in slots the current identity type renders', () => {
    const filled = new Set(['cr_certificate', 'vat_certificate'] as const);
    expect(hasSubmittedNewFile(filled, 'national_id')).toBe(false);
    expect(hasSubmittedNewFile(filled, 'cr')).toBe(true);
  });
});

describe('host apply form', () => {
  const source = readFileSync(join(__dirname, 'host-apply-form.tsx'), 'utf8');

  it('sizes the submission from the rendered slots only, not every slot ever picked', () => {
    expect(source).not.toMatch(/Object\.values\(docBytes\)/);
    expect(source).toMatch(/submittedDocumentBytes\(docBytes, identityType\)/);
  });

  it('drives the uploading label from the rendered slots only', () => {
    expect(source).not.toMatch(/filledDocTypes\.size/);
    expect(source).toMatch(/hasSubmittedNewFile\(filledDocTypes, identityType\)/);
  });
});
