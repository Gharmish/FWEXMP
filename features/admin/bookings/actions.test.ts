import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createDbFake } from '@/lib/test/db-fake';

/**
 * Admin money actions (2026-09 engineering audit TEST-03): the emergency
 * cancellation's atomic cancel + credit + refunded flip, and refundBooking's
 * eligibility gates. Every branch here moves or refuses to move real
 * money, and none of it was covered.
 */

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/log', () => ({ reportError: vi.fn() }));
vi.mock('@/lib/env', () => ({
  hasHyperpay: () => true,
  serverEnv: { DATABASE_URL: 'postgres://test' },
}));
vi.mock('@/lib/admin-alerts', () => ({ notifyAdmin: vi.fn() }));
vi.mock('@/lib/analytics/server-events', () => ({ reportGa4Refund: vi.fn() }));
vi.mock('@/lib/platform-settings', () => ({
  getPlatformSettingsStrict: async () => ({ refundsViaBankTransfer: true, vatEnabled: false }),
}));
vi.mock('@/lib/i18n', () => ({
  redirect: (args: { href: string }) => {
    throw new Error(`REDIRECT:${args.href}`);
  },
}));
let actor: Record<string, unknown> = { adminUserId: 'admin-1' };
vi.mock('@/features/admin/guard', () => ({
  requireAdminActor: async () => actor,
  adminGateRefused: (a: Record<string, unknown>) => 'refused' in a,
  adminFailureMessage: () => 'forbidden',
}));
vi.mock('@/features/bookings/lib/transition-executor', () => ({
  executeBookingTransition: vi.fn(),
}));
vi.mock('@/features/payments/lib/hyperpay', () => ({
  isSuccessfulResult: () => true,
  refundPayment: vi.fn(),
}));
const ledger = vi.hoisted(() => ({ inFlight: false }));
vi.mock('@/features/payments/ledger', () => ({
  latestPaymentEvent: async () => null,
  recordPaymentEvent: vi.fn(),
  refundInFlight: async () => ledger.inFlight,
  refundOutcomeUnknown: async () => false,
  resolvePaymentChannel: async () => 'card',
}));
vi.mock('@/features/bookings/lib/clawback', () => ({ recordClawbackIfPaidOut: vi.fn() }));
const releaseWalletReservationTx = vi.fn(async () => undefined);
vi.mock('@/features/wallet/reservation', () => ({
  creditWalletRefund: vi.fn(),
  releaseWalletReservationTx: (...args: unknown[]) => releaseWalletReservationTx(...(args as [])),
}));
const creditWalletTxIdempotent = vi.fn(async () => undefined);
vi.mock('@/features/wallet/ledger', () => ({
  creditWalletTxIdempotent: (...args: unknown[]) => creditWalletTxIdempotent(...(args as [])),
}));
const sendBookingCancellationEmail = vi.fn(async () => undefined);
const sendHostBookingCancelledEmail = vi.fn(async () => undefined);
vi.mock('@/features/bookings/lib/booking-email', () => ({
  sendBookingCancellationEmail: (...args: unknown[]) =>
    sendBookingCancellationEmail(...(args as [])),
  sendHostBookingCancelledEmail: (...args: unknown[]) =>
    sendHostBookingCancelledEmail(...(args as [])),
}));

type BookingRow = Record<string, unknown>;
let booking: BookingRow | undefined;
let dispute: { id: string } | undefined;
let updateRows: unknown[] = [{ id: 'b1' }];
const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof createDbFake> | null }));
vi.mock('@/lib/db', () => ({
  get db() {
    return fake.current;
  },
}));

import { emergencyCancelBooking, refundBooking } from './actions';

const BOOKING_ID = '11111111-1111-4111-8111-111111111111';

function form(over: Record<string, string> = {}): FormData {
  const fd = new FormData();
  fd.set('bookingId', BOOKING_ID);
  fd.set('reason', 'Host taken ill — cancelling today');
  fd.set('locale', 'en');
  for (const [k, v] of Object.entries(over)) fd.set(k, v);
  return fd;
}

