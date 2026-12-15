/**
 * Range presets for /host/earnings. Every bounded preset carries BOTH ends:
 * the same `from`/`to` params also filter the Upcoming ledger, which looks
 * forward, so a `from`-only preset there listed every future booking under
 * a "This month" or "Last 30 days" label (2026-12-04).
 */
export interface EarningsPreset {
  key: 'all' | 'month' | 'd30' | 'd90';
  from?: string;
  to?: string;
}

function shiftDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Last calendar day of `today`'s month, as YYYY-MM-DD. */
function endOfMonth(today: string): string {
  const d = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return d.toISOString().slice(0, 10);
}

/** `today` is the Riyadh calendar date (YYYY-MM-DD). */
export function earningsPresets(today: string): readonly EarningsPreset[] {
  return [
    { key: 'all' },
    { key: 'month', from: `${today.slice(0, 7)}-01`, to: endOfMonth(today) },
    { key: 'd30', from: shiftDays(today, -29), to: today },
    { key: 'd90', from: shiftDays(today, -89), to: today },
  ];
}

export function earningsPresetHref(preset: EarningsPreset): string {
  const search = new URLSearchParams();
  if (preset.from) search.set('from', preset.from);
  if (preset.to) search.set('to', preset.to);
  const qs = search.toString();
  return qs ? `/host/earnings?${qs}` : '/host/earnings';
}

export function isEarningsPresetActive(
  preset: EarningsPreset,
  from: string | undefined,
  to: string | undefined,
): boolean {
  return preset.from === from && preset.to === to;
}
