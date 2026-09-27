import { cn } from '@/lib/utils';
import { PANEL_CLASSES } from './Panel';

type ChartCardProps = {
  title: string;
  /** One line of context under the title. Optional — many charts don't need it. */
  description?: string;
  /** Right-aligned control. Pass an ExportButton or a time-range switcher. */
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
};

/**
 * Title + optional action + slot for the chart itself.
 *
 * Deliberately knows nothing about Recharts: it is a frame, so it works for
 * a table or a stat strip too. The chart brings its own height.
 */
export function ChartCard({ title, description, action, children, className }: ChartCardProps) {
  return (
    <section className={cn(PANEL_CLASSES, 'flex flex-col overflow-hidden', className)}>
      <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">{title}</h2>
          {description ? (
            <p className="mt-1 text-xs text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </header>

      <div className="flex-1 p-4">{children}</div>
    </section>
  );
}
