import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Freeze the clock so fixtures built from `new Date()` never drift across
// midnight or DST (2026-09 engineering audit TEST-13). Only Date is faked;
// timers stay real for the deadline helpers.
const FIXED_NOW = new Date('2026-09-11T09:00:00.000Z');
beforeAll(() => vi.useFakeTimers({ now: FIXED_NOW, toFake: ['Date'] }));
afterAll(() => vi.useRealTimers());
import { NextRequest } from 'next/server';

/**
 * The release-holds cron is the only driver of four state transitions
 * (request expiry, hold release, settlement reconcile, auto-complete) —
 * 2026-07 audit H1 flagged it as untested. The SQL predicates themselves
 * (lte on the deadlines, holdStillCounts) are DB behavior; these tests
 * pin the orchestration around them: auth, per-pass emails, settle
 * dispatch, counters in the response, heartbeat, and the failure alert.
 */

vi.mock('server-only', () => ({}));

const reportError = vi.fn();
vi.mock('@/lib/log', () => ({
  reportError: (...args: unknown[]) => reportError(...args),
}));

const notifyAdmin = vi.fn(async () => undefined);
vi.mock('@/lib/admin-alerts', () => ({
  notifyAdmin: (...args: unknown[]) => notifyAdmin(...(args as [])),
}));

const env = vi.hoisted(() => ({ CRON_SECRET: 'test-secret', DATABASE_URL: 'postgres://test' }));
vi.mock('@/lib/env', () => ({ serverEnv: env, hasSupportAgent: () => false }));
vi.mock('@/lib/supabase/server', () => ({
  getSupabaseServiceStorage: () => (kycStorage ? { from: () => kycStorage } : null),
}));

// Support-line sweeps (phase 1/2) are DB-bound and covered by their own
// modules; here they must simply not interfere with the booking passes.
const sweepUnacknowledgedInbound = vi.fn(async () => 0);
vi.mock('@/features/conversations/inbound', () => ({
  sweepUnacknowledgedInbound: (...args: unknown[]) => sweepUnacknowledgedInbound(...(args as [])),
  purgeExpiredConversations: async () => 0,
}));
vi.mock('@/features/support-agent/agent', () => ({ sweepPendingAgentTurns: async () => 0 }));
vi.mock('@/features/support-agent/report', () => ({ maybeSendDailyReport: async () => false }));
vi.mock('@/features/support/tickets', () => ({ sweepTicketSla: async () => 0 }));
// Prospective-host upkeep (2026-12) is DB- and provider-bound and covered
// by its own modules; same rule as the support-line sweeps above.
vi.mock('@/features/host-leads/followup', () => ({
  syncLeadStages: async () => 0,
  sendLeadFollowups: async () => 0,
  expireStaleLeads: async () => 0,
}));
vi.mock('@/features/host-leads/media', () => ({ sweepLeadMedia: async () => 0 }));

const settleBooking = vi.fn(async () => 'success' as string);
vi.mock('@/features/payments/settle', () => ({
  settleBooking: (...args: unknown[]) => settleBooking(...(args as [])),
}));

const sendBookingExpiredEmail = vi.fn(async () => undefined);
const sendBookingPaymentLapsedEmail = vi.fn(async () => undefined);
const sendBookingPrepareReminderEmail = vi.fn(async () => undefined);
const sendBookingDepartureReminderEmail = vi.fn(async () => undefined);
const sendHostHoldLapsedEmail = vi.fn(async () => undefined);
const sendBookingCompletedEmails = vi.fn(async () => undefined);
// The second chance for notices lost before the ledger (its query and
// behaviour are covered in passes/notice-redrive.test.ts); here only that
// each flipping pass asks for it, for its own notice type.
const redriveLostNotices = vi.fn<
  (redrive: { type: string; attempted: readonly string[] }, send: unknown) => Promise<number>
>(async () => 0);
vi.mock('@/features/maintenance/passes/notice-redrive', () => ({
  redriveLostNotices: (redrive: { type: string; attempted: readonly string[] }, send: unknown) =>
    redriveLostNotices(redrive, send),
}));
vi.mock('@/features/bookings/lib/booking-email', () => ({
  sendBookingCompletedEmails: (...args: unknown[]) => sendBookingCompletedEmails(...(args as [])),
  sendBookingExpiredEmail: (...args: unknown[]) => sendBookingExpiredEmail(...(args as [])),
  sendBookingPaymentLapsedEmail: (...args: unknown[]) =>
    sendBookingPaymentLapsedEmail(...(args as [])),
  sendBookingPrepareReminderEmail: (...args: unknown[]) =>
    sendBookingPrepareReminderEmail(...(args as [])),
  sendBookingDepartureReminderEmail: (...args: unknown[]) =>
    sendBookingDepartureReminderEmail(...(args as [])),
  sendHostHoldLapsedEmail: (...args: unknown[]) => sendHostHoldLapsedEmail(...(args as [])),
  sendBookingReceiptEmail: async () => undefined,
  // The retry sweep passes this registry's keys to the ledger query, so
  // the route reads it on EVERY run — an absent mock export threw before
  // the sweep's own length check and 500'd the whole cron.
  RETRYABLE_BOOKING_SENDERS: {},
}));

