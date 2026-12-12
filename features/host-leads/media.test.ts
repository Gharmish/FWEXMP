import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/env', () => ({
  serverEnv: { TWILIO_ACCOUNT_SID: 'ACtest', TWILIO_AUTH_TOKEN: 'token' },
}));
const reportError = vi.fn();
vi.mock('@/lib/log', () => ({ reportError: (...args: unknown[]) => reportError(...args) }));

const upload = vi.fn(async () => ({ error: null }));
let storageConfigured = true;
vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServiceStorage: () =>
    storageConfigured ? { from: () => ({ upload, remove: vi.fn() }) } : null,
}));

/** Results for the module's two reads, in order: last outbound, then pending media. */
let selectResults: unknown[][] = [];
const updates: Array<{ values: Record<string, unknown> }> = [];
vi.mock('@/lib/db', () => {
  const chain = (result: unknown[]) => {
    const node = {
      from: () => node,
      where: () => node,
      orderBy: () => node,
      limit: () => Promise.resolve(result),
    };
    return node;
  };
  return {
    db: {
      select: () => chain(selectResults.shift() ?? []),
      update: () => ({
        set: (values: Record<string, unknown>) => ({
          where: () => {
            updates.push({ values });
            return Promise.resolve(undefined);
          },
        }),
      }),
    },
  };
});

import { intakeDocument, isOwnTwilioMediaUrl } from './media';

const MEDIA = 'https://api.twilio.com/2010-04-01/Accounts/ACtest/Messages/MM1/Media/ME1';
const PDF = new Uint8Array([
  0x25,
  0x50,
  0x44,
  0x46,
  0x2d,
  0x31,
  0x2e,
  0x37,
  0x0a,
  ...Array(40).fill(0x20),
]);
const JPEG = new Uint8Array([
  0xff,
  0xd8,
  0xff,
  0xe0,
  0x00,
  0x10,
  0x4a,
  0x46,
  0x49,
  0x46,
  ...Array(40).fill(0),
]);

interface Call {
  url: string;
  method: string;
  authorization: string | null;
}
let calls: Call[] = [];
function stubFetch(
  body: Uint8Array<ArrayBuffer>,
  contentType: string,
  extra: Record<string, string> = {},
) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      calls.push({
        url,
        method,
        authorization: new Headers(init?.headers).get('authorization'),
      });
      if (method === 'DELETE') return new Response(null, { status: 204 });
      return new Response(body, {
        status: 200,
        headers: { 'content-type': contentType, ...extra },
      });
    }),
  );
}

const input = { conversationId: 'c-1', userId: 'user-1', type: 'national_id' as const };
const pending = (rows: Array<{ id: string; mediaContentType: string; mediaUrl?: string }>) => {
  selectResults = [
    [{ createdAt: new Date('2026-12-12T09:00:00Z') }],
    rows.map((r) => ({ mediaUrl: MEDIA.replace('ME1', r.id), ...r })),
  ];
};

beforeEach(() => {
  calls = [];
  updates.length = 0;
  upload.mockClear();
  reportError.mockClear();
  storageConfigured = true;
});
afterEach(() => vi.unstubAllGlobals());

describe('isOwnTwilioMediaUrl', () => {
  it('accepts only media on our own Twilio account', () => {
    expect(isOwnTwilioMediaUrl(MEDIA, 'ACtest')).toBe(true);
    expect(isOwnTwilioMediaUrl(MEDIA, 'ACother')).toBe(false);
    expect(isOwnTwilioMediaUrl(MEDIA.replace('https', 'http'), 'ACtest')).toBe(false);
    expect(
      isOwnTwilioMediaUrl(MEDIA.replace('api.twilio.com', 'api.twilio.com.evil.test'), 'ACtest'),
    ).toBe(false);
    expect(isOwnTwilioMediaUrl(MEDIA.replace('https://', 'https://u:p@'), 'ACtest')).toBe(false);
    expect(isOwnTwilioMediaUrl('not a url', 'ACtest')).toBe(false);
    expect(isOwnTwilioMediaUrl(MEDIA, '')).toBe(false);
  });
});

