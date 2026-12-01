import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

interface ExperienceCardSkeletonProps {
  /** Mirror `ExperienceCard`'s `wide` variant: square from `lg` up. */
  wide?: boolean;
}

/**
 * Loading stand-in shaped like the real ExperienceCard: one 3:4 portrait
 * block with the title, place line and host/price footer anchored to its
 * bottom edge. Loading surfaces must mirror the final layout so the reveal
 * causes no shift — hand-rolled skeletons had drifted to other ratios and
 * gaps.
 */
export function ExperienceCardSkeleton({ wide = false }: ExperienceCardSkeletonProps) {
  return (
    <div
      className={cn(
        'rounded-card border-sarat-black/12 bg-mist relative aspect-[3/4] w-full overflow-hidden border',
        wide && 'lg:aspect-square',
      )}
    >
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-3 p-5">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-4/5" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <div className="border-sarat-black/12 flex items-center justify-between gap-4 border-t pt-3">
          <Skeleton className="h-6 w-28" radius="button" />
          <Skeleton className="h-8 w-16" />
        </div>
      </div>
    </div>
  );
}
