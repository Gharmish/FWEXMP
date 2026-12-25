import { beforeEach, describe, expect, it, vi } from 'vitest';
import { and, eq, gte, isNotNull } from 'drizzle-orm';

/**
 * Against the REAL query builder (pg-proxy), like
 * host-leads/followup.queries.test.ts: a `{}` db fake cannot see an
 * ambiguous column in a join or a Date handed to the driver unencoded,
 * and both only fail in production, in a cron nobody is watching.
 */

vi.mock('server-only', () => ({}));

const state = vi.hoisted(() => ({
  executed: [] as { sql: string; params: unknown[] }[],
  rows: [] as unknown[][],
  fails: false,
}));
vi.mock('@/lib/db', async () => {
  const { drizzle } = await import('drizzle-orm/pg-proxy');
  const schema = await import('@/db/schema');
  const db = drizzle(
    async (sql: string, params: unknown[]) => {
      state.executed.push({ sql, params });
      if (state.fails) throw new Error('db down');
      return { rows: state.rows };
    },
    { schema, casing: 'snake_case' },
  );
  return { db, getDb: () => db };
});
const reportError = vi.fn();
vi.mock('@/lib/log', () => ({ reportError: (...args: unknown[]) => reportError(...args) }));
const channels = vi.hoisted(() => ({ email: true, whatsapp: true }));
vi.mock('@/lib/env', () => ({
  hasEmail: () => channels.email,
  hasWhatsApp: () => channels.whatsapp,
}));

import { bookings } from '@/db/schema';
import { NOTICE_REDRIVE_LIMIT, bookingsMissingNotice, redriveLostNotices } from './notice-redrive';

const SINCE = new Date('2026-12-23T09:00:00.000Z');
const expired = () => ({
  type: 'booking_expired',
  recentlyFlipped: and(
    eq(bookings.status, 'expired'),
    isNotNull(bookings.approvalDeadline),
    gte(bookings.approvalDeadline, SINCE),
  ),
  channels: ['email'] as const,
  attempted: [] as string[],
});

beforeEach(() => {
  state.executed.length = 0;
  state.rows = [];
  state.fails = false;
  channels.email = true;
  channels.whatsapp = true;
  reportError.mockClear();
});

describe('bookingsMissingNotice', () => {
  it('asks for recently flipped, reachable bookings with no ledger row of the type', async () => {
    state.rows = [['ref-1'], ['ref-2']];
    expect(await bookingsMissingNotice(expired())).toEqual(['ref-1', 'ref-2']);

    const [query] = state.executed;
    expect(query.sql).toContain('"bookings"."status" =');
    expect(query.sql).toContain('"bookings"."approval_deadline" >=');
    // Email-only notice: a guest without an address is never ledgered,
    // so is not "lost".
    expect(query.sql).toContain('"guests"."email" is not null');
    expect(query.sql).not.toContain('"guests"."phone"');
    expect(query.sql).toContain('not exists (select 1 from "notification_deliveries"');
    expect(query.sql).toContain('"notification_deliveries"."booking_id" = "bookings"."id"');
    expect(query.params).toEqual(
      expect.arrayContaining([
        'expired',
        'booking_expired',
        SINCE.toISOString(),
        NOTICE_REDRIVE_LIMIT,
      ]),
    );
    // Nothing the driver cannot encode (a raw Date fails only in prod).
    for (const param of query.params) {
      expect(['string', 'number', 'boolean'].includes(typeof param) || param === null).toBe(true);
    }
  });

  it('leaves out the bookings this run already attempted', async () => {
    await bookingsMissingNotice({ ...expired(), attempted: ['b-1', 'b-2'] });
    const [query] = state.executed;
    expect(query.sql).toContain('"bookings"."id" not in');
    expect(query.params).toEqual(expect.arrayContaining(['b-1', 'b-2']));
  });

  it('accepts either channel for a notice that goes out on both', async () => {
    await bookingsMissingNotice({ ...expired(), channels: ['email', 'whatsapp'] });
    expect(state.executed[0].sql).toContain('"guests"."email" is not null');
    expect(state.executed[0].sql).toContain('"guests"."phone" is not null');
  });

  it('asks nothing when no channel the sender uses is configured', async () => {
    channels.email = false;
    expect(await bookingsMissingNotice(expired())).toEqual([]);
    expect(state.executed).toEqual([]);
  });
});

describe('redriveLostNotices', () => {
  it('re-sends each lost notice, and one failed send does not stop the rest', async () => {
    state.rows = [['ref-1'], ['ref-2'], ['ref-3']];
    const send = vi.fn(async (reference: string) => {
      if (reference === 'ref-2') throw new Error('render failed');
    });
    expect(await redriveLostNotices(expired(), send)).toBe(2);
    expect(send.mock.calls.map(([reference]) => reference)).toEqual(['ref-1', 'ref-2', 'ref-3']);
    expect(reportError).toHaveBeenCalledTimes(1);
  });

  it('never throws into the pass that called it', async () => {
    state.fails = true;
    const send = vi.fn(async () => undefined);
    expect(await redriveLostNotices(expired(), send)).toBe(0);
    expect(send).not.toHaveBeenCalled();
    expect(reportError).toHaveBeenCalledTimes(1);
  });
});
