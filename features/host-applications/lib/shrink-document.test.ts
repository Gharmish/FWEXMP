import { describe, expect, it, vi } from 'vitest';

// The canvas primitives need a DOM; these tests cover the pure rules and
// the pass-through paths that never reach them.
vi.mock('@/features/host-experiences/lib/image-process', () => ({
  blankCanvas: vi.fn(),
  canvasToBlob: vi.fn(),
  loadImage: vi.fn(async () => {
    throw new Error('image decode failed');
  }),
  readFileAsDataUrl: vi.fn(async () => 'data:,'),
}));

import { MAX_SUBMISSION_BYTES } from './documents';
import {
  DOCUMENT_TARGET_BYTES,
  fitWithin,
  isShrinkableDocument,
  jpegFileName,
  shrinkDocumentImage,
} from './shrink-document';

const file = (bytes: number, type: string, name = 'doc') =>
  new File([new Uint8Array(bytes)], name, { type });

describe('document shrink rules', () => {
  it('keeps five shrunk photos inside one submission', () => {
    expect(DOCUMENT_TARGET_BYTES * 5).toBeLessThan(MAX_SUBMISSION_BYTES);
  });

  it('shrinks photos, never PDFs', () => {
    expect(isShrinkableDocument({ type: 'image/jpeg' })).toBe(true);
    expect(isShrinkableDocument({ type: 'image/png' })).toBe(true);
    expect(isShrinkableDocument({ type: 'image/webp' })).toBe(true);
    expect(isShrinkableDocument({ type: 'application/pdf' })).toBe(false);
  });

  it('brings the longest edge down and never scales up', () => {
    expect(fitWithin(4400, 3300, 2200)).toEqual({ width: 2200, height: 1650 });
    expect(fitWithin(3000, 6000, 1600)).toEqual({ width: 800, height: 1600 });
    expect(fitWithin(1200, 900, 2200)).toEqual({ width: 1200, height: 900 });
  });

  it('renames the result to .jpg', () => {
    expect(jpegFileName('scan.final.PNG')).toBe('scan.final.jpg');
    expect(jpegFileName('iban-letter')).toBe('iban-letter.jpg');
    expect(jpegFileName('.hidden')).toBe('.hidden.jpg');
  });
});

describe('shrinkDocumentImage pass-through', () => {
  it('returns a PDF untouched, whatever its size', async () => {
    const pdf = file(DOCUMENT_TARGET_BYTES * 3, 'application/pdf', 'cr.pdf');
    await expect(shrinkDocumentImage(pdf)).resolves.toBe(pdf);
  });

  it('returns a photo that is already under the target untouched', async () => {
    const small = file(DOCUMENT_TARGET_BYTES, 'image/jpeg', 'id.jpg');
    await expect(shrinkDocumentImage(small)).resolves.toBe(small);
  });

  it('falls back to the original when the browser cannot decode the photo', async () => {
    const big = file(DOCUMENT_TARGET_BYTES + 1, 'image/png', 'id.png');
    await expect(shrinkDocumentImage(big)).resolves.toBe(big);
  });
});
