import 'server-only';

import { and, eq, isNotNull, notExists, notInArray, or, sql, type SQL } from 'drizzle-orm';
import { db } from '@/lib/db';
import { bookings, guests, notificationDeliveries } from '@/db/schema';
import { hasEmail, hasWhatsApp } from '@/lib/env';
import { reportError } from '@/lib/log';

/**
 * Second chance for a notice whose send died before it reached the
 * delivery ledger (2026-12-25 scan).
 *
 * The passes that flip a booking — auto-complete, request expiry, hold
 * release — tell the guest from the rows their own UPDATE returned, once.
 * A send that fails AFTER its ledger row exists is retried by the comms
 * sweep; one that fails BEFORE it (the booking read, the translation
 * load, the render) left no row, and with the booking already flipped no
 * later run ever saw it again: the review invite, the "your request
 * expired" and the "your hold lapsed" messages were simply lost.
 *
 * Every dispatch to a reachable guest writes a ledger row, whatever the
 * outcome (sent, failed, suppressed). So "recently flipped, reachable,
 * and no row of this type" is exactly the set that was lost, and the
 * senders are safe to call again — they re-check the booking's state and
 * dedupe on the reference.
 */

/** Notices re-driven per pass, per run. */
export const NOTICE_REDRIVE_LIMIT = 25;

export interface NoticeRedrive {
  /** The ledger `type` the sender writes for the guest. */
  type: string;
  /** Which bookings were flipped recently enough to still be worth telling. */
  recentlyFlipped: SQL | undefined;
  /** Channels the sender uses: no row is expected for a guest it cannot reach. */
  channels: readonly ('email' | 'whatsapp')[];
  /** Bookings this run just attempted — they are the next run's to re-drive. */
  attempted: readonly string[];
}

/** References of the bookings whose notice of this type never reached the ledger. */
export async function bookingsMissingNotice(redrive: NoticeRedrive): Promise<string[]> {
  const reachable = or(
    redrive.channels.includes('email') && hasEmail() ? isNotNull(guests.email) : undefined,
    redrive.channels.includes('whatsapp') && hasWhatsApp() ? isNotNull(guests.phone) : undefined,
  );
  // No configured channel the sender could use: nothing is ever ledgered,
  // so nothing can be told apart as lost.
  if (!reachable) return [];

  const rows = await db
    .select({ reference: bookings.idempotencyKey })
    .from(bookings)
    .innerJoin(guests, eq(bookings.guestId, guests.id))
    .where(
      and(
        redrive.recentlyFlipped,
        reachable,
        redrive.attempted.length > 0 ? notInArray(bookings.id, [...redrive.attempted]) : undefined,
        notExists(
          db
            .select({ one: sql`1` })
            .from(notificationDeliveries)
            .where(
              and(
                eq(notificationDeliveries.bookingId, bookings.id),
                eq(notificationDeliveries.type, redrive.type),
              ),
            ),
        ),
      ),
    )
    .limit(NOTICE_REDRIVE_LIMIT);
  return rows.map((row) => row.reference);
}

/**
 * Find and re-send. Never throws: this runs inside a pass whose own work
 * (the flip) is already committed, and must not turn it into a failure.
 * Returns how many notices were re-attempted.
 */
export async function redriveLostNotices(
  redrive: NoticeRedrive,
  send: (reference: string) => Promise<void>,
): Promise<number> {
  let references: string[];
  try {
    references = await bookingsMissingNotice(redrive);
  } catch (error) {
    reportError(error, { surface: 'cron-notice-redrive:find', type: redrive.type });
    return 0;
  }
  let attempted = 0;
  for (const reference of references) {
    try {
      await send(reference);
      attempted += 1;
    } catch (error) {
      reportError(error, { surface: 'cron-notice-redrive:send', type: redrive.type, reference });
    }
  }
  return attempted;
}
