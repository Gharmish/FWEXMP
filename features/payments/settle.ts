import { and, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { serverEnv, hasHyperpay } from '@/lib/env';
import { bookings } from '@/db/schema';
import { reportError } from '@/lib/log';
import { reportTikTokPurchase } from '@/lib/analytics/server-events';
import { grantReferralRewards } from '@/features/marketing/referral';
import { notifyAdmin } from '@/lib/admin-alerts';
import { isArPlaceholder } from '@/lib/ar-placeholder';
import { getPlatformSettingsStrict } from '@/lib/platform-settings';
import {
  classifyResult,
  gatewayChannels,
  getPaymentStatus,
  queryPaymentsByReference,
} from '@/features/payments/lib/hyperpay';
import { isNoPaymentSession, pickCapture } from '@/features/payments/lib/hyperpay-core';
import { recordPaymentEvent, resolvePaymentChannel } from '@/features/payments/ledger';
import { executeRefund } from '@/features/bookings/lib/refund';
import {
  sendBookingPaymentFailedEmail,
  sendHostPaymentReceivedEmail,
} from '@/features/bookings/lib/booking-email';
import type {
  CaptureLookup,
  PaymentChannel,
  PaymentOutcome,
  PaymentStatusResponse,
  ReportedPayment,
} from '@/features/payments/types';

/**
 * Result of a settle call. `already_settled` is the idempotent no-op —
 * the booking was paid before this call. Callers treat it like success
 * for display but must NOT re-fire success side effects (receipt /
 * host email), so a replayed return URL can't spam anyone.
 */
/**
 * `anomaly` is a PERMANENT refusal: the capture is real but can never
 * settle this booking (amount/currency mismatch, or the amounts moved
 * mid-settle). A human has been alerted; retrying changes nothing, so
 * callers that drive a retry loop — the OPPWA webhook, the cron
 * reconcile — must acknowledge rather than re-fire (2026-07-28 fourth
 * audit). `error` stays TRANSIENT and remains worth retrying.
 */
/**
 * `not_found` is likewise PERMANENT: the reference matches no booking at
 * all (cross-environment webhook traffic, test-entity noise). There is
 * nothing to settle and never will be — retry-driving callers must
 * acknowledge it, not 500 for a redelivery loop (2026-08-01 ninth audit;
 * the webhook used to retry unknown references forever).
 */
export type SettleOutcome = PaymentOutcome | 'already_settled' | 'error' | 'anomaly' | 'not_found';

/** Lifecycle states where a captured charge has no booking to pay for. */
const DEAD_STATUSES = ['cancelled', 'refunded', 'declined', 'expired'] as const;

/**
 * One bounded retry on the status fetch (2026-07 audit M5): a single
 * transient gateway 5xx during `/pay/return` used to leave a PAID
 * booking stuck in `processing` until the daily cron reconcile — the
 * guest saw an error page for up to 24h. One retry after a short pause
 * absorbs blips without meaningfully extending the request; anything
 * beyond that still falls to the webhook/cron.
 */
async function getPaymentStatusWithRetry(
  checkoutId: string,
  channel: PaymentChannel,
): Promise<ReturnType<typeof getPaymentStatus>> {
  try {
    return await getPaymentStatus(checkoutId, channel);
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 750));
    return getPaymentStatus(checkoutId, channel);
  }
}

/**
 * A status a caller ALREADY fetched for a checkout, moments ago.
 * `createCheckout` probes the live checkout before deciding what to do
 * with it; handing that answer over keeps settle from issuing a second
 * status GET back-to-back on the same id — OPPWA allows two per checkout
 * per minute and refuses the third as throttled. Honoured only when it is
 * for the checkout the booking row holds NOW; otherwise settle fetches
 * its own. Not caller-controlled input: `settleBooking` is not a server
 * action, and the only producer is our own gateway client.
 */
export interface KnownGatewayStatus {
  checkoutId: string;
  status: PaymentStatusResponse;
}

/**
 * Ask the transaction report whether the gateway holds money for this
 * booking — the question the status GET can no longer answer once the
 * checkout session is gone. Every configured entity is asked (the report
 * is entity-scoped and a channel switch moves a booking across entities).
 *
 * An entity that could not be asked THROWS unless another already showed
 * a live capture: "one entity said nothing, the other didn't answer" is
 * not "nothing was paid", and the caller abandons on `none`.
 */
