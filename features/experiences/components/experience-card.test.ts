import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Structural: ExperienceCard is an async server component, so pin the
// spoken rating to the value the card displays (2026-12-02, #492).
describe('ExperienceCard rating label', () => {
  const source = readFileSync(join(__dirname, 'experience-card.tsx'), 'utf8');

  it('speaks the one-decimal rating it shows, not the raw average', () => {
    expect(source).not.toMatch(/rating: experience\.ratingAverage/);
    expect(source).toMatch(/tr\('ratingLabelWithCount', \{\s*rating: ratingDisplay,/);
  });
});
