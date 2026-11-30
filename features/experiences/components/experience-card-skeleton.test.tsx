import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ExperienceCardSkeleton } from './experience-card-skeleton';

describe('<ExperienceCardSkeleton>', () => {
  it('is a 3:4 portrait by default', () => {
    const html = renderToStaticMarkup(<ExperienceCardSkeleton />);
    expect(html).toContain('aspect-[3/4]');
    expect(html).not.toContain('lg:aspect-square');
  });

  it('turns square from lg up when wide, like the wide ExperienceCard', () => {
    expect(renderToStaticMarkup(<ExperienceCardSkeleton wide />)).toContain('lg:aspect-square');
    const card = readFileSync(join(__dirname, 'experience-card.tsx'), 'utf8');
    expect(card).toMatch(/wide && 'lg:aspect-square'/);
  });

  it('is wide on the home Originals fallback, whose real cards are wide', () => {
    const page = readFileSync(
      join(__dirname, '..', '..', '..', 'app', '[locale]', '(site)', 'page.tsx'),
      'utf8',
    );
    const fallback = page.slice(page.indexOf('function CatalogSectionsFallback'));
    expect(fallback.slice(0, fallback.indexOf('</section>'))).toMatch(
      /<ExperienceCardSkeleton key=\{i\} wide \/>/,
    );
  });
});
