import type { BookableOption, ClosedDateOption } from '@/features/bookings/types';

interface DateRejection {
  /** The `YYYY-MM-DD` the server refused (echoed in `values.preferredDate`). */
  date: string;
  code: 'date_full' | 'date_cutoff';
  /** The party size that was refused (echoed in `values.partySize`), if any. */
  partySize: number | undefined;
}

/**
 * Closed days for the calendar after a `date_full` / `date_cutoff` refusal.
 *
 * The rejected day is marked closed locally only while the page's
 * availability still looks stale, i.e. while `router.refresh()` is in
 * flight. Once the refreshed props explain the refusal themselves, the
 * local mark must go (issue #533):
 *  - the day now sits in `closedDates` (sold out, past the cutoff): the
 *    server's own entry is used;
 *  - the day is still bookable but with fewer seats than the refused
 *    party: the date is open for a smaller group, and the party control
 *    clamps to the remaining seats. Keeping the mark would strike a day
 *    with seats left as "fully booked" until a full reload.
 */
export function closedDatesAfterRejection(
  closedDates: readonly ClosedDateOption[],
  availableDates: readonly BookableOption[],
  rejection: DateRejection | null,
): readonly ClosedDateOption[] {
  if (!rejection) return closedDates;
  const { date, code, partySize } = rejection;
  if (closedDates.some((d) => d.value === date)) return closedDates;
  if (code === 'date_full' && partySize !== undefined && partySize > 0) {
    const fresh = availableDates.find((d) => d.value === date);
    if (fresh && fresh.remaining > 0 && fresh.remaining < partySize) return closedDates;
  }
  const reason = code === 'date_full' ? ('full' as const) : ('cutoff' as const);
  return [...closedDates, { value: date, reason }];
}
