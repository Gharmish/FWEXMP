import { describe, expect, it } from 'vitest';
import { copyTitle } from './copy-title';

describe('copyTitle', () => {
  it('appends the suffix to a short title unchanged', () => {
    expect(copyTitle('Sunset hike', ' (copy)', 120)).toBe('Sunset hike (copy)');
  });

  it('keeps the whole English suffix on a title at the 120 cap', () => {
    const title = 'a'.repeat(118) + 'bc';
    const out = copyTitle(title, ' (copy)', 120);
    expect(out.endsWith(' (copy)')).toBe(true);
    expect(out.length).toBe(120);
  });

  it('keeps the whole English suffix on a title just under the cap', () => {
    const out = copyTitle('x'.repeat(115), ' (copy)', 120);
    expect(out).toBe('x'.repeat(113) + ' (copy)');
  });

  it('keeps the whole Arabic suffix on a title at the 160 cap', () => {
    const out = copyTitle('ج'.repeat(160), ' (نسخة)', 160);
    expect(out.endsWith(' (نسخة)')).toBe(true);
    expect(Array.from(out).length).toBe(160);
  });

  it('never splits an emoji at the cut', () => {
    const title = 'a'.repeat(112) + '🏔️' + 'b'.repeat(10);
    const out = copyTitle(title, ' (copy)', 120);
    expect(out.endsWith(' (copy)')).toBe(true);
    expect(out).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
  });

  it('does not leave a double space when the cut lands on a space', () => {
    const title = 'a'.repeat(112) + ' ' + 'b'.repeat(20);
    expect(copyTitle(title, ' (copy)', 120)).toBe('a'.repeat(112) + ' (copy)');
  });

  it('stays within the cap in UTF-16 units, as the listing schema counts', () => {
    // An astral emoji is one code point but two UTF-16 units.
    const cut = copyTitle('a'.repeat(112) + '🏔️' + 'b'.repeat(10), ' (copy)', 120);
    expect(cut.length).toBeLessThanOrEqual(120);
    const uncut = copyTitle('🏔'.repeat(60), ' (copy)', 120);
    expect(uncut.length).toBeLessThanOrEqual(120);
    expect(uncut.endsWith(' (copy)')).toBe(true);
    expect(uncut).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
  });
});