// The "get ready" stage fires only for a booking on the next Riyadh day
// (#273): rows that expect it carry TOMORROW, the departure rows carry TODAY.
const TODAY_RIYADH = '2026-09-11';
const TOMORROW_RIYADH = '2026-09-12';
vi.mock('@/features/bookings/lib/availability', () => ({
  addDays: (date: string, days: number) =>
    date === TODAY_RIYADH && days === 1 ? TOMORROW_RIYADH : date,
  todayInRiyadh: () => TODAY_RIYADH,
}));

// `startInstant` is used by the reminder pass to compute hours-until-start.
// In tests we encode that offset directly in `startTime` (as a number of
// hours from now) so each row's timing is deterministic and controllable.
vi.mock('@/features/bookings/lib/cancellation', () => ({
  startInstant: (_date: string, startTime: string) =>
    new Date(Date.now() + Number(startTime) * 60 * 60 * 1000),
}));

// The VAT / negative-take passes read these SQL builders too; with the
// chainable db stub their results are inert, but an absent mock export
// threw and (since per-pass isolation) showed up as a failed pass.
vi.mock('@/features/bookings/lib/payout-sql', () => ({
  paymentCollected: () => undefined,
  platformTakeExpr: () => undefined,
  rolling12mTurnoverExpr: () => undefined,
  collectedRevenue: () => undefined,
}));

interface TerminalRow {
  id: string;
  reference: string;
}

let expiredRows: TerminalRow[] = [];
let releasedRows: TerminalRow[] = [];
let completedRows: Array<{ id: string }> = [];
let stuckRows: Array<{ idempotencyKey: string }> = [];
let reminderRows: Array<{
  id: string;
  reference: string;
  preferredLanguage: 'en' | 'ar';
  date: string;
  /** Hours from now until start — see the `startInstant` mock above. */
  startTime: string;
  reminderSentAt: Date | null;
  finalReminderSentAt: Date | null;
}> = [];
let reminderStamps = 0;
let finalStamps = 0;
let heartbeats = 0;
let updateFailure: Error | null = null;
/** Pass 6 (wallet expiry) and pass 8 (KYC purge) fixtures — TEST-04. */
let expiringLots: Array<{ id: string; guestId: string; amountSar: number }> = [];
let walletBalance = { balance: 0, refundCredits: 0, refundOuts: 0 };
let staleKycDocs: Array<{ id: string; objectKey: string }> = [];
const removedObjects: string[] = [];
let kycStorage: { remove: (keys: string[]) => Promise<{ error: null }> } | null = null;
const inserted: Array<Record<string, unknown>> = [];

function updateResult(rows: unknown[]) {
  const p = Promise.resolve(undefined) as Promise<unknown> & {
    returning: () => Promise<unknown[]>;
  };
  p.returning = async () => {
    if (updateFailure) throw updateFailure;
    return rows;
  };
  return p;
}

