import { describe, expect, it } from 'vitest';
import { CATEGORIES } from '@/features/experiences/lib/sample-data';
import { CATEGORY_URL_SLUGS, categoryFromUrlSlug, categoryUrlSlug } from './category-landing';

describe('categoryFromUrlSlug', () => {
  it('resolves every canonical URL slug back to its category', () => {
    for (const c of CATEGORIES) {
      expect(categoryFromUrlSlug(categoryUrlSlug(c.key))).toBe(c.key);
    }
  });

  it('refuses the underscore DB spelling so a category has exactly one URL', () => {
    expect(categoryFromUrlSlug('women-only')).toBe('women_only');
    expect(categoryFromUrlSlug('women_only')).toBeNull();
  });

  it('resolves only slugs that the sitemap publishes', () => {
    const underscored = CATEGORIES.map((c) => c.key).filter((k) => k.includes('_'));
    for (const key of underscored) {
      expect(CATEGORY_URL_SLUGS).not.toContain(key);
      expect(categoryFromUrlSlug(key)).toBeNull();
    }
  });

  it('refuses unknown slugs', () => {
    expect(categoryFromUrlSlug('soudah-cliff-via-ferrata')).toBeNull();
  });
});
