import { cn } from '@/lib/utils';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

/**
 * Metrics band: an eyebrow, a row of figures, and a one-line read per
 * figure. The cells sit on a hairline grid (gap over a border-coloured
 * backdrop) instead of individual card borders, which is how OpenDesign's
 * dense dark surfaces keep structure without adding chrome.
 */

export type StatsGridItem = {
  label: string;
  value: string;
  /** Context under the value: "vs. previous 30 days", "right now". */
  hint?: string;
  /** Percentage change. Omit when the number has no meaningful previous. */
  delta?: number;
  /** Set when a falling number is the good outcome (bounce rate, latency). */
  goodWhenDown?: boolean;
};

type StatsGridProps = {
  items: readonly StatsGridItem[];
  /** Heading above the grid. */
  title?: string;
  description?: string;
  className?: string;
};

function Delta({ value, goodWhenDown }: { value: number; goodWhenDown?: boolean }) {
  const good = goodWhenDown ? value < 0 : value > 0;
  const Icon = value < 0 ? ArrowDownRight : ArrowUpRight;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 text-sm font-medium tabular-nums',
        good ? 'text-success' : 'text-destructive'
      )}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {Math.abs(value)}%
    </span>
  );
}

export function StatsGrid({ items, title, description, className }: StatsGridProps) {
  return (
    <section className={cn('space-y-5', className)}>
      {title || description ? (
        <div className="space-y-1">
          {title ? <h2 className="text-xl font-medium text-foreground">{title}</h2> : null}
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
      ) : null}

      <div className="overflow-hidden rounded-lg border border-border bg-border">
        <div className="grid gap-px sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => (
            <div key={item.label} className="bg-card p-5">
              <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted-foreground">
                {item.label}
              </p>

              <p className="mt-2 text-3xl font-medium tabular-nums text-foreground">
                {item.value}
              </p>

              <div className="mt-2 flex items-center gap-2 text-xs">
                {typeof item.delta === 'number' ? (
                  <Delta value={item.delta} goodWhenDown={item.goodWhenDown} />
                ) : null}
                {item.hint ? <span className="text-muted-foreground">{item.hint}</span> : null}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