function paidConfirmed(over: BookingRow = {}): BookingRow {
  return {
    id: BOOKING_ID,
    guestId: 'g1',
    status: 'confirmed',
    paymentStatus: 'paid',
    paymentReference: 'pay-1',
    totalAmount: 300,
    walletAppliedSar: 50,
    refundDueSar: null,
    idempotencyKey: 'ref-1',
    guest: { preferredLanguage: 'en', phone: '+966500000000', authUserId: null },
    ...over,
  };
}

const initial = { success: false as const };

/** Every column a drizzle condition tree names (cycle-safe; columns point back at their table). */
function columnNamesIn(
  node: unknown,
  found: string[] = [],
  seen = new WeakSet<object>(),
): string[] {
  if (!node || typeof node !== 'object') return found;
  if (seen.has(node)) return found;
  seen.add(node);
  if (
    'name' in node &&
    typeof node.name === 'string' &&
    'columnType' in node &&
    typeof node.columnType === 'string'
  ) {
    found.push(node.name);
    return found;
  }
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) value.forEach((v) => columnNamesIn(v, found, seen));
    else if (value && typeof value === 'object') columnNamesIn(value, found, seen);
  }
  return found;
}

beforeEach(() => {
  actor = { adminUserId: 'admin-1' };
  booking = paidConfirmed();
  dispute = undefined;
  updateRows = [{ id: BOOKING_ID }];
  ledger.inFlight = false;
  releaseWalletReservationTx.mockClear();
  creditWalletTxIdempotent.mockClear();
  sendBookingCancellationEmail.mockClear();
  sendHostBookingCancelledEmail.mockClear();
  fake.current = createDbFake({
    query: {
      disputes: { findFirst: () => dispute },
      bookings: { findFirst: () => booking },
    },
    update: () => updateRows,
  });
});

const redirected = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (error) {
    return (error as Error).message;
  }
  return null;
};

