import { ArrowDownRight, ArrowUpRight, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PANEL_CLASSES, PANEL_HOVER_CLASSES } from './Panel';
import type { StatTrend } from '@/lib/mock-data';

type StatCardProps = {
  label: string;
  value: string;
  /** Small line under the value — "vs. previous 30 days", "right now", … */
  hint?: string;
  trend?: StatTrend;
  icon?: LucideIcon;
  className?: string;
};

/**
 * Trend colour rule: green when the number moved the way you want it to.
 * That is `direction === 'up'` for everything except metrics like bounce
 * rate, where the caller sets `goodWhenDown`.
 */
function trendIsGood(trend: StatTrend): boolean {
  return trend.goodWhenDown ? trend.direction === 'down' : trend.direction === 'up';
}

export function StatCard({ label, value, hint, trend, icon: Icon, className }: StatCardProps) {
  const good = trend ? trendIsGood(trend) : null;

  return (
    <div className={cn(PANEL_CLASSES, PANEL_HOVER_CLASSES, 'p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        {Icon ? (
          <Icon className="h-4 w-4 text-violet-500 dark:text-violet-400" aria-hidden />
        ) : null}
      </div>

      <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
        {value}
      </p>

      <div className="mt-2 flex items-center gap-2 text-xs">
        {trend ? (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 font-medium',
              good ? 'text-emerald-600 dark:text-emerald-500' : 'text-red-600 dark:text-red-500'
            )}
          >
            {trend.direction === 'up' ? (
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <ArrowDownRight className="h-3.5 w-3.5" aria-hidden />
            )}
            {trend.value}%
          </span>
        ) : null}
        {hint ? <span className="text-muted-foreground">{hint}</span> : null}
      </div>
    </div>
  );
}
