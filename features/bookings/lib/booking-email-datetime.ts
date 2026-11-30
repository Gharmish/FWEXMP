import type { Locale } from '@/lib/i18n';
import { formatDate, formatTime } from '@/lib/format';

/**
 * Email dates/times ALWAYS render in KSA wall-clock time, explicitly
 * (2026-07 audit M7). Before this, `new Date('YYYY-MM-DDTHH:mm:00')`
 * parsed in the server zone and formatted in the server zone — correct
 * on UTC Vercel only because the two cancelled out, and one "helpful"
 * tz added to a formatter would have shifted every receipt 3h. Parsing
 * now pins +03:00 via `startInstant` and formatting pins Asia/Riyadh.
 * (This also fixed a real bug: deadline dates formatted in server UTC
 * showed the previous DAY for deadlines before 3am KSA.)
 */
export const KSA_TIME: Intl.DateTimeFormatOptions = { timeZone: 'Asia/Riyadh' };

export const KSA_DATE: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Asia/Riyadh',
};

/**
 * A deadline or start as one line: date, then time, in KSA wall-clock.
 * Arabic joins them with the Arabic comma (، ) like every web surface and
 * the WhatsApp `waDateTime`; a Latin ", " inside Arabic text reads wrong.
 */
export function emailDateTime(date: Date, locale: Locale): string {
  const day = formatDate(date, locale, 'gregory', KSA_DATE);
  const time = formatTime(date, locale, KSA_TIME);
  return locale === 'ar' ? `${day}، ${time}` : `${day}, ${time}`;
}
