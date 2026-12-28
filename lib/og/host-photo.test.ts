import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadPhotoDataUri } from './host-photo';

/**
 * GAPB-05 (2026-09 engineering audit): the host share card's photo fetch
 * must be bounded in time and size, falling back to initials (null).
 */

function imageResponse(bytes: number, headers: Record<string, string> = {}): Response {
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: { 'content-type': 'image/jpeg', ...headers },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('loadPhotoDataUri', () => {
  it('inlines a small image as a data URI', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => imageResponse(3)),
    );
    await expect(loadPhotoDataUri('https://x.test/p.jpg')).resolves.toBe(
      'data:image/jpeg;base64,AAAA',
    );
  });

  it('returns null without a URL, on a non-image and on a non-OK response', async () => {
    await expect(loadPhotoDataUri(null)).resolves.toBeNull();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>', { headers: { 'content-type': 'text/html' } })),
    );
    await expect(loadPhotoDataUri('https://x.test/p.jpg')).resolves.toBeNull();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 404 })),
    );
    await expect(loadPhotoDataUri('https://x.test/p.jpg')).resolves.toBeNull();
  });

  it('falls back to initials when the declared size is over the cap', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => imageResponse(4, { 'content-length': '999999' })),
    );
    await expect(loadPhotoDataUri('https://x.test/p.jpg', { maxBytes: 10 })).resolves.toBeNull();
  });

  it('falls back to initials when an undeclared body streams past the cap', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => imageResponse(64)),
    );
    await expect(loadPhotoDataUri('https://x.test/p.jpg', { maxBytes: 10 })).resolves.toBeNull();
  });

  it('passes an abort signal so a stalled origin cannot hold the render', async () => {
    const fetchMock = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    await expect(loadPhotoDataUri('https://x.test/p.jpg', { timeoutMs: 20 })).resolves.toBeNull();
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
  });
});
