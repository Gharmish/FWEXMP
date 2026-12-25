import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
const reportError = vi.fn();
vi.mock('@/lib/log', () => ({ reportError: (...args: unknown[]) => reportError(...args) }));

const updateUserById = vi.fn();
let adminConfigured = true;
vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServiceAuthAdmin: () => (adminConfigured ? { updateUserById } : null),
}));

import { passwordAlreadyReset, scrubPlantedPassword, unguessablePassword } from './password-scrub';

const updateUser = vi.fn();
const client = { auth: { updateUser } };
const user = (app_metadata: Record<string, unknown> = {}) => ({ id: 'user-1', app_metadata });

beforeEach(() => {
  adminConfigured = true;
  reportError.mockClear();
  updateUser.mockReset();
  updateUser.mockResolvedValue({ data: { user: {} }, error: null });
  updateUserById.mockReset();
  updateUserById.mockResolvedValue({ data: { user: {} }, error: null });
});

describe('unguessablePassword', () => {
  it('is long, never repeats and fits bcrypt', () => {
    const a = unguessablePassword();
    expect(a).not.toBe(unguessablePassword());
    expect(a.length).toBeGreaterThanOrEqual(64);
    expect(Buffer.byteLength(a)).toBeLessThanOrEqual(72);
  });
});

describe('scrubPlantedPassword', () => {
  it('replaces the password through the user session, then marks the account', async () => {
    expect(await scrubPlantedPassword(client, user())).toBe('done');
    expect(updateUser).toHaveBeenCalledTimes(1);
    const [attrs] = updateUser.mock.calls[0] as [{ password: string }];
    expect(attrs.password.length).toBeGreaterThanOrEqual(64);
    expect(updateUserById).toHaveBeenCalledWith('user-1', {
      app_metadata: { pw_reset: expect.any(String) },
    });
  });

  it('does nothing for an account already marked', async () => {
    const marked = user({ pw_reset: '2026-12-25T00:00:00.000Z' });
    expect(passwordAlreadyReset(marked)).toBe(true);
    expect(await scrubPlantedPassword(client, marked)).toBe('already_done');
    expect(updateUser).not.toHaveBeenCalled();
    expect(updateUserById).not.toHaveBeenCalled();
  });

  it('does nothing without a service key, since it could not mark the account', async () => {
    adminConfigured = false;
    expect(await scrubPlantedPassword(client, user())).toBe('unavailable');
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('reports a refused change and leaves the account unmarked', async () => {
    updateUser.mockResolvedValue({ data: { user: null }, error: { code: 'weak_password' } });
    expect(await scrubPlantedPassword(client, user())).toBe('failed');
    expect(updateUserById).not.toHaveBeenCalled();
    expect(reportError).toHaveBeenCalled();
  });

  it('never throws into the sign-in', async () => {
    updateUser.mockRejectedValue(new Error('network'));
    expect(await scrubPlantedPassword(client, user())).toBe('failed');
    updateUser.mockResolvedValue({ data: { user: {} }, error: null });
    updateUserById.mockResolvedValue({ data: { user: null }, error: { code: 'unexpected' } });
    expect(await scrubPlantedPassword(client, user())).toBe('failed');
  });
});