describe('emergencyCancelBooking', () => {
  it('refuses a non-admin before touching the database', async () => {
    actor = { refused: true };
    expect(await emergencyCancelBooking(initial, form())).toEqual({
      success: false,
      message: 'forbidden',
    });
    expect(fake.current?.updates).toEqual([]);
  });

  it('reports a bad id or an empty reason as validation, echoing the reason', async () => {
    const out = await emergencyCancelBooking(initial, form({ bookingId: 'nope' }));
    expect(out).toMatchObject({ success: false, message: 'validation' });
    expect(await emergencyCancelBooking(initial, form({ reason: '  ' }))).toMatchObject({
      message: 'validation',
    });
  });

  it('will not cancel over an open dispute', async () => {
    dispute = { id: 'd1' };
    expect(await emergencyCancelBooking(initial, form())).toMatchObject({
      message: 'dispute_open',
    });
    expect(fake.current?.updates).toEqual([]);
  });

  it('is not_found for an unknown booking and wrong_state for terminal or already-owed ones', async () => {
    booking = undefined;
    expect(await emergencyCancelBooking(initial, form())).toMatchObject({ message: 'not_found' });
    booking = paidConfirmed({ status: 'completed' });
    expect(await emergencyCancelBooking(initial, form())).toMatchObject({ message: 'wrong_state' });
    booking = paidConfirmed({ refundDueSar: 120 });
    expect(await emergencyCancelBooking(initial, form())).toMatchObject({ message: 'wrong_state' });
    expect(fake.current?.updates).toEqual([]);
  });

  it('re-asserts the payment state it read in the cancel write', async () => {
    // The refund-or-release decision below the write is made on the
    // payment state AS READ; without this predicate a settle landing in
    // between left a paid booking cancelled with nothing returned.
    await redirected(emergencyCancelBooking(initial, form()));
    const columns = columnNamesIn(fake.current?.updateConditions[0]);
    expect(columns).toEqual(
      expect.arrayContaining(['id', 'status', 'paymentStatus', 'refundDueSar']),
    );
  });

  it('loses cleanly when the conditional cancel matches no row', async () => {
    updateRows = [];
    expect(await emergencyCancelBooking(initial, form())).toMatchObject({ message: 'wrong_state' });
    expect(creditWalletTxIdempotent).not.toHaveBeenCalled();
  });

  it('paid booking: cancels, credits the FULL paid base once, flips to refunded, tells the guest, redirects', async () => {
    const outcome = await redirected(emergencyCancelBooking(initial, form()));
    expect(outcome).toBe('REDIRECT:/admin/bookings');
    const updates = fake.current?.updates ?? [];
    expect(updates[0]).toMatchObject({
      status: 'cancelled',
      cancellationKind: 'emergency',
      cancellationReason: 'Host taken ill — cancelling today',
    });
    expect(creditWalletTxIdempotent).toHaveBeenCalledTimes(1);
    const [, credit] = creditWalletTxIdempotent.mock.calls[0] as unknown as [
      unknown,
      Record<string, unknown>,
    ];
    expect(credit).toMatchObject({
      guestId: 'g1',
      type: 'refund_credit',
      amountSar: 350,
      idempotencyKey: `refund:${BOOKING_ID}`,
      expiresAt: null,
      actorUserId: 'admin-1',
    });
    expect(updates[1]).toMatchObject({
      status: 'refunded',
      refundMethod: 'wallet',
      refundedAmountSar: 350,
    });
    expect(releaseWalletReservationTx).not.toHaveBeenCalled();
    expect(sendBookingCancellationEmail).toHaveBeenCalledWith(
      'ref-1',
      'wallet_credited',
      expect.objectContaining({ cancelledBy: 'operator', refundAmountSar: 350 }),
    );
  });

  it('refuses a paid booking on a phone-less, account-less guest row: its credit is unreachable (#68)', async () => {
    booking = paidConfirmed({ guest: { preferredLanguage: 'en', phone: null, authUserId: null } });
    expect(await emergencyCancelBooking(initial, form())).toEqual({
      success: false,
      message: 'wallet_unreachable',
      values: { reason: 'Host taken ill — cancelling today' },
    });
    expect(fake.current?.updates).toEqual([]);
    expect(creditWalletTxIdempotent).not.toHaveBeenCalled();
    expect(sendBookingCancellationEmail).not.toHaveBeenCalled();
  });

  it('still credits a phone-less row that an account owns', async () => {
    booking = paidConfirmed({ guest: { preferredLanguage: 'en', phone: null, authUserId: 'u1' } });
    expect(await redirected(emergencyCancelBooking(initial, form()))).toBe(
      'REDIRECT:/admin/bookings',
    );
    expect(creditWalletTxIdempotent).toHaveBeenCalledTimes(1);
  });

  it('still cancels an UNPAID booking on a phone-less, account-less row (no credit moves)', async () => {
    booking = paidConfirmed({
      paymentStatus: 'unpaid',
      walletAppliedSar: 0,
      guest: { preferredLanguage: 'en', phone: null, authUserId: null },
    });
    expect(await redirected(emergencyCancelBooking(initial, form()))).toBe(
      'REDIRECT:/admin/bookings',
    );
    expect(creditWalletTxIdempotent).not.toHaveBeenCalled();
  });

  it('unpaid booking with applied credit: releases the reservation and credits nothing', async () => {
    booking = paidConfirmed({ paymentStatus: 'unpaid', walletAppliedSar: 50 });
    const outcome = await redirected(emergencyCancelBooking(initial, form()));
    expect(outcome).toBe('REDIRECT:/admin/bookings');
    expect(releaseWalletReservationTx).toHaveBeenCalledTimes(1);
    expect(creditWalletTxIdempotent).not.toHaveBeenCalled();
    expect(fake.current?.updates).toHaveLength(1);
  });

  it('a failed guest email never fails the cancellation', async () => {
    sendBookingCancellationEmail.mockRejectedValueOnce(new Error('resend down'));
    expect(await redirected(emergencyCancelBooking(initial, form()))).toBe(
      'REDIRECT:/admin/bookings',
    );
  });
});

describe('refundBooking eligibility', () => {
  it('validates the id', async () => {
    expect(await refundBooking(initial, form({ bookingId: 'x' }))).toMatchObject({
      message: 'validation',
    });
  });

  it('is not_found for an unknown booking', async () => {
    booking = undefined;
    expect(await refundBooking(initial, form())).toMatchObject({ message: 'not_found' });
  });

  it('refuses a confirmed booking that never paid, and a pending one', async () => {
    booking = paidConfirmed({ paymentStatus: 'unpaid' });
    expect(await refundBooking(initial, form())).toMatchObject({ message: 'wrong_state' });
    booking = paidConfirmed({ status: 'pending', paymentStatus: 'unpaid' });
    expect(await refundBooking(initial, form())).toMatchObject({ message: 'wrong_state' });
  });

  it('refuses to step into a gateway reversal already in flight', async () => {
    ledger.inFlight = true;
    expect(await refundBooking(initial, form())).toMatchObject({ message: 'wrong_state' });
    expect(fake.current?.updates).toEqual([]);
  });
});

