import { describe, expect, it } from 'vitest';
import { CATEGORIES } from '@/features/experiences/lib/sample-data';
import {
  CATEGORY_URL_SLUGS,
  categoryFromUrlSlug,
  categoryUrlSlug,
  enabledCategoryFromUrlSlug,
  enabledCategoryUrlSlugs,
} from './category-landing';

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

describe('enabled categories only', () => {
  const all = CATEGORIES.map((c) => c.key);
  const withoutWomenOnly = all.filter((key) => key !== 'women_only');

  it('resolves a switched-on category and refuses a switched-off one', () => {
    expect(enabledCategoryFromUrlSlug('women-only', all)).toBe('women_only');
    expect(enabledCategoryFromUrlSlug('women-only', withoutWomenOnly)).toBeNull();
    expect(enabledCategoryFromUrlSlug('soudah-cliff-via-ferrata', all)).toBeNull();
  });

  it('lists exactly the switched-on categories for the sitemap, in catalogue order', () => {
    expect(enabledCategoryUrlSlugs(all)).toEqual(CATEGORY_URL_SLUGS);
    expect(enabledCategoryUrlSlugs(withoutWomenOnly)).toEqual(
      CATEGORY_URL_SLUGS.filter((slug) => slug !== 'women-only'),
    );
    expect(enabledCategoryUrlSlugs([])).toEqual([]);
  });
});
