import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Locale } from '@/lib/i18n';
import { hostLanguagesLabel } from './languages';

describe('hostLanguagesLabel', () => {
  it('lists the languages in the page locale', () => {
    expect(hostLanguagesLabel(['ar', 'en'], 'en')).toBe('Arabic and English');
    expect(hostLanguagesLabel([], 'en')).toBeNull();
  });

  // A locale segment with a dot (`/x.y/experiences/<slug>`) skips the
  // proxy, so the page renders with a malformed locale param while the
  // layout 404s. The label must not throw a RangeError into the logs.
  it('does not throw on a malformed locale param', () => {
    const malformed: string = 'x.y';
    expect(() => hostLanguagesLabel(['ar', 'en'], malformed as Locale)).not.toThrow();
  });
});

describe('experience detail schedule note', () => {
  it('never passes the raw locale param to Intl.ListFormat', () => {
    const page = readFileSync(
      join(process.cwd(), 'app/[locale]/(site)/experiences/[slug]/page.tsx'),
      'utf8',
    );
    expect(page).not.toMatch(/new Intl\.ListFormat\(\s*loc\s*,/);
  });
});
