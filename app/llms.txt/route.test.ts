import { beforeEach, describe, expect, it, vi } from 'vitest';

const reportError = vi.fn();
vi.mock('@/lib/log', () => ({ reportError: (...args: unknown[]) => reportError(...args) }));
const reads = vi.hoisted(() => ({ experiencesFail: false, hostsFail: false }));
vi.mock('@/features/experiences/queries', () => ({
  getExperiences: async () => {
    if (reads.experiencesFail) throw new Error('pooler timeout');
    return [];
  },
}));
vi.mock('@/features/hosts/queries', () => ({
  getAllHostsOrThrow: async () => {
    if (reads.hostsFail) throw new Error('pooler timeout');
    return [];
  },
}));

import { GET } from './route';

beforeEach(() => {
  reads.experiencesFail = false;
  reads.hostsFail = false;
  reportError.mockClear();
});

describe('GET /llms.txt', () => {
  it('is cached at the CDN when the catalogue was read', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toContain('s-maxage=3600');
    expect(reportError).not.toHaveBeenCalled();
  });

  it.each(['experiencesFail', 'hostsFail'] as const)(
    'still answers, but is never cached, when a read failed (%s)',
    async (which) => {
      reads[which] = true;
      const res = await GET();
      expect(res.status).toBe(200);
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(reportError).toHaveBeenCalledTimes(1);
    },
  );
});
