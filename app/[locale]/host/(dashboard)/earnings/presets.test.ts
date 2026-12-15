import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { earningsPresetHref, earningsPresets, isEarningsPresetActive } from './presets';

const byKey = (today: string, key: string) => {
  const preset = earningsPresets(today).find((p) => p.key === key);
  if (!preset) throw new Error(`no preset ${key}`);
  return preset;
};

describe('host earnings range presets', () => {
  it('bounds "This month" on both ends, so the Upcoming ledger stops at month end', () => {
    expect(byKey('2026-12-04', 'month')).toMatchObject({ from: '2026-12-01', to: '2026-12-31' });
    expect(byKey('2028-02-10', 'month')).toMatchObject({ from: '2028-02-01', to: '2028-02-29' });
  });

  it('ends the rolling windows today', () => {
    expect(byKey('2026-12-04', 'd30')).toMatchObject({ from: '2026-11-05', to: '2026-12-04' });
    expect(byKey('2026-12-04', 'd90')).toMatchObject({ from: '2026-09-06', to: '2026-12-04' });
  });

  it('carries both bounds in the link', () => {
    expect(earningsPresetHref(byKey('2026-12-04', 'month'))).toBe(
      '/host/earnings?from=2026-12-01&to=2026-12-31',
    );
    expect(earningsPresetHref(byKey('2026-12-04', 'all'))).toBe('/host/earnings');
  });

  it('is active only for its exact range', () => {
    const month = byKey('2026-12-04', 'month');
    expect(isEarningsPresetActive(month, '2026-12-01', '2026-12-31')).toBe(true);
    // A from-only URL lists everything after the 1st; it is not "This month".
    expect(isEarningsPresetActive(month, '2026-12-01', undefined)).toBe(false);
    const all = byKey('2026-12-04', 'all');
    expect(isEarningsPresetActive(all, undefined, undefined)).toBe(true);
    expect(isEarningsPresetActive(all, '2026-12-01', undefined)).toBe(false);
  });
});

// Structural: the page is an async server component; it must link and
// highlight presets through the two-bound helpers above.
describe('host earnings page preset wiring', () => {
  const source = readFileSync(join(__dirname, 'page.tsx'), 'utf8');

  it('builds the preset links and active state from both bounds', () => {
    expect(source).toMatch(/href=\{earningsPresetHref\(preset\)\}/);
    expect(source).toMatch(/isEarningsPresetActive\(preset, from, to\)/);
    expect(source).not.toMatch(/\/host\/earnings\?from=\$\{/);
  });
});
