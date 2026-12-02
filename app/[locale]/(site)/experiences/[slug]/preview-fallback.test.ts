import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Structural: the detail page is an async server component. A `?preview=1`
// URL that the owner-gated read refuses (a guest following a shared link)
// must fall back to the public live-only read, not 404 (2026-12-03).
describe('experience detail ?preview=1 fallback', () => {
  const source = readFileSync(join(__dirname, 'page.tsx'), 'utf8');

  it('falls back to the public read when the owner preview is refused', () => {
    expect(source).toMatch(
      /const exp = ownerPreview \?\? \(await getExperienceBySlug\(slug\)\);\s*if \(!exp\) notFound\(\);/,
    );
  });

  it('only enters preview mode when the owner read returned the row', () => {
    expect(source).toMatch(/const previewMode = ownerPreview !== undefined;/);
    expect(source).not.toMatch(/previewMode\s*\?\s*await getExperienceBySlugForOwnerPreview/);
  });
});
