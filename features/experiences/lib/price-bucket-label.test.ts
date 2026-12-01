import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { priceBucketAriaLabel } from './price-bucket-label';

describe('priceBucketAriaLabel', () => {
  it('puts the ISO code before the bucket in English', () => {
    expect(priceBucketAriaLabel('Under 200', 'en')).toBe('SAR Under 200');
  });

  it('puts the Arabic abbreviation after the bucket in Arabic', () => {
    expect(priceBucketAriaLabel('أقل من 200', 'ar')).toBe('أقل من 200 ر.س');
  });
});

describe('price bucket controls', () => {
  const read = (file: string) => readFileSync(join(__dirname, '..', 'components', file), 'utf8');

  it('names the currency on every filter-sheet price pill (the glyph is aria-hidden)', () => {
    const source = read('filter-sheet.tsx');
    const pills = source.slice(source.indexOf('PRICE_BUCKETS.map'));
    expect(pills.slice(0, pills.indexOf('</Pill>'))).toMatch(/aria-label=\{priceBucketAriaLabel\(/);
  });

  it('uses the same spoken form on the active-filter chip', () => {
    expect(read('active-filters.tsx')).toMatch(/ariaLabel: priceBucketAriaLabel\(/);
  });
});