vi.mock('@/lib/db', () => ({
  db: {
    update: () => ({
      set: (values: Record<string, unknown>) => ({
        where: () => {
          // Departure stamps `finalReminderSentAt` (plus `reminderSentAt`);
          // check it first so the two passes are counted distinctly.
          if ('finalReminderSentAt' in values) {
            finalStamps += 1;
            return updateResult([]);
          }
          if ('reminderSentAt' in values) {
            reminderStamps += 1;
            return updateResult([]);
          }
          if (values.status === 'expired') return updateResult(expiredRows);
          if (values.status === 'cancelled') return updateResult(releasedRows);
          return updateResult(completedRows);
        },
      }),
    }),
    query: {
      bookings: {
        findMany: async () => stuckRows,
      },
    },
    // The reminder pass now joins experiences + hosts (to skip withdrawn
    // experiences) and orders before limiting, so the chain is deeper.
    // Chainable stub: every link returns itself until a terminal await.
    // Chainable stub routed by the projected shape: the reminder pass
    // (default), the wallet-expiry lots and balance, the KYC purge, and
    // the settlement/VAT guards that only need an empty answer.
    select: (shape: Record<string, unknown> = {}) => {
      const rows = () => {
        if ('amountSar' in shape && 'guestId' in shape) return expiringLots;
        if ('balance' in shape) return [walletBalance];
        if ('objectKey' in shape) return staleKycDocs;
        if ('crossing' in shape) return [{ crossing: 0, total: 0 }];
        if ('refs' in shape) return [{ n: 0, refs: '' }];
        if ('alertedAt' in shape || 'vatEnabled' in shape) return [];
        if ('netSar' in shape) return [{ netSar: 0 }];
        if ('lossSar' in shape) return [{ count: 0, lossSar: 0 }];
        return reminderRows;
      };
      const chain: Record<string, unknown> = {};
      const link = () => chain;
      chain.from = link;
      chain.innerJoin = link;
      chain.leftJoin = link;
      chain.orderBy = link;
      chain.groupBy = link;
      chain.where = link;
      chain.limit = async () => rows();
      // Some passes await `.where(...)` directly with no limit.
      chain.then = (resolve: (v: unknown) => unknown) => resolve(rows());
      return chain;
    },
    insert: () => ({
      values: (values: Record<string, unknown>) => {
        inserted.push(values);
        return {
          onConflictDoUpdate: async () => {
            heartbeats += 1;
          },
          onConflictDoNothing: async () => undefined,
        };
      },
    }),
    // The wallet-expiry pass takes the guest's advisory lock inside a
    // transaction; the fake hands itself back.
    execute: async () => undefined,
    transaction: async (cb: (tx: unknown) => Promise<unknown>) => cb((await import('@/lib/db')).db),
    // Retention passes (throttle events, analytics) — bounded deletes.
    delete: () => ({ where: async () => undefined }),
  },
}));

import { GET } from '@/app/api/cron/release-holds/route';

