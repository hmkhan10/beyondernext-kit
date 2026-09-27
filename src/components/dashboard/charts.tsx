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
 * All of these run on the client: ResponsiveContainer can only measure a real
 * DOM node, and Recharts renders SVG imperatively. Keeping them in one file
 * means the axis/tooltip colour fixes live in one place instead of being
 * copy-pasted across three pages.
 */

const AXIS_FILL = '#94a3b8';
const GRID_STROKE = 'rgba(148, 163, 184, 0.12)';

function ChartTooltip({
  active,
  payload,
  label,
  formatter,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number | string; color?: string; dataKey?: string }>;
  label?: string;
  formatter?: (value: number) => string;
}) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-md border border-slate-700 bg-slate-950/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      <p className="mb-1 font-medium text-slate-200">{label}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey ?? entry.name} className="flex items-center gap-2 text-slate-400">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: entry.color ?? '#8b5cf6' }}
            aria-hidden
          />
          {entry.name}
          <span className="ml-auto font-medium text-slate-100">
            {formatter ? formatter(Number(entry.value)) : formatNumber(Number(entry.value))}
          </span>
        </p>
      ))}
    </div>
  );
}

function ChartLegend({ payload }: { payload?: Array<{ color?: string; value?: string }> }) {
  if (!payload?.length) return null;

  return (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-400">
      {payload.map((entry) => (
        <span key={entry.value} className="inline-flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: entry.color ?? '#8b5cf6' }}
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
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
          <defs>
            <linearGradient id="visitorsFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.4} />
              <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="returningFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.32} />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: AXIS_FILL, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={28}
          />
          <YAxis
            tick={{ fill: AXIS_FILL, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={48}
            tickFormatter={(value: number) => formatNumber(value)}
          />
          <Tooltip
            content={<ChartTooltip />}
            cursor={{ stroke: 'rgba(139, 92, 246, 0.4)' }}
          />
          <Area
            type="monotone"
            dataKey="visitors"
            name="Visitors"
            stroke="#8b5cf6"
            strokeWidth={2}
            fill="url(#visitorsFill)"
            activeDot={{ r: 4 }}
          />
          <Area
            type="monotone"
            dataKey="returning"
            name="Returning"
            stroke="#3b82f6"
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
    <div className="h-[248px] w-full">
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
            {trafficSources.map((item) => (
              <Cell key={item.name} fill={item.color} />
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
            fill="#e2e8f0"
            fontSize={19}
            fontWeight={600}
          >
            {formatNumber(total)}
          </text>
          <text
            x="50%"
            y="58%"
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#94a3b8"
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
    <div className="h-[248px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={[...data]} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} horizontal={false} />
          <XAxis
            type="number"
            tick={{ fill: AXIS_FILL, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(value: number) => formatNumber(value)}
          />
          <YAxis
            type="category"
            dataKey="path"
            tick={{ fill: AXIS_FILL, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={132}
          />
          <Tooltip
            content={<ChartTooltip formatter={(value) => formatNumber(value)} />}
            cursor={{ fill: 'rgba(139, 92, 246, 0.08)' }}
          />
          <Bar dataKey="views" name="Views" fill="#3b82f6" radius={[0, 6, 6, 0]} barSize={16} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Sessions / users / conversions over 90 days. */
export function SessionsLine({ data }: { data: MultiSeriesPoint[] }) {
  return (
    <div className="h-[320px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
          <XAxis
            dataKey="date"
            tick={{ fill: AXIS_FILL, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            interval={14}
          />
          <YAxis
            tick={{ fill: AXIS_FILL, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={48}
            tickFormatter={(value: number) => formatNumber(value)}
          />
          <Tooltip
            content={<ChartTooltip formatter={(value) => formatNumber(value)} />}
            cursor={{ stroke: 'rgba(139, 92, 246, 0.4)' }}
          />
          <Legend content={<ChartLegend />} />
          <Line
            type="monotone"
            dataKey="sessions"
            name="Sessions"
            stroke="#8b5cf6"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
          <Line
            type="monotone"
            dataKey="users"
            name="Users"
            stroke="#3b82f6"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
          <Line
            type="monotone"
            dataKey="conversions"
            name="Conversions"
            stroke="#22d3ee"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
