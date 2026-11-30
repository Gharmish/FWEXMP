/**
 * Client-side shrink for a host application's PHOTO documents
 * (2026-11 UX audit P1-6).
 *
 * Every document travels in one server-action request capped at
 * `MAX_SUBMISSION_BYTES` (4MB — Vercel refuses bigger bodies before the
 * action runs), and every required document needs a file on the first
 * submission. A company needs four inside that cap, and an ordinary
 * phone photo of an ID or an IBAN letter is 2–6MB on its own, so the
 * form used to refuse normal uploads and could only tell the host to
 * make the files smaller. This does it for them: a photo is downscaled
 * and re-encoded as JPEG when it is picked.
 *
 * PDFs are returned untouched — a browser cannot shrink them — so the
 * cap and its message still apply to those.
 *
 * These helpers touch DOM/canvas APIs, so they only run client-side.
 */
import {
  blankCanvas,
  canvasToBlob,
  loadImage,
  readFileAsDataUrl,
} from '@/features/host-experiences/lib/image-process';
import { MAX_SUBMISSION_BYTES } from '@/features/host-applications/lib/documents';

/** The most documents one submission can carry (a company with a VAT certificate). */
const MAX_DOCUMENTS_PER_SUBMISSION = 5;

/**
 * What each photo is brought under, so that even the fullest submission
 * fits the request cap with room for the form's text fields.
 */
export const DOCUMENT_TARGET_BYTES = Math.floor(
  (MAX_SUBMISSION_BYTES * 0.9) / MAX_DOCUMENTS_PER_SUBMISSION,
);

/**
 * Longest edge, tried in order. 2200px keeps the small print of an A4
 * letter legible to the reviewing admin; 1600px is the fallback for an
 * unusually detailed photo and still reads clearly.
 */
const MAX_EDGE_STEPS = [2200, 1600] as const;

/** JPEG quality, tried in order at each size until the photo fits. */
const QUALITY_STEPS = [0.82, 0.68, 0.55] as const;

/** Only these are re-encoded; anything else (PDF) passes through. */
const SHRINKABLE = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** Is this a photo the browser can shrink (as opposed to a PDF)? */
export function isShrinkableDocument(file: Pick<File, 'type'>): boolean {
  return SHRINKABLE.has(file.type);
}

/** `scan.final.PNG` → `scan.final.jpg`. */
export function jpegFileName(name: string): string {
  const dot = name.lastIndexOf('.');
  return `${dot > 0 ? name.slice(0, dot) : name}.jpg`;
}

/**
 * The rendered size for a source image: its longest edge brought down to
 * `maxEdge`, never scaled up (that only invents blur).
 */
export function fitWithin(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Return a smaller JPEG of a picked photo document, or the file itself
 * when there is nothing to gain: a PDF, a photo already under the
 * target, a file this browser cannot decode, or a re-encode that did
 * not come out smaller. Never throws — on any failure the host's
 * original file is what gets submitted, exactly as before.
 */
export async function shrinkDocumentImage(file: File): Promise<File> {
  if (!isShrinkableDocument(file) || file.size <= DOCUMENT_TARGET_BYTES) return file;
  try {
    const image = await loadImage(await readFileAsDataUrl(file));
    if (image.naturalWidth === 0 || image.naturalHeight === 0) return file;

    let smallest: Blob | null = null;
    for (const maxEdge of MAX_EDGE_STEPS) {
      const { width, height } = fitWithin(image.naturalWidth, image.naturalHeight, maxEdge);
      const { canvas, ctx } = blankCanvas(width, height);
      ctx.drawImage(image, 0, 0, width, height);
      for (const quality of QUALITY_STEPS) {
        const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
        // A canvas that cannot encode the asked format hands back a PNG;
        // labelling that as JPEG would make the upload a mismatch.
        if (blob.type !== 'image/jpeg') return file;
        if (!smallest || blob.size < smallest.size) smallest = blob;
        if (blob.size <= DOCUMENT_TARGET_BYTES) break;
      }
      if (smallest && smallest.size <= DOCUMENT_TARGET_BYTES) break;
    }
    if (!smallest || smallest.size >= file.size) return file;
    return new File([smallest], jpegFileName(file.name), {
      type: 'image/jpeg',
      lastModified: file.lastModified,
    });
  } catch {
    return file;
  }
}
