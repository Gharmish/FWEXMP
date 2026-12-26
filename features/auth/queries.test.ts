import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@sentry/nextjs', () => ({ setUser: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: () => undefined }) }));
vi.mock('@/lib/env', () => ({ hasSupabaseAuth: () => true, stubAuthAllowed: () => false }));
const reportError = vi.fn();
vi.mock('@/lib/log', () => ({ reportError: (...args: unknown[]) => reportError(...args) }));
vi.mock('@/features/auth/lib/admin-roles', () => ({ resolveIsAdmin: async () => false }));
vi.mock('@/features/auth/lib/admin-mfa', () => ({
  NO_MFA: { enrolled: false, verified: false },
  readAdminMfaState: async () => ({ enrolled: false, verified: false }),
}));

const supa = vi.hoisted(() => ({ accessToken: '' as string | null }));
vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServerClient: async () => ({
    auth: {
      getUser: async () => ({
        data: { user: { id: 'user-1', phone: '966512345678' } },
        error: null,
      }),
      getSession: async () => ({
        data: { session: supa.accessToken === null ? null : { access_token: supa.accessToken } },
      }),
    },
  }),
}));

import { getSession } from './queries';

function token(amr: unknown): string {
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${part({ alg: 'HS256' })}.${part({ sub: 'user-1', amr })}.sig`;
}

beforeEach(() => {
  reportError.mockClear();
});

describe('getSession', () => {
  it('accepts a one-time-code session', async () => {
    supa.accessToken = token([{ method: 'otp', timestamp: 1 }]);
    expect((await getSession())?.user).toMatchObject({ id: 'user-1', phone: '+966512345678' });
    expect(reportError).not.toHaveBeenCalled();
  });

  it('refuses a session opened with a password, and reports it', async () => {
    supa.accessToken = token([{ method: 'password', timestamp: 1 }]);
    expect(await getSession()).toBeNull();
    expect(reportError).toHaveBeenCalledTimes(1);
  });

  it('does not sign everyone out when the token carries no readable method', async () => {
    supa.accessToken = 'opaque-token';
    expect(await getSession()).not.toBeNull();
    supa.accessToken = null;
    expect(await getSession()).not.toBeNull();
  });
});
