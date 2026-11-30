import { formatRiyalAmount, formatSAR } from '@/lib/format';
import type { Locale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { RiyalSymbol } from '@/components/ui/riyal-symbol';

interface PriceProps {
  /** Amount in Saudi Riyal. */
  amount: number;
  locale: Locale;
  /** Wrapper classes — drive size/color/weight here; the symbol inherits both. */
  className?: string;
  /** Optional override for the symbol glyph (e.g. nudge size against a heavier number). */
  symbolClassName?: string;
}

/**
 * Render a Saudi Riyal price with the official Riyal symbol in both
 * languages (BRIEF §4): `<symbol> <number>` in English, `<number> <symbol>`
 * in Arabic. The glyph scales with the text and inherits its color. It is
 * decorative; the `aria-label` carries the currency as text (`SAR 480` /
 * `480 ر.س`), so assistive tech still hears it. English showed the
 * visible ISO code until 2026-11-30, when the owner asked for the symbol
 * everywhere.
 */
export function Price({ amount, locale, className, symbolClassName }: PriceProps) {
  const number = formatRiyalAmount(amount, locale);
  const symbol = <RiyalSymbol className={symbolClassName} />;

  return (
    <span
      dir="ltr"
      aria-label={formatSAR(amount, locale)}
      className={cn('inline-flex items-baseline gap-1', className)}
    >
      <span aria-hidden className="contents">
        {locale === 'ar' ? (
          <>
            {number}
            {symbol}
          </>
        ) : (
          <>
            {symbol}
            {number}
          </>
        )}
      </span>
    </span>
  );
}
