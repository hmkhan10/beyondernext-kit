'use client';

import { useMemo, useState } from 'react';
import { analyticsMetrics, dataAsOf, formatNumber, multiSeries } from '@/lib/mock-data';
import { ChartCard } from './ChartCard';
import { DateRangePicker, rangeToDays, type RangeValue } from './DateRangePicker';
import { ExportButton } from './ExportButton';
import { StatCard } from './StatCard';
import { SessionsLine } from './charts';

/**
 * Everything on the analytics page that depends on the selected range.
 *
 * Kept out of the page component because the page is a server component and
 * the range is client state. The stats themselves don't actually recompute —
 * they're fixed demo numbers — so only the chart slice and the labels move.
 * Recomputing them would mean lying about precision the sample data doesn't
 * have.
 */
export function AnalyticsPanel() {
  const [range, setRange] = useState<RangeValue>({ preset: '30d', from: null, to: null });
  const days = rangeToDays(range);

  const slice = useMemo(() => multiSeries.slice(-days), [days]);

  const csv = useMemo(
    () =>
      [
        'date,sessions,users,conversions',
        ...slice.map((point) => `${point.iso},${point.sessions},${point.users},${point.conversions}`),
      ].join('\n'),
    [slice]
  );

  const sessions = slice.reduce((sum, point) => sum + point.sessions, 0);
  const conversions = slice.reduce((sum, point) => sum + point.conversions, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <DateRangePicker value={range} onChange={setRange} />
        <ExportButton csv={csv} filename={`fastfly-analytics-${days}d.csv`} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {analyticsMetrics.map((metric, index) => (
          <StatCard
            key={metric.key}
            label={metric.label}
            value={metric.value}
            hint={`Last ${days} days`}
            trend={metric.trend}
            className={index === 0 ? 'glow-ring' : undefined}
          />
        ))}
      </div>

      <ChartCard
        title="Sessions, users and conversions"
        description={`${formatNumber(sessions)} sessions · ${formatNumber(conversions)} conversions over ${days} days`}
        action={
          <span className="hidden text-xs text-muted-foreground sm:block">
            Sample data as of {dataAsOf}
          </span>
        }
      >
        <SessionsLine data={slice} />
      </ChartCard>
    </div>
  );
}
