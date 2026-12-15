import { describe, expect, it } from 'vitest';
import type { BookableOption, ClosedDateOption } from '@/features/bookings/types';
import { closedDatesAfterRejection } from './rejected-date';

const D = '2026-12-20';

function option(value: string, remaining: number): BookableOption {
  return { value, label: value, remaining, spotsLabel: `${remaining} spots left` };
}

const otherClosed: ClosedDateOption[] = [{ value: '2026-12-18', reason: 'closed' }];

describe('closedDatesAfterRejection', () => {
  it('returns the server list untouched when nothing was rejected', () => {
    expect(closedDatesAfterRejection(otherClosed, [option(D, 4)], null)).toBe(otherClosed);
  });

  it('marks the rejected day full while the page still shows the stale seat count', () => {
    // Refresh in flight: the props still say 4 seats, the party of 4 was refused.
    const result = closedDatesAfterRejection(otherClosed, [option(D, 4)], {
      date: D,
      code: 'date_full',
      partySize: 4,
    });
    expect(result).toEqual([...otherClosed, { value: D, reason: 'full' }]);
  });

  it('reopens the day once the refreshed data shows seats left for a smaller party (#533)', () => {
    // Refresh landed: 2 seats left, the party of 4 was refused. The day is
    // bookable for 2 and must not stay struck through as "fully booked".
    const result = closedDatesAfterRejection(otherClosed, [option(D, 2)], {
      date: D,
      code: 'date_full',
      partySize: 4,
    });
    expect(result).toBe(otherClosed);
    expect(result.some((d) => d.value === D)).toBe(false);
  });

  it("uses the server's own entry once the refreshed data lists the day as closed", () => {
    const fresh: ClosedDateOption[] = [...otherClosed, { value: D, reason: 'full' }];
    const result = closedDatesAfterRejection(fresh, [], {
      date: D,
      code: 'date_full',
      partySize: 4,
    });
    expect(result).toBe(fresh);
  });

  it('keeps the mark when the refused party size was not echoed', () => {
    const result = closedDatesAfterRejection(otherClosed, [option(D, 2)], {
      date: D,
      code: 'date_full',
      partySize: undefined,
    });
    expect(result).toEqual([...otherClosed, { value: D, reason: 'full' }]);
  });

  it('keeps a cutoff rejection closed while the day is still listed', () => {
    const result = closedDatesAfterRejection(otherClosed, [option(D, 2)], {
      date: D,
      code: 'date_cutoff',
      partySize: 4,
    });
    expect(result).toEqual([...otherClosed, { value: D, reason: 'cutoff' }]);
  });
});
