/** A share card must render fast: past this, fall back to initials. */
export const PHOTO_FETCH_TIMEOUT_MS = 4000;

/**
 * Largest photo we inline. Matches the listing/host photo upload cap
 * (`MAX_PHOTO_BYTES` in features/listings/lib/photo.ts, not imported
 * because lib/ is a leaf), so no photo a host could upload is refused.
 */
export const PHOTO_MAX_BYTES = 15 * 1024 * 1024;

/** Read a response body, giving up (null) once it passes `max` bytes. */
async function readBytesUpTo(res: Response, max: number): Promise<Buffer | null> {
  const declared = Number(res.headers.get('content-length') ?? Number.NaN);
  if (Number.isFinite(declared) && declared > max) return null;
  if (!res.body) return Buffer.alloc(0);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

/**
 * Fetch the host photo and inline it as a data URI. Satori can't reach the
 * network mid-render, and a failed remote <img> would crash the whole card,
 * so we fetch defensively and fall back to initials (null) on any error,
 * on a slow origin (timeout) and on a body over the upload cap
 * (2026-09 engineering audit GAPB-05).
 */
export async function loadPhotoDataUri(
  photoUrl: string | null,
  options: { timeoutMs?: number; maxBytes?: number } = {},
): Promise<string | null> {
  if (!photoUrl) return null;
  try {
    const res = await fetch(photoUrl, {
      signal: AbortSignal.timeout(options.timeoutMs ?? PHOTO_FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') ?? 'image/jpeg';
    // Guard against a 200 that isn't actually an image — Satori would throw on
    // decode inside ImageResponse, past this try/catch, and 500 the route.
    if (!contentType.startsWith('image/')) return null;
    const bytes = await readBytesUpTo(res, options.maxBytes ?? PHOTO_MAX_BYTES);
    if (!bytes) return null;
    return `data:${contentType};base64,${bytes.toString('base64')}`;
  } catch {
    return null;
  }
}
