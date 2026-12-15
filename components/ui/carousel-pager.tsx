import { cn } from '@/lib/utils';
import { pagerWindow } from './pager-window';

export interface CarouselPagerProps {
  /** Number of slides. Fewer than two renders nothing. */
  count: number;
  /** Zero-based index of the slide in view. */
  active: number;
  /** Accessible name for the marker of slide `index`. */
  label: (index: number) => string;
  onSelect: (index: number, event: React.MouseEvent) => void;
  className?: string;
}

/**
 * Carousel position marks drawn straight on a photo: a white 10 × 4 dash
 * for the slide in view, 4px soft-white circles for its neighbours, 4px
 * apart. Six or more slides show a sliding window of five (see
 * `pagerWindow`), with an outer circle drawn at 3px while more slides
 * exist beyond it.
 *
 * Each mark is a button whose hit area is the mark plus 2px either side
 * and 24px tall — taller than the mark, but narrower than 24px, because
 * the marks sit 4px apart. Swiping the photo remains the main gesture.
 * The row follows the document direction, so slide one starts on the
 * right in Arabic.
 */
export function CarouselPager({ count, active, label, onSelect, className }: CarouselPagerProps) {
  if (count < 2) return null;

  return (
    <div className={cn('flex items-center justify-center', className)}>
      {pagerWindow(count, active).map(({ index, small }) => (
        <button
          key={index}
          type="button"
          aria-label={label(index)}
          aria-current={index === active}
          onClick={(event) => onSelect(index, event)}
          className="pointer-events-auto flex h-6 items-center px-0.5"
        >
          <span
            aria-hidden
            className={cn(
              'rounded-full transition-[width,background-color] duration-200',
              index === active
                ? 'h-1 w-2.5 bg-white'
                : small
                  ? 'size-0.75 bg-white/60'
                  : 'size-1 bg-white/60',
            )}
          />
        </button>
      ))}
    </div>
  );
}