function cronRequest(bearer = 'test-secret') {
  return new NextRequest('http://localhost/api/cron/release-holds', {
    headers: { authorization: `Bearer ${bearer}` },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  expiringLots = [];
  walletBalance = { balance: 0, refundCredits: 0, refundOuts: 0 };
  staleKycDocs = [];
  removedObjects.length = 0;
  inserted.length = 0;
  kycStorage = {
    remove: async (keys) => {
      removedObjects.push(...keys);
      return { error: null };
    },
  };
  expiredRows = [];
  releasedRows = [];
  completedRows = [];
  stuckRows = [];
  reminderRows = [];
  reminderStamps = 0;
  finalStamps = 0;
  heartbeats = 0;
  updateFailure = null;
  env.DATABASE_URL = 'postgres://test';
  settleBooking.mockResolvedValue('success');
});

describe('GET /api/cron/release-holds', () => {
  it('rejects a wrong bearer token', async () => {
    const response = await GET(cronRequest('wrong'));
    expect(response.status).toBe(401);
  });

  it('rejects (401, not 500) a same-length bearer with a non-ASCII character (issue #31)', async () => {
    // 'test-secreé' has the secret's 11 characters but 12 UTF-8 bytes.
    const response = await GET(cronRequest('test-secreé'));
    expect(response.status).toBe(401);
  });

  it('no-ops without a database', async () => {
    env.DATABASE_URL = '';
    const response = await GET(cronRequest());
    expect(await response.json()).toEqual({ released: 0, skipped: 'no-db' });
  });

  it('expires overdue requests and emails each guest', async () => {
    expiredRows = [
      { id: 'b1', reference: 'ref-1' },
      { id: 'b2', reference: 'ref-2' },
    ];
    const response = await GET(cronRequest());
    const body = await response.json();
    expect(body.expired).toBe(2);
    expect(sendBookingExpiredEmail).toHaveBeenCalledTimes(2);
    expect(sendBookingExpiredEmail).toHaveBeenCalledWith('ref-1');
    expect(sendBookingExpiredEmail).toHaveBeenCalledWith('ref-2');
  });

  it('survives an expiry-email failure and reports it', async () => {
    expiredRows = [{ id: 'b1', reference: 'ref-1' }];
    sendBookingExpiredEmail.mockRejectedValueOnce(new Error('smtp down'));
    const response = await GET(cronRequest());
    expect(response.status).toBe(200);
    expect((await response.json()).expired).toBe(1);
    expect(reportError).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ surface: 'cron-expire-requests', reference: 'ref-1' }),
    );
  });

  it('gives each flipping pass a second chance at notices lost before the ledger', async () => {
    expiredRows = [{ id: 'b1', reference: 'ref-1' }];
    releasedRows = [{ id: 'b3', reference: 'ref-3' }];
    completedRows = [{ id: 'b5' }];
    redriveLostNotices.mockClear();
    await GET(cronRequest());
    // One re-drive per pass, for its own guest notice, never re-trying
    // the bookings this same run just attempted.
    expect(
      redriveLostNotices.mock.calls.map(([redrive]) => [redrive.type, redrive.attempted]),
    ).toEqual([
      ['booking_expired', ['b1']],
      ['booking_payment_lapsed', ['b3']],
      ['booking_completed_review', ['b5']],
    ]);
  });

  it('releases lapsed holds and notifies guest and host', async () => {
    releasedRows = [{ id: 'b3', reference: 'ref-3' }];
    const response = await GET(cronRequest());
    expect((await response.json()).released).toBe(1);
    expect(sendBookingPaymentLapsedEmail).toHaveBeenCalledWith('ref-3');
    expect(sendHostHoldLapsedEmail).toHaveBeenCalledWith('ref-3');
  });

  it('reconciles stuck processing holds via settleBooking, counting only successes', async () => {
    stuckRows = [
      { idempotencyKey: 'key-a' },
      { idempotencyKey: 'key-b' },
      { idempotencyKey: 'key-c' },
    ];
    settleBooking
      .mockResolvedValueOnce('success')
      .mockResolvedValueOnce('already_settled')
      .mockResolvedValueOnce('error');
    const response = await GET(cronRequest());
    const body = await response.json();
    expect(settleBooking).toHaveBeenCalledTimes(3);
    expect(settleBooking).toHaveBeenNthCalledWith(2, 'key-b');
    expect(body.reconciled).toBe(3);
    expect(body.settled).toBe(1);
  });

  it('sends the ~24h get-ready reminder and stamps each booking once', async () => {
    reminderRows = [
      {
        id: 'b5',
        reference: 'ref-5',
        preferredLanguage: 'ar',
        date: TOMORROW_RIYADH,
        startTime: '10',
        reminderSentAt: null,
        finalReminderSentAt: null,
      },
      {
        id: 'b6',
        reference: 'ref-6',
        preferredLanguage: 'en',
        date: TOMORROW_RIYADH,
        startTime: '20',
        reminderSentAt: null,
        finalReminderSentAt: null,
      },
    ];
    const response = await GET(cronRequest());
    expect((await response.json()).reminded).toBe(2);
    expect(sendBookingPrepareReminderEmail).toHaveBeenCalledWith('ref-5', 'ar');
    expect(sendBookingPrepareReminderEmail).toHaveBeenCalledWith('ref-6', 'en');
    expect(sendBookingDepartureReminderEmail).not.toHaveBeenCalled();
    expect(reminderStamps).toBe(2);
  });

  it('sends the ~3h day-of reminder for a booking starting soon', async () => {
    reminderRows = [
      // Already had the 24h reminder; now 2h out → only the departure fires.
      {
        id: 'b7',
        reference: 'ref-7',
        preferredLanguage: 'en',
        date: TODAY_RIYADH,
        startTime: '2',
        reminderSentAt: new Date(),
        finalReminderSentAt: null,
      },
    ];
    const response = await GET(cronRequest());
    expect((await response.json()).reminded).toBe(1);
    expect(sendBookingDepartureReminderEmail).toHaveBeenCalledWith('ref-7', 'en');
    expect(sendBookingPrepareReminderEmail).not.toHaveBeenCalled();
    expect(finalStamps).toBe(1);
  });

  it('skips a booking that has already started', async () => {
    reminderRows = [
      {
        id: 'b8',
        reference: 'ref-8',
        preferredLanguage: 'en',
        date: TODAY_RIYADH,
        startTime: '-1',
        reminderSentAt: null,
        finalReminderSentAt: null,
      },
    ];
    const response = await GET(cronRequest());
    expect((await response.json()).reminded).toBe(0);
    expect(sendBookingPrepareReminderEmail).not.toHaveBeenCalled();
    expect(sendBookingDepartureReminderEmail).not.toHaveBeenCalled();
  });

  it('does not stamp a booking whose reminder failed to send', async () => {
    reminderRows = [
      {
        id: 'b5',
        reference: 'ref-5',
        preferredLanguage: 'ar',
        date: TOMORROW_RIYADH,
        startTime: '10',
        reminderSentAt: null,
        finalReminderSentAt: null,
      },
      {
        id: 'b6',
        reference: 'ref-6',
        preferredLanguage: 'en',
        date: TOMORROW_RIYADH,
        startTime: '20',
        reminderSentAt: null,
        finalReminderSentAt: null,
      },
    ];
    sendBookingPrepareReminderEmail.mockRejectedValueOnce(new Error('smtp down'));
    const response = await GET(cronRequest());
    expect((await response.json()).reminded).toBe(1);
    expect(reminderStamps).toBe(1);
  });

  it('writes the heartbeat on a successful run and reports no failed passes', async () => {
    const response = await GET(cronRequest());
    expect(heartbeats).toBe(1);
    expect(await response.json()).toMatchObject({ failedPasses: [], heartbeat: true });
    expect(notifyAdmin).not.toHaveBeenCalledWith(
      'cron_failed',
      expect.anything(),
      expect.anything(),
    );
  });

  // Per-pass isolation (2026-09 engineering audit OPS-03): a failing pass
  // is reported by name and the run continues; only a MONEY pass failing
  // withholds the heartbeat, so the watchdog escalates.
  it('isolates a failing money pass: reports it, withholds the heartbeat, keeps running', async () => {
    updateFailure = new Error('db down');
    const response = await GET(cronRequest());
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.failedPasses).toEqual(
      expect.arrayContaining(['0-expire-requests', '1-release-holds']),
    );
    expect(body.heartbeat).toBe(false);
    expect(heartbeats).toBe(0);
    // Later passes still ran: the reminder pass is reported, not skipped.
    expect(body.reminded).toBe(0);
    expect(notifyAdmin).toHaveBeenCalledWith(
      'cron_failed',
      expect.objectContaining({ job: 'release-holds', heartbeat: 'withheld' }),
      expect.objectContaining({ fingerprint: expect.stringContaining('release-holds:') }),
    );
  });

  it('a failing best-effort sweep does not stop later passes or the heartbeat', async () => {
    sweepUnacknowledgedInbound.mockRejectedValueOnce(new Error('support line down'));
    const response = await GET(cronRequest());
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.failedPasses).toEqual(['3c-support-inbound']);
    expect(body.heartbeat).toBe(true);
    expect(heartbeats).toBe(1);
    // The sweep after it and the completion pass still ran.
    expect(body.agentSwept).toBe(0);
    expect(body.completed).toBe(0);
    expect(reportError).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({ pass: '3c-support-inbound' }),
    );
    expect(notifyAdmin).toHaveBeenCalledWith(
      'cron_failed',
      expect.objectContaining({ passes: '3c-support-inbound', heartbeat: 'stamped' }),
      expect.anything(),
    );
  });
});

