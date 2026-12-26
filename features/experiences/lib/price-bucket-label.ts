/**
 * Accessible name for a price-bucket control. The Riyal glyph drawn next
 * to the bucket text is `aria-hidden`, so the currency must be spoken from
 * the label: `SAR Under 200` / `أقل من 200 ر.س` (the same spoken form
 * `Price` uses via `formatSAR`).
 */
export function priceBucketAriaLabel(bucketText: string, locale: string): string {
  return locale === 'ar' ? `${bucketText} ر.س` : `SAR ${bucketText}`;
}
