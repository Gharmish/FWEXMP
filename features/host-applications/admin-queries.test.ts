import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/log', () => ({ reportError: vi.fn() }));
vi.mock('@/lib/pii-crypto', () => ({ decryptPii: (v: string | null) => v }));
vi.mock('@/lib/env', () => ({ hasSupabaseAuth: () => false }));
vi.mock('@/lib/supabase/server', () => ({ getSupabaseUserStorage: vi.fn() }));
vi.mock('@/features/host-applications/lib/documents', () => ({
  KYC_DOCUMENTS_BUCKET: 'kyc-documents',
}));

const guard = vi.hoisted(() => ({ blocked: false }));
vi.mock('@/features/admin/guard', () => ({
  adminGuard: async () => (guard.blocked ? 'forbidden' : null),
  isAdminAndDbReady: async () => null,
}));

const boom = new Error('pooler timeout');
/** A query builder whose every chain ends in the same rejection. */
function rejectingSelect() {
  const chain = {
    from: () => chain,
    where: () => chain,
    orderBy: () => Promise.reject(boom),
  };
  return chain;
}
vi.mock('@/lib/db', () => ({
  db: {
    select: () => rejectingSelect(),
    query: { hostApplications: { findFirst: () => Promise.reject(boom) } },
  },
}));

import { reportError } from '@/lib/log';
import {
  getApplicationDocumentsForAdmin,
  getApplicationEventsForAdmin,
  getApplicationForAdmin,
  listApplicationsForAdmin,
} from './admin-queries';

const ID = '55555555-5555-4555-8555-555555555555';

/**
 * A failed read must not look like "no applications" (or a 404 on a
 * real application): the admin error boundary owns failures
 * (2026-11 UX audit P1-8, #299).
 */
describe('host-application admin reads when the database fails', () => {
  beforeEach(() => {
    guard.blocked = false;
    vi.mocked(reportError).mockClear();
  });

  it('rejects the list instead of resolving to an empty queue', async () => {
    await expect(listApplicationsForAdmin()).rejects.toBe(boom);
    expect(reportError).toHaveBeenCalledTimes(1);
  });

  it('rejects the detail read instead of resolving to null', async () => {
    await expect(getApplicationForAdmin(ID)).rejects.toBe(boom);
  });

  it('rejects the documents and events reads', async () => {
    await expect(getApplicationDocumentsForAdmin(ID)).rejects.toBe(boom);
    await expect(getApplicationEventsForAdmin(ID)).rejects.toBe(boom);
  });

  it('still answers empty for a caller the guard blocks, without touching the database', async () => {
    guard.blocked = true;
    await expect(listApplicationsForAdmin()).resolves.toEqual([]);
    await expect(getApplicationForAdmin(ID)).resolves.toBeNull();
    await expect(getApplicationDocumentsForAdmin(ID)).resolves.toEqual([]);
    await expect(getApplicationEventsForAdmin(ID)).resolves.toEqual([]);
    expect(reportError).not.toHaveBeenCalled();
  });
});
