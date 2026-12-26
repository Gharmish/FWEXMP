import type { Category } from '@/features/experiences/types';
import { CATEGORIES } from '@/features/experiences/lib/sample-data';

/**
 * Category landing pages live at `/experiences/{category-slug}` — the same
 * URL level as experience detail pages, resolved by dispatch in
 * `app/[locale]/experiences/[slug]/page.tsx` (Next allows only one dynamic
 * segment name per level, and `/experiences/nature` is the URL that should
 * rank for "nature experiences in Abha", not a query-string filter that
 * canonicalizes itself away). Experience slugs are multi-word
 * (`soudah-cliff-via-ferrata`), so single-token category slugs can never
 * collide with a real listing; the seed/admin side never mints a slug
 * equal to a category key.
 *
 * `women_only` maps to `women-only` in URLs (underscores are DB taxonomy,
 * hyphens are URLs).
 */
export function categoryUrlSlug(category: Category): string {
  return category.replaceAll('_', '-');
}

// Only the canonical hyphenated form resolves: the DB key spelling
// (`women_only`) used to render the same landing under a second URL that
// declared itself canonical (the metadata builds alternates from the
// requested slug), a duplicate of `/women-only` for crawlers.
export function categoryFromUrlSlug(slug: string): Category | null {
  const match = CATEGORIES.find((c) => categoryUrlSlug(c.key) === slug);
  return match ? match.key : null;
}

export const CATEGORY_URL_SLUGS: readonly string[] = CATEGORIES.map((c) => categoryUrlSlug(c.key));

/**
 * The same resolution, limited to the categories the platform has
 * switched on (admin settings). A category that is switched off is
 * filtered out of the catalogue and the forms, but its landing page kept
 * rendering — an indexable page for something Gharmish no longer offers,
 * still listed in the sitemap (2026-12-25 scan). Off means the URL does
 * not resolve.
 */
export function enabledCategoryFromUrlSlug(
  slug: string,
  enabled: readonly Category[],
): Category | null {
  const category = categoryFromUrlSlug(slug);
  return category && enabled.includes(category) ? category : null;
}

/** URL slugs of the enabled categories, in catalogue order — what the sitemap lists. */
export function enabledCategoryUrlSlugs(enabled: readonly Category[]): readonly string[] {
  return CATEGORIES.filter((c) => enabled.includes(c.key)).map((c) => categoryUrlSlug(c.key));
}
