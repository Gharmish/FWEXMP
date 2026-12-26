import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import ar from '@/messages/ar.json';
import { icuArgs } from '@/test/icu';
import { commissionPercent, hostingCommissionValues } from './commission';

describe('hosting commission copy', () => {
  it('formats basis points as a plain percentage', () => {
    expect(commissionPercent(1500)).toBe('15');
    expect(commissionPercent(1250)).toBe('12.5');
    expect(commissionPercent(0)).toBe('0');
  });

  it.each([
    ['en', en.hosting.payout.revenueShare],
    ['ar', ar.hosting.payout.revenueShare],
  ] as const)('%s: the revenue-share line states the rate and gets its argument', (_, line) => {
    const provided = new Set(Object.keys(hostingCommissionValues(1500)));
    const args = [...icuArgs(line)];
    expect(args).toContain('commission');
    expect(args.filter((arg) => !provided.has(arg))).toEqual([]);
  });
});
