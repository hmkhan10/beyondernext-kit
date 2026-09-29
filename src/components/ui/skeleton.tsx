import { cn } from '@/lib/utils';

/**
 * Shimmer placeholder. `.skeleton-shimmer` in globals.css owns the sweep, so
 * the component itself stays a server-renderable div.
 *
 * Use this for anything that has a real pending state — a filtered table, a
 * fetched panel. A skeleton on top of instantly-available data just adds a
 * spinner-shaped lie.
 */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('skeleton-shimmer rounded-md', className)} {...props} />;
}

export { Skeleton };
