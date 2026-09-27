import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Testimonials grid for customer quotes. Cards use the same surface step and
 * border as the feature grid so a testimonial band does not introduce a
 * second visual language halfway down a page.
 */

export type Quote = {
  quote: string;
  name: string;
  /** Company, role, or both. */
  source?: string;
  /** Avatar or initials. Falls back to the first letter of `name`. */
  portrait?: ReactNode;
};

type TestimonialsProps = {
  quotes: readonly Quote[];
  className?: string;
};

export function Testimonials({ quotes, className }: TestimonialsProps) {
  return (
    <div className={cn('grid gap-4 sm:grid-cols-2 lg:grid-cols-3', className)}>
      {quotes.map((item) => (
        <figure
          key={item.quote}
          className="flex flex-col justify-between rounded-lg border border-border bg-surface p-6"
        >
          <blockquote className="text-sm leading-relaxed text-foreground">
            &ldquo;{item.quote}&rdquo;
          </blockquote>

          <figcaption className="mt-5 flex items-center gap-3">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-accent text-xs font-medium text-accent-foreground"
              aria-hidden
            >
              {item.portrait ?? item.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-foreground">
                {item.name}
              </span>
              {item.source ? (
                <span className="block truncate text-xs text-muted-foreground">{item.source}</span>
              ) : null}
            </span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