/**
 * The host's calendar changes on every admin cancel or refund of a live
 * booking, yet only the guest used to hear about it (#408, OPS_AUDIT P1):
 * the executor's admin-cancel arm sends `sendHostBookingCancelledEmail`,
 * and these two actions run their own flow and skipped it.
 */
describe('admin cancel and refund tell the host (#408)', () => {
  it('emergency cancel: notifies the host once with the booking reference', async () => {
    expect(await redirected(emergencyCancelBooking(initial, form()))).toBe(
      'REDIRECT:/admin/bookings',
    );
    expect(sendHostBookingCancelledEmail).toHaveBeenCalledTimes(1);
    expect(sendHostBookingCancelledEmail).toHaveBeenCalledWith('ref-1');
  });

  it('emergency cancel: an unpaid pending request also tells the host', async () => {
    booking = paidConfirmed({ status: 'pending', paymentStatus: 'unpaid', walletAppliedSar: 0 });
    expect(await redirected(emergencyCancelBooking(initial, form()))).toBe(
      'REDIRECT:/admin/bookings',
    );
    expect(sendHostBookingCancelledEmail).toHaveBeenCalledWith('ref-1');
  });

  it('emergency cancel: a refused attempt never pages the host', async () => {
    booking = paidConfirmed({ status: 'completed' });
    expect(await emergencyCancelBooking(initial, form())).toMatchObject({ message: 'wrong_state' });
    updateRows = [];
    booking = paidConfirmed();
    expect(await emergencyCancelBooking(initial, form())).toMatchObject({ message: 'wrong_state' });
    expect(sendHostBookingCancelledEmail).not.toHaveBeenCalled();
  });

  it('emergency cancel: a failed host notice never fails the cancellation', async () => {
    sendHostBookingCancelledEmail.mockRejectedValueOnce(new Error('resend down'));
    expect(await redirected(emergencyCancelBooking(initial, form()))).toBe(
      'REDIRECT:/admin/bookings',
    );
    expect(sendBookingCancellationEmail).toHaveBeenCalledTimes(1);
  });

  it('refund of a confirmed booking: notifies the host once with the booking reference', async () => {
    expect(await redirected(refundBooking(initial, form()))).toBe('REDIRECT:/admin/bookings');
    expect(sendHostBookingCancelledEmail).toHaveBeenCalledTimes(1);
    expect(sendHostBookingCancelledEmail).toHaveBeenCalledWith('ref-1');
  });

  it('refund of a completed booking: the host delivered it, so no cancellation notice', async () => {
    booking = paidConfirmed({ status: 'completed' });
    expect(await redirected(refundBooking(initial, form()))).toBe('REDIRECT:/admin/bookings');
    expect(sendHostBookingCancelledEmail).not.toHaveBeenCalled();
  });

  it('settling a queued refund on a cancelled booking: the cancellation already told the host', async () => {
    booking = paidConfirmed({ status: 'cancelled', refundDueSar: 150 });
    expect(await redirected(refundBooking(initial, form()))).toBe('REDIRECT:/admin/bookings');
    expect(sendBookingCancellationEmail).toHaveBeenCalledTimes(1);
    expect(sendHostBookingCancelledEmail).not.toHaveBeenCalled();
  });

  it('refund: a refused attempt never pages the host', async () => {
    ledger.inFlight = true;
    expect(await refundBooking(initial, form())).toMatchObject({ message: 'wrong_state' });
    ledger.inFlight = false;
    updateRows = [];
    expect(await refundBooking(initial, form())).toMatchObject({ message: 'wrong_state' });
    expect(sendHostBookingCancelledEmail).not.toHaveBeenCalled();
  });

  it('refund: a failed host notice never fails the refund', async () => {
    sendHostBookingCancelledEmail.mockRejectedValueOnce(new Error('resend down'));
    expect(await redirected(refundBooking(initial, form()))).toBe('REDIRECT:/admin/bookings');
  });
});
