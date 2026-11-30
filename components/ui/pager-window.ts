/** One marker in a carousel pager. */
export interface PagerMarker {
  /** Zero-based slide index this marker stands for. */
  index: number;
  /**
   * Draw this marker smaller: it is the window's outer marker and more
   * slides exist beyond that edge. Never set on the active marker.
   */
  small: boolean;
}

/**
 * Which markers a carousel pager shows for `count` slides with `active`
 * in view. Up to `size` slides get one marker each. Past that, the pager
 * is a sliding window of `size`: the active slide sits in the middle when
 * it can, and the window stops at either end of the gallery. An outer
 * marker is flagged `small` only while slides exist beyond it, which is
 * what tells a guest the row continues.
 */
export function pagerWindow(count: number, active: number, size = 5): PagerMarker[] {
  if (count < 1) return [];
  const current = Math.max(0, Math.min(count - 1, active));
  const shown = Math.min(count, size);
  const start = Math.max(0, Math.min(count - shown, current - Math.floor(shown / 2)));
  const end = start + shown - 1;

  return Array.from({ length: shown }, (_, offset) => {
    const index = start + offset;
    const beyond = (index === start && start > 0) || (index === end && end < count - 1);
    return { index, small: beyond && index !== current };
  });
}
