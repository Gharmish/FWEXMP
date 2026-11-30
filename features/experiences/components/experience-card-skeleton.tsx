import { Skeleton } from '@/components/ui/skeleton';

/**
 * Loading stand-in shaped like the real ExperienceCard: one 3:4 portrait
 * block with the title, place line and host/price footer anchored to its
 * bottom edge. Loading surfaces must mirror the final layout so the reveal
 * causes no shift — hand-rolled skeletons had drifted to other ratios and
 * gaps.
 */
export function ExperienceCardSkeleton() {
  return (
    <div className="rounded-card border-sarat-black/12 bg-mist relative aspect-[3/4] w-full overflow-hidden border">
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
