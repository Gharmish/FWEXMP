/**
 * The commission as the public copy states it. One formatter for the
 * `/hosting` page and the support agent's hosting knowledge, so the two
 * can never quote different numbers.
 */

/** 1500 → "15", 1250 → "12.5". Latin digits in both locales (BRIEF §4). */
export function commissionPercent(bps: number): string {
  return String(bps / 100);
}

/** The ICU arguments of `hosting.payout.revenueShare`. */
export function hostingCommissionValues(commissionBps: number): { commission: string } {
  return { commission: commissionPercent(commissionBps) };
}
