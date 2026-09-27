'use client';

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { formatNumber, trafficSources, type SeriesPoint, type MultiSeriesPoint } from '@/lib/mock-data';

/**
 * Recharts wrappers.
 *
 * Colours never appear as literals in this file. SVG presentation attributes
 * cannot resolve a CSS variable in Chromium, so every series paints with
 * `currentColor` and takes its value from a `text-chart-N` class on its own
 * Recharts layer. Grid and hover-cursor chrome is handled by the
 * `.od-chart` rules in globals.css, which win over Recharts' own defaults
 * because a CSS rule always beats a presentation attribute.
 */

const TONE = {
  visitors: { text: 'text-chart-1', bg: 'bg-chart-1' },
  returning: { text: 'text-chart-2', bg: 'bg-chart-2' },
  sessions: { text: 'text-chart-1', bg: 'bg-chart-1' },
  users: { text: 'text-chart-2', bg: 'bg-chart-2' },
  conversions: { text: 'text-chart-3', bg: 'bg-chart-3' },
  views: { text: 'text-chart-1', bg: 'bg-chart-1' },
  Direct: { text: 'text-chart-1', bg: 'bg-chart-1' },
  Organic: { text: 'text-chart-2', bg: 'bg-chart-2' },
  Social: { text: 'text-chart-3', bg: 'bg-chart-3' },
  Referral: { text: 'text-chart-4', bg: 'bg-chart-4' },
} as const;

const PIE_TONES = [
  TONE.Direct,
  TONE.Organic,
  TONE.Social,
  TONE.Referral,
  TONE.visitors,
];

/** Recharts hands us a dataKey for series and a name for pie slices. */
function toneOf(...keys: Array<string | undefined>) {
  for (const key of keys) {
    if (key && key in TONE) return TONE[key as keyof typeof TONE];
  }
  return TONE.visitors;
}

const AXIS_TICK = { className: 'fill-muted-foreground', fontSize: 11 };

function ChartTooltip({
  active,
  payload,
  label,
  formatter,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number | string; dataKey?: string }>;
  label?: string;
  formatter?: (value: number) => string;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-xl backdrop-blur">
      {label ? <p className="mb-1 font-medium text-foreground">{label}</p> : null}
      {payload.map((entry) => (
        <p key={entry.dataKey ?? entry.name} className="flex items-center gap-2 text-muted-foreground">
          <span
            className={`h-2 w-2 rounded-full ${toneOf(entry.dataKey, entry.name).bg}`}
            aria-hidden
          />
          {entry.name}
          <span className="ml-auto font-medium text-foreground">
            {formatter ? formatter(Number(entry.value)) : formatNumber(Number(entry.value))}
          </span>
        </p>
      ))}
    </div>
  );
}

function ChartLegend({ payload }: { payload?: Array<{ value?: string }> }) {
  if (!payload?.length) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
      {payload.map((entry) => (
        <span key={entry.value} className="inline-flex items-center gap-1.5">
          <span
            className={`h-2 w-2 rounded-full ${toneOf(entry.value).bg}`}
            aria-hidden
          />
          {entry.value}
        </span>
      ))}
    </div>
  );
}

/** Visitors vs. returning visitors over 30 days. */
export function VisitorsArea({ data }: { data: SeriesPoint[] }) {
  return (
    <div className="od-chart h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
          <defs>
            <linearGradient id="visitorsFill" className={TONE.visitors.text} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity={0.4} />
              <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="returningFill" className={TONE.returning.text} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity={0.32} />
              <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={28}
          />
          <YAxis
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={48}
            tickFormatter={(value: number) => formatNumber(value)}
          />
          <Tooltip content={<ChartTooltip />} />
          <Area
            type="monotone"
            dataKey="visitors"
            name="Visitors"
            className={TONE.visitors.text}
            stroke="currentColor"
            strokeWidth={2}
            fill="url(#visitorsFill)"
            activeDot={{ r: 4 }}
          />
          <Area
            type="monotone"
            dataKey="returning"
            name="Returning"
            className={TONE.returning.text}
            stroke="currentColor"
            strokeWidth={2}
            fill="url(#returningFill)"
            activeDot={{ r: 4 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Where the traffic came from. Donut so the centre can carry the total. */
export function TrafficSourcesPie() {
  const total = trafficSources.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="od-chart h-[248px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={trafficSources as unknown as ReadonlyArray<{ name: string; value: number }>}
            dataKey="value"
            nameKey="name"
            innerRadius="58%"
            outerRadius="84%"
            paddingAngle={3}
            stroke="transparent"
          >
            {trafficSources.map((item, index) => (
              <Cell
                key={item.name}
                className={PIE_TONES[index % PIE_TONES.length].text}
                fill="currentColor"
              />
            ))}
          </Pie>
          <Tooltip
            content={<ChartTooltip formatter={(value) => formatNumber(value)} />}
          />
          <Legend content={<ChartLegend />} />
          <text
            x="50%"
            y="46%"
            textAnchor="middle"
            dominantBaseline="middle"
            className="fill-foreground font-medium"
            fontSize={19}
          >
            {formatNumber(total)}
          </text>
          <text
            x="50%"
            y="58%"
            textAnchor="middle"
            dominantBaseline="middle"
            className="fill-muted-foreground"
            fontSize={11}
          >
            sessions
          </text>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Most-viewed pages, sorted by the caller. */
export function TopPagesBar({ data }: { data: ReadonlyArray<{ path: string; views: number }> }) {
  return (
    <div className="od-chart h-[248px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={[...data]} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis
            type="number"
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => formatNumber(value)}
          />
          <YAxis
            type="category"
            dataKey="path"
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={132}
          />
          <Tooltip
            content={<ChartTooltip formatter={(value) => formatNumber(value)} />}
          />
          <Bar
            dataKey="views"
            name="Views"
            className={TONE.views.text}
            fill="currentColor"
            radius={[0, 6, 6, 0]}
            barSize={16}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Sessions / users / conversions over 90 days. */
export function SessionsLine({ data }: { data: MultiSeriesPoint[] }) {
  return (
    <div className="od-chart h-[320px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="date"
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            interval={14}
          />
          <YAxis
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={48}
            tickFormatter={(value: number) => formatNumber(value)}
          />
          <Tooltip
            content={<ChartTooltip formatter={(value) => formatNumber(value)} />}
          />
          <Legend content={<ChartLegend />} />
          <Line
            type="monotone"
            dataKey="sessions"
            name="Sessions"
            className={TONE.sessions.text}
            stroke="currentColor"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
          <Line
            type="monotone"
            dataKey="users"
            name="Users"
            className={TONE.users.text}
            stroke="currentColor"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
          <Line
            type="monotone"
            dataKey="conversions"
            name="Conversions"
            className={TONE.conversions.text}
            stroke="currentColor"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
