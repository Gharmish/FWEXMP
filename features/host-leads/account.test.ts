import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const reportError = vi.fn();
vi.mock('@/lib/log', () => ({ reportError: (...args: unknown[]) => reportError(...args) }));

let applicationRows: Array<{ userId: string }> = [];
vi.mock('@/lib/db', () => {
  const node = {
    from: () => node,
    where: () => node,
    orderBy: () => node,
    limit: () => Promise.resolve(applicationRows),
  };
  return { db: { select: () => node } };
});

const createUser = vi.fn();
const listUsers = vi.fn();
const updateUserById = vi.fn();
let adminConfigured = true;
vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServiceAuthAdmin: () =>
    adminConfigured ? { createUser, listUsers, updateUserById } : null,
}));

import { findOrCreateAccountForPhone } from './account';

const PHONE = '+966500000001';

beforeEach(() => {
  applicationRows = [];
  adminConfigured = true;
  createUser.mockReset();
  listUsers.mockReset();
  updateUserById.mockReset();
  updateUserById.mockResolvedValue({ data: { user: {} }, error: null });
  reportError.mockClear();
});

describe('findOrCreateAccountForPhone', () => {
  it('reuses the account that already filed an application from this number', async () => {
    applicationRows = [{ userId: 'user-9' }];
    expect(await findOrCreateAccountForPhone(PHONE)).toEqual({
      ok: true,
      userId: 'user-9',
      created: false,
    });
    expect(createUser).not.toHaveBeenCalled();
  });

  it('creates a phone-confirmed account for a new number', async () => {
    createUser.mockResolvedValue({ data: { user: { id: 'user-new' } }, error: null });
    expect(await findOrCreateAccountForPhone(PHONE)).toEqual({
      ok: true,
      userId: 'user-new',
      created: true,
    });
    // Marked at creation: we made it, so no password was ever planted.
    expect(createUser).toHaveBeenCalledWith({
      phone: PHONE,
      phone_confirm: true,
      app_metadata: { pw_reset: expect.any(String) },
    });
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it('finds the existing account when the number is already registered', async () => {
    createUser.mockResolvedValue({ data: { user: null }, error: { code: 'phone_exists' } });
    listUsers.mockResolvedValue({
      data: {
        users: [
          { id: 'other', phone: '966511111111' },
          { id: 'user-old', phone: '966500000001' },
        ],
      },
      error: null,
    });
    expect(await findOrCreateAccountForPhone(PHONE)).toEqual({
      ok: true,
      userId: 'user-old',
      created: false,
    });
    // Never proven to us: its password is retired, the phone confirmed
    // and the account marked before anything is filed under it.
    expect(updateUserById).toHaveBeenCalledTimes(1);
    const [id, attrs] = updateUserById.mock.calls[0] as [string, Record<string, unknown>];
    expect(id).toBe('user-old');
    expect(attrs.phone_confirm).toBe(true);
    expect(String(attrs.password).length).toBeGreaterThanOrEqual(64);
    expect(attrs.app_metadata).toEqual({ pw_reset: expect.any(String) });
  });

  it('binds an already-secured account without touching its password', async () => {
    createUser.mockResolvedValue({ data: { user: null }, error: { code: 'phone_exists' } });
    listUsers.mockResolvedValue({
      data: {
        users: [
          { id: 'user-old', phone: '966500000001', app_metadata: { pw_reset: '2026-12-01' } },
        ],
      },
      error: null,
    });
    expect(await findOrCreateAccountForPhone(PHONE)).toEqual({
      ok: true,
      userId: 'user-old',
      created: false,
    });
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it('refuses to bind an account whose planted password could not be retired', async () => {
    createUser.mockResolvedValue({ data: { user: null }, error: { code: 'phone_exists' } });
    listUsers.mockResolvedValue({
      data: { users: [{ id: 'user-old', phone: '966500000001' }] },
      error: null,
    });
    updateUserById.mockResolvedValue({ data: { user: null }, error: { code: 'unexpected' } });
    expect(await findOrCreateAccountForPhone(PHONE)).toEqual({ ok: false, reason: 'failed' });
    expect(reportError).toHaveBeenCalled();
  });

  it('fails closed when the registered number cannot be found', async () => {
    createUser.mockResolvedValue({ data: { user: null }, error: { code: 'phone_exists' } });
    listUsers.mockResolvedValue({ data: { users: [] }, error: null });
    expect(await findOrCreateAccountForPhone(PHONE)).toEqual({ ok: false, reason: 'failed' });
    expect(reportError).toHaveBeenCalled();
  });

  it('fails on any other auth error without scanning accounts', async () => {
    createUser.mockResolvedValue({ data: { user: null }, error: { code: 'unexpected_failure' } });
    expect(await findOrCreateAccountForPhone(PHONE)).toEqual({ ok: false, reason: 'failed' });
    expect(listUsers).not.toHaveBeenCalled();
  });

  it('is unavailable without a service key', async () => {
    adminConfigured = false;
    expect(await findOrCreateAccountForPhone(PHONE)).toEqual({ ok: false, reason: 'unavailable' });
  });
});
