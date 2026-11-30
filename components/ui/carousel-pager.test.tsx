import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { CarouselPager } from './carousel-pager';
import { pagerWindow } from './pager-window';

const shape = (count: number, active: number) =>
  pagerWindow(count, active)
    .map((m) => (m.index === active ? 'D' : m.small ? 's' : 'o'))
    .join('');
const indexes = (count: number, active: number) => pagerWindow(count, active).map((m) => m.index);

describe('pagerWindow', () => {
  it('shows nothing to page through for an empty gallery', () => {
    expect(pagerWindow(0, 0)).toEqual([]);
  });

  it('gives two to five photos one full-size marker each', () => {
    expect(shape(2, 0)).toBe('Do');
    expect(shape(2, 1)).toBe('oD');
    expect(shape(5, 0)).toBe('Doooo');
    expect(shape(5, 2)).toBe('ooDoo');
    expect(shape(5, 4)).toBe('ooooD');
  });

  it('slides a window of five over a 12-photo gallery', () => {
    // Photo 1: dash first, the far edge shrinks because photos follow.
    expect(indexes(12, 0)).toEqual([0, 1, 2, 3, 4]);
    expect(shape(12, 0)).toBe('Dooos');
    // Photo 7: dash in the middle, both edges shrink.
    expect(indexes(12, 6)).toEqual([4, 5, 6, 7, 8]);
    expect(shape(12, 6)).toBe('soDos');
    // Photo 12: dash last, only the near edge shrinks.
    expect(indexes(12, 11)).toEqual([7, 8, 9, 10, 11]);
    expect(shape(12, 11)).toBe('soooD');
  });

  it('clamps the window at either end instead of centring', () => {
    expect(indexes(12, 1)).toEqual([0, 1, 2, 3, 4]);
    expect(shape(12, 1)).toBe('oDoos');
    expect(indexes(12, 10)).toEqual([7, 8, 9, 10, 11]);
    expect(shape(12, 10)).toBe('sooDo');
  });

  it('shrinks only one edge on a six-photo gallery, where one photo is hidden', () => {
    expect(shape(6, 0)).toBe('Dooos');
    expect(shape(6, 2)).toBe('ooDos');
    expect(shape(6, 3)).toBe('soDoo');
    expect(shape(6, 5)).toBe('soooD');
  });

  it('tolerates an out-of-range active index', () => {
    expect(indexes(12, 99)).toEqual([7, 8, 9, 10, 11]);
    expect(indexes(12, -3)).toEqual([0, 1, 2, 3, 4]);
  });
});

describe('<CarouselPager>', () => {
  const render = (count: number, active: number) =>
    renderToStaticMarkup(
      <CarouselPager
        count={count}
        active={active}
        label={(i) => `Go to photo ${i + 1}`}
        onSelect={() => {}}
      />,
    );

  it('renders nothing for zero or one photo', () => {
    expect(render(0, 0)).toBe('');
    expect(render(1, 0)).toBe('');
  });

  it('labels the visible markers by photo number and marks the current one', () => {
    const html = render(12, 6);
    expect(html.match(/<button/g)).toHaveLength(5);
    expect(html).toContain('aria-label="Go to photo 5"');
    expect(html).toContain('aria-label="Go to photo 9"');
    expect(html).not.toContain('aria-label="Go to photo 4"');
    expect(html).toMatch(/aria-label="Go to photo 7" aria-current="true"/);
    // One dash, two shrunken edge dots, two full dots.
    expect(html.match(/w-2\.5/g)).toHaveLength(1);
    expect(html.match(/size-0\.75/g)).toHaveLength(2);
    expect(html.match(/size-1 /g)).toHaveLength(2);
  });
});
