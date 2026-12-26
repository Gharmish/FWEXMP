import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  hasSubmittedNewFile,
  submittedDocumentBytes,
  unmountedDocumentTypes,
  withoutDocumentTypes,
} from './submitted-documents';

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

describe('unmountedDocumentTypes', () => {
  it('names the slots that leave the form on a switch, keeping the shared ones', () => {
    expect(unmountedDocumentTypes('cr', 'national_id')).toEqual([
      'cr_certificate',
      'signatory_id',
      'vat_certificate',
    ]);
    expect(unmountedDocumentTypes('national_id', 'cr')).toEqual(['national_id']);
  });

  it('is empty when the identity type does not change', () => {
    expect(unmountedDocumentTypes('cr', 'cr')).toEqual([]);
    expect(unmountedDocumentTypes('national_id', 'national_id')).toEqual([]);
  });
});

describe('withoutDocumentTypes', () => {
  it('drops the unmounted slots and keeps the rest', () => {
    const bytes = { cr_certificate: 2 * MB, iban_letter: MB, tourism_license: MB };
    expect(withoutDocumentTypes(bytes, unmountedDocumentTypes('cr', 'national_id'))).toEqual({
      iban_letter: MB,
      tourism_license: MB,
    });
  });

  it('returns the same object when nothing is dropped', () => {
    const bytes = { iban_letter: MB };
    expect(withoutDocumentTypes(bytes, ['cr_certificate'])).toBe(bytes);
  });

  it('forgets a round trip: company -> individual -> company no longer counts the CR file', () => {
    // Pick a 2MB CR certificate as a company, switch to individual, switch
    // back: the CR input remounts empty, so the cap must see only the
    // files that are still in an input.
    let bytes: Partial<Record<'cr_certificate' | 'iban_letter', number>> = {
      cr_certificate: 2 * MB,
      iban_letter: 2.5 * MB,
    };
    expect(submittedDocumentBytes(bytes, 'cr')).toBe(4.5 * MB);
    bytes = withoutDocumentTypes(bytes, unmountedDocumentTypes('cr', 'national_id'));
    bytes = withoutDocumentTypes(bytes, unmountedDocumentTypes('national_id', 'cr'));
    expect(submittedDocumentBytes(bytes, 'cr')).toBe(2.5 * MB);
  });
});

describe('host apply form', () => {
  const source = readFileSync(join(__dirname, 'host-apply-form.tsx'), 'utf8');

  it('sizes the submission from the rendered slots only, not every slot ever picked', () => {
    expect(source).not.toMatch(/Object\.values\(docBytes\)/);
    expect(source).toMatch(/submittedDocumentBytes\(docBytes, identityType\)/);
  });

  it('clears the unmounted slots when the identity type changes', () => {
    expect(source).not.toMatch(/onChange=\{\(\) => setIdentityType\(value\)\}/);
    expect(source).toMatch(/onChange=\{\(\) => onIdentityTypeChange\(value\)\}/);
    expect(source).toMatch(/const gone = unmountedDocumentTypes\(identityType, next\)/);
    expect(source).toMatch(/setDocBytes\(\(current\) => withoutDocumentTypes\(current, gone\)\)/);
    expect(source).toMatch(/setFileErrors\(\(current\) => withoutDocumentTypes\(current, gone\)\)/);
    expect(source).toMatch(
      /setFilledDocTypes\(\(current\) => \{\s*const kept = new Set\(current\);\s*for \(const type of gone\) kept\.delete\(type\);/,
    );
  });

  it('drops a shrink that finishes after its slot unmounted', () => {
    // An identity switch mid-shrink removes the input (which still holds
    // its file); the late pass must not write the slot's state back.
    expect(source).toMatch(
      /await shrinkDocumentImage\(picked\);[\s\S]*?if \(!input\.isConnected\) return;[\s\S]*?onFileChange\(type, input\.files/,
    );
  });

  it('drives the uploading label from the rendered slots only', () => {
    expect(source).not.toMatch(/filledDocTypes\.size/);
    expect(source).toMatch(/hasSubmittedNewFile\(filledDocTypes, identityType\)/);
  });
});