async function findCapture(
  reference: string,
  channel: PaymentChannel,
  amountSar: number,
): Promise<CaptureLookup> {
  const reported: ReportedPayment[] = [];
  let failure: unknown = null;
  for (const entity of gatewayChannels(channel)) {
    try {
      reported.push(...(await queryPaymentsByReference(reference, entity)));
    } catch (error) {
      failure = error;
    }
  }
  const found = pickCapture(reported, reference, amountSar);
  if (failure !== null) {
    if (found.kind !== 'captured') throw failure;
    reportError(failure, { surface: 'payment-settle:reportQuery', reference });
  }
  return found;
}

/**
 * Settle a booking against HyperPay — the **source of truth**. Called from
 * the `shopperResultUrl` return route, the OPPWA webhook, and the cron's
 * reconcile pass (never trusting the browser redirect): fetches the
 * authoritative payment status, classifies the result code, and moves the
 * booking to paid/failed. Idempotent — a second call on an already-paid
 * booking returns `already_settled` without side effects.
 *
 * Charge-for-a-dead-booking guard: if the capture succeeded but the
 * booking was meanwhile cancelled/declined/expired (e.g. the guest
 * cancelled from another tab mid-3DS), the payment is recorded and then
 * immediately refunded via the shared executor — money never silently
 * sticks to a booking nobody holds.
 */

/**
 * Record a PERMANENT settle anomaly and tell a human — but only the
 * first time for this booking (2026-07-28 fifth audit). The reconcile
 * pass re-runs `settleBooking` hourly by design; without this stamp
 * each pass fired a fresh `settle_anomaly` email for a booking that can
 * never settle. Returns nothing: alerting is best-effort.
 */
async function recordSettleAnomaly(
  bookingId: string,
  problem: string,
  detail: Record<string, string | number | null | undefined>,
): Promise<void> {
  let firstTime = true;
  try {
    // Keyed on the PROBLEM, not just the booking (2026-07-28 sixth
    // audit). A booking-scoped stamp meant a currency mismatch on one
    // checkout permanently silenced a later, different anomaly — e.g. a
    // second real unmatched capture after a promo-superseded retry —
    // because nothing clears the stamp between checkouts.
    firstTime = await db.transaction(async (tx) => {
      const claimed = await tx
        .update(bookings)
        .set({ settleAnomalyAt: new Date(), settleAnomalyKind: problem })
        .where(
          and(
            eq(bookings.id, bookingId),
            // `isDistinctFrom`, NOT `ne` (2026-07-28 seventh audit): SQL
            // three-valued logic makes `NULL <> 'x'` evaluate to NULL, not
            // true, so a row stamped by an earlier deploy — `settleAnomalyAt`
            // set while `settleAnomalyKind` was still a fresh NULL column —
            // matched nothing and had its alert suppressed permanently, for
            // every anomaly kind. That is the exact failure this dedupe was
            // built to prevent.
            or(
              isNull(bookings.settleAnomalyAt),
              sql`${bookings.settleAnomalyKind} is distinct from ${problem}`,
            ),
          ),
        )
        .returning({ id: bookings.id });
      if (claimed.length === 0) return false;
      // A durable DB record of the anomaly, independent of email
      // (2026-07-28 seventh audit) — but ONCE, inside the dedupe (2026-07-28
      // eighth audit), and in the SAME transaction as the stamp (2026-09
      // engineering audit DATA-03) so the two commit together — behind a
      // SAVEPOINT, so a failing ledger insert can never roll the stamp
      // back: without the stamp `firstTime` stays true and this alert
      // fires again on every hourly reconcile (second-pass verification
      // F3), the exact storm the stamp exists to stop.
      try {
        await tx.transaction(async (inner) => {
          await recordPaymentEvent(
            {
              bookingId,
              type: 'settle_failed',
              amountSar: null,
              gatewayId: null,
              resultCode: `ANOMALY:${problem}`,
              actorUserId: null,
            },
            inner,
          );
        });
      } catch (error) {
        reportError(error, { surface: 'payment-settle:anomalyLedger', bookingId });
      }
      return true;
    });
  } catch (error) {
    // Couldn't stamp — alert anyway rather than swallow a real capture.
    reportError(error, { surface: 'payment-settle:anomalyStamp', bookingId });
  }
  if (firstTime) await notifyAdmin('settle_anomaly', detail);
}