describe('wallet credit expiry (pass 6) — TEST-04 fixtures', () => {
  it('expires a lapsed lot, floored at the unprotected balance, once', async () => {
    expiringLots = [{ id: 'lot1', guestId: 'g1', amountSar: 100 }];
    walletBalance = { balance: 60, refundCredits: 0, refundOuts: 0 };
    const body = await (await GET(cronRequest())).json();
    expect(body.expiredCreditSar).toBe(60);
    expect(inserted.find((row) => row.type === 'expiry')).toMatchObject({
      guestId: 'g1',
      amountSar: -60,
      idempotencyKey: 'expiry:lot1',
    });
  });

  it("never spends the guest's own refund credit to expire a goodwill lot", async () => {
    expiringLots = [{ id: 'lot1', guestId: 'g1', amountSar: 100 }];
    walletBalance = { balance: 100, refundCredits: 100, refundOuts: 0 };
    const body = await (await GET(cronRequest())).json();
    expect(body.expiredCreditSar).toBe(0);
    expect(inserted.some((row) => row.type === 'expiry')).toBe(false);
  });
});

describe('KYC document retention (pass 8) — TEST-04 fixtures', () => {
  it('removes the storage objects first, then the rows', async () => {
    staleKycDocs = [
      { id: 'd1', objectKey: 'kyc/u1/id.pdf' },
      { id: 'd2', objectKey: 'kyc/u1/iban.pdf' },
    ];
    const body = await (await GET(cronRequest())).json();
    expect(removedObjects).toEqual(['kyc/u1/id.pdf', 'kyc/u1/iban.pdf']);
    expect(body.kycDocumentsPurged).toBe(2);
    expect(body.failedPasses).not.toContain('8-kyc-retention');
  });

  it('skips the purge entirely without a service-role storage client', async () => {
    staleKycDocs = [{ id: 'd1', objectKey: 'kyc/u1/id.pdf' }];
    kycStorage = null;
    const body = await (await GET(cronRequest())).json();
    expect(removedObjects).toEqual([]);
    expect(body.kycDocumentsPurged).toBe(0);
  });
});
