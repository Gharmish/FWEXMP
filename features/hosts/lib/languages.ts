import type { Locale } from '@/lib/i18n';

/**
 * Localized conjunction list of the languages a host speaks ("Arabic,
 * English, and French"), or null when none are recorded. Shared by the
 * host card and the listing-header byline so the two never drift.
 */
export function hostLanguagesLabel(languages: readonly string[], locale: Locale): string | null {
  if (languages.length === 0) return null;
  // Mapped, never the raw route param: a request whose locale segment
  // holds a dot (`/x.y/experiences/<slug>`) skips the proxy, and the page
  // renders in parallel with the layout's notFound(). `Intl` throws a
  // RangeError on a malformed tag, logged as a production runtime error.
  const lang = locale === 'ar' ? 'ar' : 'en';
  const languageNames = new Intl.DisplayNames(lang, { type: 'language' });
  return new Intl.ListFormat(lang, { style: 'long', type: 'conjunction' }).format(
    languages.map((code) => languageNames.of(code) ?? code),
  );
}