export async function settleBooking(
  reference: string,
  known?: KnownGatewayStatus,
): Promise<SettleOutcome> {
  if (!hasHyperpay() || !serverEnv.DATABASE_URL) return 'error';

  try {
    const booking = await db.query.bookings.findFirst({
      where: eq(bookings.idempotencyKey, reference),
      columns: {
        id: true,
        checkoutId: true,
        paymentStatus: true,
        status: true,
        totalAmount: true,
        walletAppliedSar: true,
        // Server-side conversion reporting (see the paid transition below).
        ttclid: true,
      },
      // Invoice-immutability snapshots: the issued invoice must keep the
      // item description and buyer name as they were at payment time.
      with: {
        experience: { columns: { titleEn: true, titleAr: true, slug: true } },
        guest: { columns: { name: true } },
      },
    });

    if (!booking) return 'not_found';
    if (!booking.checkoutId) return 'error';
    if (booking.paymentStatus === 'paid') return 'already_settled';

    const channel = await resolvePaymentChannel(booking.id, booking.checkoutId);
    let status =
      known && known.checkoutId === booking.checkoutId
        ? known.status
        : await getPaymentStatusWithRetry(booking.checkoutId, channel);
    let outcome = classifyResult(status.result.code);
    /** The raw status code a report-recovered capture replaced (ledger provenance). */
    let recoveredFrom: string | null = null;

    // "No payment session" is NOT a verdict on the money (2026-09-21). The
    // gateway keeps a checkout session ~30 minutes; after that the status
    // GET answers 200.300.404 for a CAPTURED checkout exactly as it does
    // for an untouched one — verified on the test server against three
    // paid checkouts. The reconcile pass only polls rows past their
    // payment deadline, i.e. almost always after that window, so a guest
    // who paid, lost the tab during 3DS and whose webhook was missed used
    // to be read as "abandoned": handed back to `unpaid`, system-cancelled
    // by the release pass an hour later, never alerted — and free to be
    // charged again. The transaction report is keyed on OUR reference and
    // does not expire, so ask it before believing nothing was paid.
    if (isNoPaymentSession(status.result.code)) {
      let found: CaptureLookup;
      try {
        found = await findCapture(reference, channel, booking.totalAmount);
      } catch (error) {
        // Fail CLOSED: without the report a paid booking and an abandoned
        // one are indistinguishable, so the row stays `processing` (the
        // release pass never touches it) and the webhook/cron retry. One
        // page a day, platform-wide — a report that is down or not enabled
        // on this entity silently parks every expired checkout, and the
        // 24h stuck-settlement alert is a long time to learn that.
        reportError(error, { surface: 'payment-settle:reportQuery', reference });
        await notifyAdmin(
          'settle_anomaly',
          {
            reference,
            problem:
              'checkout session expired and the HyperPay transaction report could not be read — a paid booking cannot be told from an abandoned one',
            action:
              'the booking stays processing and is retried hourly; if this repeats, confirm GET /v1/query is enabled for the entity and check the reference in the HyperPay portal',
          },
          { fingerprint: 'settle-report-unavailable', quietWindowMs: 24 * 3_600_000 },
        );
        return 'error';
      }
      // A debit still in flight at the gateway: leave the row `processing`.
      if (found.kind === 'pending') return 'pending';
      if (found.kind === 'captured') {
        if (found.liveDebits > 1) {
          // More than one unreversed capture for one booking is a double
          // charge. One of them settles the booking below; a human must
          // send the rest back.
          await notifyAdmin(
            'settle_anomaly',
            {
              reference,
              problem: `${found.liveDebits} successful unreversed captures exist for this booking — one settles it, refund the others at HyperPay`,
              settlingFromPaymentId: found.payment.id,
            },
            { fingerprint: `multi-capture:${reference}`, quietWindowMs: 24 * 3_600_000 },
          );
        }
        // Settle from the report entry down the SAME success path: the
        // amount/currency guards, the conditional-UPDATE arbiter and the
        // ledger row below all apply unchanged. A capture at the wrong
        // amount (a superseded checkout priced before a promo/credit
        // change) therefore lands as an amount-mismatch anomaly with a
        // human paged — never as "abandoned".
        recoveredFrom = status.result.code;
        status = {
          id: found.payment.id,
          result: {
            code: found.payment.result?.code ?? '',
            description: found.payment.result?.description ?? '',
          },
          amount: found.payment.amount,
          currency: found.payment.currency,
          paymentBrand: found.payment.paymentBrand,
        };
        outcome = 'success';
      }
    }

    if (outcome === 'success') {
      // Defence in depth: verify the amount and currency HyperPay reports
      // match what we expect before settling. `amount` is a `xx.xx` string.
      // Exact comparison: every checkout is prepared as a whole-SAR
      // `xx.00` string, so ANY fractional drift is an anomaly — rounding
      // it away would silently accept a capture that differs by up to
      // 0.49 SAR from what we booked.
      const reported = Number.parseFloat(status.amount ?? 'NaN');
      // A capture that lands on a booking already dead is not "the wrong
      // amount for what the guest owes" — nothing is owed, and the whole
      // of it goes back. The one way it differs from the row's total is
      // routine: cancelling mid-3DS releases redeemed credit, which
      // restores `totalAmount` to the pre-credit figure while the card is
      // still being charged the smaller one (wallet/reservation.ts keeps
      // the checkout id precisely so this capture can be refunded). Read
      // as a mismatch, that capture sat stranded on a cancelled booking
      // until a human worked the alert (2026-12-25 scan). So the dead
      // booking is settled AT the captured amount — written in the same
      // conditional UPDATE below — and the dead-booking branch refunds it.
      const lateCapture =
        (DEAD_STATUSES as readonly string[]).includes(booking.status) &&
        Number.isInteger(reported) &&
        reported > 0 &&
        reported !== booking.totalAmount &&
        status.currency === 'SAR';
      /** What the card actually paid: the booked total, or a late capture's own amount. */
      const capturedSar = lateCapture ? reported : booking.totalAmount;
      if (!lateCapture && (!Number.isFinite(reported) || reported !== booking.totalAmount)) {
        reportError(new Error('HyperPay amount mismatch'), {
          surface: 'payment-settle',
          reference,
          expected: booking.totalAmount,
          reported: status.amount,
        });
        await recordSettleAnomaly(booking.id, 'amount mismatch', {
          problem: 'amount mismatch',
          reference,
          expectedSar: booking.totalAmount,
          reported: status.amount ?? null,
        });
        return 'anomaly';
      }
      // A missing currency is as suspicious as a wrong one (2026-07-20
      // audit — the old `status.currency &&` guard silently accepted a
      // response that omitted the field).
      if (status.currency !== 'SAR') {
        reportError(new Error('HyperPay currency mismatch'), {
          surface: 'payment-settle',
          reference,
          reported: status.currency ?? 'missing',
        });
        await recordSettleAnomaly(booking.id, 'currency mismatch or missing', {
          problem: 'currency mismatch or missing',
          reference,
          reported: status.currency ?? 'missing',
        });
        return 'anomaly';
      }

      // VAT tax point: stamp the platform's rate + registration number on
      // the booking at the moment it becomes paid. Null while the VAT
      // toggle is off — receipts/invoices render exclusively from this
      // snapshot, so flipping the toggle later never restates history.
      // STRICT read: a DB error here throws (caught below → 'error'),
      // leaving the booking `processing` for the webhook/cron to retry.
      // Degrading to defaults would silently settle a registered-era
      // payment without VAT — under-declared output tax.
      const { vatEnabled, vatRateBps, vatRegistrationNumber } = await getPlatformSettingsStrict();

      let ledgerFailed = false;
      const won = await db.transaction(async (tx) => {
        const rows = await tx
          .update(bookings)
          .set({
            paymentStatus: 'paid',
            paidAt: new Date(),
            paymentReference: status.id,
            paymentBrand: status.paymentBrand ?? null,
            vatRateBps: vatEnabled ? vatRateBps : null,
            vatRegistrationNumber: vatEnabled ? vatRegistrationNumber : null,
            // A settle that succeeds resolves any earlier anomaly on this
            // booking (2026-07-28 eighth audit) — e.g. a transient poll
            // that omitted `currency`. Left set, the admin page showed a
            // permanent "payment under review, guest cannot pay" banner on
            // a fully-paid booking.
            settleAnomalyAt: null,
            settleAnomalyKind: null,
            invoiceItemEn: booking.experience.titleEn,
            // Never snapshot the `TODO(ar)` marker onto an immutable
            // financial document (2026-08-02 ops audit): the admin editor
            // could (re)introduce it on a live listing, and this snapshot
            // is deliberately never re-read from the live row — so the
            // marker would sit on the guest's receipt/tax invoice forever.
            // English fallback beats scaffolding text on a ZATCA document.
            invoiceItemAr: isArPlaceholder(booking.experience.titleAr)
              ? booking.experience.titleEn
              : booking.experience.titleAr,
            billedName: booking.guest.name,
            // A late capture on a dead booking: the row records what the
            // card paid, so the refund below is bounded by real money.
            ...(lateCapture ? { totalAmount: capturedSar } : {}),
            // Settlement never advances the lifecycle status. Pay-after-
            // approval: `createCheckout` refuses anything but `confirmed`
            // bookings, so payment can't confirm a request the host never
            // approved.
          })
          .where(
            and(
              eq(bookings.id, booking.id),
              ne(bookings.paymentStatus, 'paid'),
              // The amount guard above compared the gateway capture to the
              // total AS READ at the top of this call — but applyPromo /
              // applyWalletCredit / their removals can legitimately change
              // `totalAmount`/`walletAppliedSar` while the slow gateway
              // fetch is in flight (guest with two tabs). Re-asserting both
              // here makes guard-and-commit atomic: if the total the guest
              // actually owes is no longer the total the card captured, the
              // write loses and the anomaly path below takes over. Without
              // this, a 100 SAR capture could settle a booking meanwhile
              // reduced to 50 by applied credit — the guest pays 150 and
              // the redeemed credit is never released.
              eq(bookings.totalAmount, booking.totalAmount),
              eq(bookings.walletAppliedSar, booking.walletAppliedSar),
              // The captured-amount write is licensed only by the booking
              // being dead — re-asserted here, in the same statement.
              lateCapture ? inArray(bookings.status, [...DEAD_STATUSES]) : undefined,
            ),
          )
          // The status comes back from the SAME write (issue #25): a cancel
          // can commit while the gateway call is in flight, and the
          // dead-booking branch below must see it.
          .returning({ id: bookings.id, status: bookings.status });
        // The ledger row commits with the flip, never without it
        // (2026-09 engineering audit DATA-03) — behind a SAVEPOINT, so the
        // flip is authoritative: a deterministic ledger fault (enum, uuid
        // cast, FK) must not hold a captured card in `processing` until
        // the cron cancels the hold (second-pass verification F2). The
        // gap is paged below instead of silently accepted.
        if (rows.length > 0) {
          try {
            await tx.transaction(async (inner) => {
              await recordPaymentEvent(
                {
                  bookingId: booking.id,
                  type: 'settle_succeeded',
                  amountSar: capturedSar,
                  gatewayId: status.id,
                  // `RECOVERED:` marks a capture settled from the
                  // transaction report after its checkout session had
                  // expired — the count of these is how many paid guests
                  // the old "abandoned" reading would have cancelled.
                  resultCode: recoveredFrom
                    ? `RECOVERED:${status.result.code}`
                    : status.result.code,
                },
                inner,
              );
            });
          } catch (error) {
            ledgerFailed = true;
            reportError(error, { surface: 'payment-settle:ledger', reference });
          }
        }
        return rows;
      });
      if (ledgerFailed && won.length > 0) {
        await notifyAdmin(
          'payment_ledger_anomaly',
          {
            reference,
            bookingId: booking.id,
            amountSar: capturedSar,
            gatewayId: status.id,
            problem: 'booking flipped to paid but the settle_succeeded ledger row was not written',
            action:
              'insert the ledger row by hand from the HyperPay capture — the payment itself is fine',
          },
          { fingerprint: `settle-ledger:${booking.id}`, quietWindowMs: 6 * 3_600_000 },
        );
      }

      // Concurrent-settle guard: the return route, the webhook, and the
      // cron reconcile can race on the same reference, and the early
      // `already_settled` check above is read-then-act. The conditional
      // UPDATE is the arbiter — only the caller whose write actually
      // flipped the row runs the side effects below (ledger, dead-booking
      // auto-refund, host email); the loser exits as a replay. Without
      // this, a webhook/return-route race could double-fire the refund,
      // stamping `refund_due_sar` on an already-refunded booking.
      if (won.length === 0) {
        // Lost to a concurrent settle (row now paid) → plain replay.
        // Lost because the amounts drifted mid-settle → the capture no
        // longer matches what the guest owes: surface it and return
        // 'error' so the webhook/cron retries against the fresh total
        // (whose amount guard then flags the mismatch for a human).
        const now = await db.query.bookings.findFirst({
          where: eq(bookings.id, booking.id),
          columns: { paymentStatus: true },
        });
        if (now?.paymentStatus === 'paid') return 'already_settled';
        reportError(new Error('booking amounts changed during settle'), {
          surface: 'payment-settle',
          reference,
          capturedSar,
        });
        await recordSettleAnomaly(
          booking.id,
          'amounts changed while settling (promo/credit race)',
          {
            problem: 'amounts changed while settling (promo/credit race)',
            reference,
            capturedSar,
          },
        );
        return 'anomaly';
      }

      // Cancel-during-3DS race: the charge landed on a booking that no
      // longer exists for the guest. Refund it right back (gateway-first,
      // manual fallback) and tell the team. Decided on the status the
      // paid flip RETURNED, not the one read before the gateway call
      // (2026-10-10, issue #25): cancel-core cancels a `processing`
      // booking as "nothing to refund", so a cancel committing in that
      // window left the card charged on a cancelled booking while the
      // host got a "payment received" email.
      const flippedStatus = won[0].status;
      if ((DEAD_STATUSES as readonly string[]).includes(flippedStatus)) {
        // Full paid base: the card capture plus any redeemed credit —
        // executeRefund's auto rails return each leg down its own rail.
        const paidBaseSar = capturedSar + booking.walletAppliedSar;
        const refund = await executeRefund(booking.id, status.id, paidBaseSar);
        await notifyAdmin('settle_anomaly', {
          problem: `payment captured on a ${flippedStatus} booking`,
          reference,
          amountSar: paidBaseSar,
          autoRefund: refund,
        });
        return 'success';
      }

      // Tell the host the money landed — only on the actual transition
      // (the already-paid early return above keeps replays silent).
      try {
        await sendHostPaymentReceivedEmail(reference);
      } catch (error) {
        reportError(error, { surface: 'payment-settle:hostEmail', reference });
      }
      // Server-side conversion, on the SAME single write that makes the
      // booking paid — the client pixel only covers guests who reach the
      // confirmation page, so webhook- and cron-settled payments were
      // previously invisible to every ad platform. Shares the client's
      // `purchase:${reference}` event_id, so TikTok dedupes the overlap.
      // Internally env-gated and non-throwing; the concurrent-settle
      // arbiter above guarantees exactly one caller reaches this line.
      //
      // Only with a stored click id (2026-09 engineering audit GAPB-01): a
      // click id is persisted only when the guest accepted marketing
      // cookies, so its presence IS the consent snapshot — the booking row
      // carries no other record of the cookie choice. The trade-off is
      // deliberate (second-pass verification F6): a consented guest who
      // arrived WITHOUT a TikTok click and never reaches the confirmation
      // page (webhook- or cron-settled after a dead browser) is reported
      // by neither the pixel nor this call. Reporting them would need the
      // ad-consent choice stored on the booking; until then privacy wins
      // over attribution, and a guest who chose "essential only" is never
      // reported, as the privacy policy promises.
      if (booking.ttclid) {
        await reportTikTokPurchase({
          reference,
          valueSar: booking.totalAmount + booking.walletAppliedSar,
          contentId: booking.experience.slug,
          ttclid: booking.ttclid,
        });
      }
      // Referral reward, on the same single paid transition. Internally
      // guarded (reward enabled, first paid booking, not self-referred),
      // idempotent via the wallet ledger, and non-throwing.
      await grantReferralRewards(reference);
      return 'success';
    }

    if (outcome === 'rejected' && isNoPaymentSession(status.result.code)) {
      // ABANDONED, not declined: the gateway has no payment session for
      // this checkout AND — checked above, on every entity — its
      // transaction report holds no live or in-flight debit for the
      // booking's reference. The session code alone never gets here: a
      // captured checkout answers it too once ~30 minutes have passed.
      // So the shopper never submitted the widget, or every attempt was
      // refused and the return never landed. The payment step now prepares
      // a checkout on page load for eligible guests, so this is the
      // ordinary end of "opened the pay page and left", not a card
      // failure. Hand the booking back to `unpaid` (checkoutId kept, so
      // a late capture stays resolvable) with NO `settle_failed` event
      // — that feeds the payment-success KPI — and NO "your payment
      // didn't go through" email: nothing was charged because nothing
      // was tried. The release pass then lapses the hold on schedule
      // with the honest "hold expired" notice. Same arbiters as the
      // decline flip: only a still-`processing` row on THIS checkout.
      // `checkoutSupersededAt` is stamped so the leftover id shares the
      // shape every other retired checkout has (promo/wallet
      // supersession): kept on the row for a late capture, skipped by
      // the reconcile pass. The ledger row keeps the RAW code as its
      // provenance — 200.300.404 is also what the gateway answers when
      // a wallet payment is refused before any transaction exists, so
      // a rise in these rows on the Apple Pay channel must stay
      // diagnosable rather than reading as guests wandering off.
      const abandonedCheckoutId = booking.checkoutId;
      await db.transaction(async (tx) => {
        const abandoned = await tx
          .update(bookings)
          .set({ paymentStatus: 'unpaid', checkoutSupersededAt: new Date() })
          .where(
            and(
              eq(bookings.id, booking.id),
              eq(bookings.paymentStatus, 'processing'),
              eq(bookings.checkoutId, abandonedCheckoutId),
            ),
          )
          .returning({ id: bookings.id });
        if (abandoned.length > 0) {
          await recordPaymentEvent(
            {
              bookingId: booking.id,
              type: 'checkout_superseded',
              amountSar: booking.totalAmount,
              gatewayId: abandonedCheckoutId,
              resultCode: `ABANDONED:${status.result.code}`,
            },
            tx,
          );
        }
      });
      return outcome;
    }

    if (outcome === 'rejected') {
      // Same race guard as the paid transition — a replayed rejection
      // must not append a duplicate settle_failed ledger event. The
      // WHERE also mirrors the success path's arbiters (2026-08-01
      // ninth audit): a slow decline poll can lose to a concurrent
      // settle of a FRESH checkout — createCheckout supersedes on
      // channel switch or reuse expiry, the guest pays checkout B, and
      // this caller's verdict from checkout A lands last. Without
      // `ne('paid')` + the checkoutId re-assert, that stale rejection
      // flipped a PAID booking to `failed`; cron Pass 1 then cancelled
      // it at deadline and the real capture ended orphaned on a
      // cancelled booking with no alert.
      const rejectedCheckoutId = booking.checkoutId;
      const flipped = await db.transaction(async (tx) => {
        const rows = await tx
          .update(bookings)
          .set({ paymentStatus: 'failed' })
          .where(
            and(
              eq(bookings.id, booking.id),
              ne(bookings.paymentStatus, 'failed'),
              ne(bookings.paymentStatus, 'paid'),
              eq(bookings.checkoutId, rejectedCheckoutId),
            ),
          )
          .returning({ id: bookings.id });
        if (rows.length > 0) {
          await recordPaymentEvent(
            {
              bookingId: booking.id,
              type: 'settle_failed',
              amountSar: booking.totalAmount,
              gatewayId: status.id,
              resultCode: status.result.code,
            },
            tx,
          );
        }
        return rows;
      });
      if (flipped.length > 0) {
        // Tell the guest the payment didn't go through while the spot is
        // still held — deduped per booking, so repeated declines don't
        // repeat the mail. Best-effort, never fails settlement.
        try {
          await sendBookingPaymentFailedEmail(reference);
        } catch (error) {
          reportError(error, { surface: 'payment-settle:failedEmail', reference });
        }
      }
    }
    // `pending` leaves the booking in `processing` for a later retry/webhook.
    return outcome;
  } catch (error) {
    reportError(error, { surface: 'payment-settle', reference });
    return 'error';
  }
}
