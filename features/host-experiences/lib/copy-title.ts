/**
 * Suffix a duplicated listing's title so the copy is tellable apart from
 * its source, without exceeding the title's length cap. The base is cut
 * first and the suffix appended after, so a near-cap title still ends in
 * the full suffix instead of losing it to the cap.
 *
 * Cuts by code point, so an emoji at the cut never leaves half a
 * surrogate pair behind.
 */
export function copyTitle(title: string, suffix: string, max: number): string {
  const room = max - Array.from(suffix).length;
  const chars = Array.from(title);
  const base = chars.length > room ? chars.slice(0, room).join('').trimEnd() : title;
  return `${base}${suffix}`;
}