describe('intakeDocument', () => {
  it('stores a PDF, deletes the Twilio copy and clears the link', async () => {
    pending([{ id: 'ME1', mediaContentType: 'application/pdf' }]);
    stubFetch(PDF, 'application/pdf');
    const result = await intakeDocument(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.document.type).toBe('national_id');
    expect(result.document.objectKey).toMatch(/^user-1\/national_id-\d+\.pdf$/);
    expect(result.document.contentType).toBe('application/pdf');
    expect(result.extraFilesDiscarded).toBe(0);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(calls.map((c) => c.method)).toEqual(['GET', 'DELETE']);
    expect(calls.every((c) => c.authorization?.startsWith('Basic '))).toBe(true);
    expect(updates).toEqual([{ values: { mediaUrl: null } }]);
  });

  it('accepts a JPEG photo', async () => {
    pending([{ id: 'ME1', mediaContentType: 'image/jpeg' }]);
    stubFetch(JPEG, 'image/jpeg');
    const result = await intakeDocument(input);
    expect(result.ok && result.document.objectKey.endsWith('.jpg')).toBe(true);
  });

  it('keeps the newest file of the batch and discards the rest', async () => {
    pending([
      { id: 'ME2', mediaContentType: 'image/jpeg' },
      { id: 'ME1', mediaContentType: 'image/jpeg' },
    ]);
    stubFetch(JPEG, 'image/jpeg');
    const result = await intakeDocument(input);
    expect(result.ok && result.extraFilesDiscarded).toBe(1);
    expect(calls.filter((c) => c.method === 'GET').map((c) => c.url)).toEqual([
      MEDIA.replace('ME1', 'ME2'),
    ]);
    expect(calls.filter((c) => c.method === 'DELETE')).toHaveLength(2);
  });

  it('reports no file when nothing was sent since our last reply', async () => {
    pending([]);
    stubFetch(PDF, 'application/pdf');
    expect(await intakeDocument(input)).toEqual({ ok: false, reason: 'no_file' });
    expect(calls).toEqual([]);
  });

  it('never sends credentials to a link that is not our Twilio account', async () => {
    pending([{ id: 'ME1', mediaContentType: 'image/jpeg', mediaUrl: 'https://evil.test/x.jpg' }]);
    stubFetch(JPEG, 'image/jpeg');
    expect(await intakeDocument(input)).toEqual({ ok: false, reason: 'no_file' });
    expect(calls).toEqual([]);
  });

  it('leaves a voice note alone', async () => {
    pending([{ id: 'ME1', mediaContentType: 'audio/ogg' }]);
    stubFetch(PDF, 'audio/ogg');
    expect(await intakeDocument(input)).toEqual({ ok: false, reason: 'type' });
    expect(calls).toEqual([]);
    expect(upload).not.toHaveBeenCalled();
  });

  it('refuses a file whose bytes are not what it claims to be', async () => {
    pending([{ id: 'ME1', mediaContentType: 'application/pdf' }]);
    stubFetch(
      new TextEncoder().encode('<html>not a pdf</html>'.padEnd(64, ' ')),
      'application/pdf',
    );
    expect(await intakeDocument(input)).toEqual({ ok: false, reason: 'type' });
    expect(upload).not.toHaveBeenCalled();
    // Refused, but still somebody's document: Twilio's copy goes too.
    expect(calls.map((c) => c.method)).toEqual(['GET', 'DELETE']);
    expect(updates).toEqual([{ values: { mediaUrl: null } }]);
  });

  it('refuses an oversized file on its declared length', async () => {
    pending([{ id: 'ME1', mediaContentType: 'application/pdf' }]);
    stubFetch(PDF, 'application/pdf', { 'content-length': String(5 * 1024 * 1024) });
    expect(await intakeDocument(input)).toEqual({ ok: false, reason: 'size' });
    expect(upload).not.toHaveBeenCalled();
    expect(calls.map((c) => c.method)).toEqual(['GET', 'DELETE']);
  });

  it('refuses an oversized body even without a declared length', async () => {
    pending([{ id: 'ME1', mediaContentType: 'application/pdf' }]);
    const big = new Uint8Array(4 * 1024 * 1024 + 1);
    big.set(PDF);
    stubFetch(big, 'application/pdf');
    expect(await intakeDocument(input)).toEqual({ ok: false, reason: 'size' });
  });

  it('keeps the Twilio link when storage fails, so nothing is lost', async () => {
    pending([{ id: 'ME1', mediaContentType: 'application/pdf' }]);
    stubFetch(PDF, 'application/pdf');
    upload.mockResolvedValueOnce({ error: { message: 'boom' } } as never);
    expect(await intakeDocument(input)).toEqual({ ok: false, reason: 'unavailable' });
    expect(calls.map((c) => c.method)).toEqual(['GET']);
    expect(updates).toEqual([]);
  });

  it('is unavailable without storage', async () => {
    storageConfigured = false;
    expect(await intakeDocument(input)).toEqual({ ok: false, reason: 'unavailable' });
  });
});
