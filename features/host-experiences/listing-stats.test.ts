import { describe, expect, it, vi } from 'vitest';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';

/**
 * The "N bookings in 30 days" chip on /host/experiences windowed on the
 * experience DATE with only a lower bound, so every confirmed booking
 * for a date months ahead counted as "in the last 30 days". The window
 * is on when the booking was placed (`created_at`), the same trailing
 * window the admin dashboard uses.
 */

vi.mock('server-only', () => ({}));

const captured = vi.hoisted(() => ({ wheres: [] as unknown[] }));

vi.mock('@/lib/db', () => {
  const chain = {
    from: () => chain,
    innerJoin: () => chain,
    where: (w: unknown) => {
      captured.wheres.push(w);
      return chain;
    },
    groupBy: async () => [],
  };
  const db = { select: () => chain };
  return { db, getDb: () => db };
});

vi.mock('@/lib/env', () => ({ serverEnv: { DATABASE_URL: 'postgres://test' } }));
vi.mock('@/lib/log', () => ({
  reportError: vi.fn(),
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));
vi.mock('@/features/host-dashboard/queries', () => ({
  getCurrentHostRef: async () => ({ id: 'h1' }),
}));

import { getMyListingStats } from './queries';

const dialect = new PgDialect({ casing: 'snake_case' });

describe('getMyListingStats booking window', () => {
  it('counts bookings placed in the last 30 days, not every future-dated booking', async () => {
    captured.wheres = [];
    await getMyListingStats();
    const bookingWhere = captured.wheres[0] as SQL;
    const { sql: text } = dialect.sqlToQuery(bookingWhere);
    expect(text).toContain(`"bookings"."created_at" >= now() - interval '30 days'`);
    expect(text).not.toContain('"bookings"."date" >=');
  });
});
