/**
 * Suffix a duplicated listing's title so the copy is tellable apart from
 * its source, without exceeding the title's length cap. The base is cut
 * first and the suffix appended after, so a near-cap title still ends in
 * the full suffix instead of losing it to the cap.
 *
 * Measures in UTF-16 code units, the same unit as the listing schema's
 * zod `.max()` — counting code points let an emoji-bearing copy exceed
 * the cap, and the host's first save then failed with `title_long`. The
 * cut walks whole code points, so an emoji at the cut never leaves half
 * a surrogate pair behind.
 */
export function copyTitle(title: string, suffix: string, max: number): string {
  const room = max - suffix.length;
  if (title.length <= room) return `${title}${suffix}`;
  let base = '';
  for (const char of title) {
    if (base.length + char.length > room) break;
    base += char;
  }
  return `${base.trimEnd()}${suffix}`;
}
