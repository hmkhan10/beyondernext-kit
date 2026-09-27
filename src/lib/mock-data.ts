import { format, getDay, subDays } from 'date-fns';
import { TZDate } from '@date-fns/tz';

/**
 * Sample data for the demo dashboard.
 *
 * Everything is computed at module scope in UTC so a server render and the
 * client's hydration produce byte-identical labels. Using local time would
 * work too — right up until the viewer's machine sits in another timezone
 * from the server and React reports a hydration mismatch.
 *
 * Generation is deterministic (no Math.random): the same build always shows
 * the same chart, which makes screenshots and bug reports reproducible.
 */

const TODAY = new TZDate(Date.now(), 'UTC');

function daysAgo(count: number): TZDate {
  return subDays(TODAY, count);
}

/** `yyyy-MM-dd`, the format `<input type="date">` expects. */
export function isoDate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function labelDate(date: Date): string {
  return format(date, 'MMM d');
}

export function longDate(date: Date): string {
  return format(date, 'MMM d, yyyy');
}

/** Today's date in UTC — for "as of" labels that must not drift with timezone. */
export const dataAsOf = longDate(TODAY);

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value);
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

/* ------------------------------------------------------------------ charts */

export type SeriesPoint = {
  date: string;
  /** ISO date behind the label, used as the React key and tooltip title. */
  iso: string;
  visitors: number;
  returning: number;
};

function buildVisitorsSeries(days: number): SeriesPoint[] {
  const points: SeriesPoint[] = [];
  let base = 3800;

  for (let i = days - 1; i >= 0; i--) {
    const date = daysAgo(i);
    const weekday = getDay(date);
    const weekend = weekday === 0 || weekday === 6 ? 0.74 : 1;
    const trend = 1 + (days - i) / 700;
    const wobble = 1 + Math.sin(i / 2.7) * 0.07;
    const visitors = Math.round(base * weekend * trend * wobble);
    const returning = Math.round(visitors * (0.33 + Math.cos(i / 5) * 0.04));

    points.push({ date: labelDate(date), iso: isoDate(date), visitors, returning });
    base *= 1.0015;
  }

  return points;
}

/** 30 days of traffic for the overview area chart. */
export const visitorsSeries = buildVisitorsSeries(30);

export type MultiSeriesPoint = {
  date: string;
  iso: string;
  sessions: number;
  users: number;
  conversions: number;
};

function buildMultiSeries(days: number): MultiSeriesPoint[] {
  const points: MultiSeriesPoint[] = [];
  let sessions = 5200;

  for (let i = days - 1; i >= 0; i--) {
    const date = daysAgo(i);
    const weekday = getDay(date);
    const weekend = weekday === 0 || weekday === 6 ? 0.78 : 1;
    const noise = 1 + Math.sin(i / 3.4) * 0.06;

    const currentSessions = Math.round(sessions * weekend * noise);
    points.push({
      date: labelDate(date),
      iso: isoDate(date),
      sessions: currentSessions,
      users: Math.round(currentSessions * 0.71),
      conversions: Math.round(currentSessions * 0.043),
    });

    sessions *= 1.002;
  }

  return points;
}

/** 90 days of sessions / users / conversions for the analytics line chart. */
export const multiSeries = buildMultiSeries(90);

/**
 * Traffic sources. No colour per row: the charts assign series colours from
 * the `--chart-*` tokens by index, so the data stays free of presentation.
 */
export const trafficSources = [
  { name: 'Direct', value: 41200 },
  { name: 'Organic', value: 33800 },
  { name: 'Social', value: 16400 },
  { name: 'Referral', value: 9300 },
] as const;

export const topPages = [
  { path: '/', views: 48210, delta: 8.4 },
  { path: '/pricing', views: 21907, delta: 3.1 },
  { path: '/features', views: 15642, delta: -2.6 },
  { path: '/docs/quickstart', views: 11288, delta: 12.9 },
  { path: '/blog/analytics-baselines', views: 8043, delta: 5.2 },
  { path: '/login', views: 6771, delta: -0.8 },
] as const;

/* ------------------------------------------------------------------ stats */

export type StatTrend = {
  /** Percentage change against the previous period. */
  value: number;
  direction: 'up' | 'down';
  /** For metrics where "down" is good — bounce rate being the obvious one. */
  goodWhenDown?: boolean;
};

export type OverviewStat = {
  key: string;
  label: string;
  value: string;
  hint: string;
  trend: StatTrend;
};

export const overviewStats: OverviewStat[] = [
  {
    key: 'users',
    label: 'Total users',
    value: '24,318',
    hint: 'vs. previous 30 days',
    trend: { value: 12.4, direction: 'up' },
  },
  {
    key: 'sessions',
    label: 'Active sessions',
    value: '1,842',
    hint: 'right now',
    trend: { value: 4.9, direction: 'up' },
  },
  {
    key: 'revenue',
    label: 'Revenue',
    value: '$48,920',
    hint: 'vs. previous 30 days',
    trend: { value: 6.1, direction: 'up' },
  },
  {
    key: 'bounce',
    label: 'Bounce rate',
    value: '38.2%',
    hint: 'vs. previous 30 days',
    trend: { value: 2.7, direction: 'down', goodWhenDown: true },
  },
];

export type MetricCard = {
  key: string;
  label: string;
  value: string;
  hint: string;
  trend: StatTrend;
};

/** The eight detail cards on the analytics page. */
export const analyticsMetrics: MetricCard[] = [
  { key: 'sessions', label: 'Sessions', value: '184,209', hint: '90 days', trend: { value: 9.2, direction: 'up' } },
  { key: 'users', label: 'Unique users', value: '61,470', hint: '90 days', trend: { value: 7.4, direction: 'up' } },
  { key: 'views', label: 'Page views', value: '412,883', hint: '90 days', trend: { value: 5.6, direction: 'up' } },
  { key: 'duration', label: 'Avg. session', value: '3m 42s', hint: '90 days', trend: { value: 1.8, direction: 'up' } },
  { key: 'conv', label: 'Conversion rate', value: '4.3%', hint: '90 days', trend: { value: 0.6, direction: 'up' } },
  { key: 'bounce', label: 'Bounce rate', value: '38.2%', hint: '90 days', trend: { value: 2.7, direction: 'down', goodWhenDown: true } },
  { key: 'revenue', label: 'Revenue', value: '$142,880', hint: '90 days', trend: { value: 11.3, direction: 'up' } },
  { key: 'arpu', label: 'Revenue per user', value: '$2.32', hint: '90 days', trend: { value: 3.4, direction: 'up' } },
];

/* ------------------------------------------------------------------ tables */

export type UserStatus = 'Active' | 'Inactive';
export type UserRole = 'Owner' | 'Admin' | 'Member' | 'Viewer';

export type UserRow = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
};

/** Newest first. Dates are pre-formatted so nothing re-formats on render. */
export const usersTable: UserRow[] = [
  { id: 'u_9f21', name: 'Dana Whitfield', email: 'dana.whitfield@northbeam.io', role: 'Owner', status: 'Active', createdAt: longDate(daysAgo(1)) },
  { id: 'u_8c04', name: 'Tomas Lindqvist', email: 'tomas@ledgerly.app', role: 'Admin', status: 'Active', createdAt: longDate(daysAgo(2)) },
  { id: 'u_7b77', name: 'Aisha Nkemdirim', email: 'aisha@payload.dev', role: 'Member', status: 'Active', createdAt: longDate(daysAgo(3)) },
  { id: 'u_6d13', name: 'Gregor Malin', email: 'gregor@northbeam.io', role: 'Member', status: 'Inactive', createdAt: longDate(daysAgo(4)) },
  { id: 'u_5e88', name: 'Hannah Cho', email: 'hannah.cho@fastmail.com', role: 'Viewer', status: 'Active', createdAt: longDate(daysAgo(6)) },
  { id: 'u_4a29', name: 'Rafael Duarte', email: 'rafael@casav2.com', role: 'Admin', status: 'Active', createdAt: longDate(daysAgo(8)) },
  { id: 'u_3f65', name: 'Ingrid Sollberg', email: 'ingrid@sollberg.no', role: 'Member', status: 'Active', createdAt: longDate(daysAgo(11)) },
  { id: 'u_2c92', name: 'Owen Pritchard', email: 'owen@pritchard.studio', role: 'Member', status: 'Inactive', createdAt: longDate(daysAgo(13)) },
  { id: 'u_1b40', name: 'Mei-Ling Chen', email: 'meiling@orbitsupply.co', role: 'Owner', status: 'Active', createdAt: longDate(daysAgo(15)) },
  { id: 'u_0d76', name: 'Kofi Mensah', email: 'kofi@mensah.dev', role: 'Viewer', status: 'Active', createdAt: longDate(daysAgo(18)) },
  { id: 'u_0e31', name: 'Sarah Kelleher', email: 'sarah@harboranalytics.com', role: 'Admin', status: 'Active', createdAt: longDate(daysAgo(21)) },
  { id: 'u_0f08', name: 'Julien Mercier', email: 'julien@mercier.fr', role: 'Member', status: 'Active', createdAt: longDate(daysAgo(24)) },
  { id: 'u_0g55', name: 'Nadia Haddad', email: 'nadia@haddadlabs.io', role: 'Member', status: 'Active', createdAt: longDate(daysAgo(27)) },
  { id: 'u_0h12', name: 'Peter Vandenberg', email: 'peter@vandenberg.nl', role: 'Viewer', status: 'Inactive', createdAt: longDate(daysAgo(31)) },
  { id: 'u_0j89', name: 'Yuki Tanaka', email: 'yuki@tanaka.jp', role: 'Admin', status: 'Active', createdAt: longDate(daysAgo(35)) },
  { id: 'u_0k44', name: 'Lucia Romano', email: 'lucia@romano.design', role: 'Member', status: 'Active', createdAt: longDate(daysAgo(38)) },
  { id: 'u_0l27', name: 'Anders Bjork', email: 'anders@bjork.se', role: 'Member', status: 'Active', createdAt: longDate(daysAgo(42)) },
  { id: 'u_0m63', name: 'Fatima Zahra', email: 'fatima@zahra.ma', role: 'Viewer', status: 'Active', createdAt: longDate(daysAgo(47)) },
  { id: 'u_0n05', name: 'Callum Reid', email: 'callum@reid.dev', role: 'Member', status: 'Inactive', createdAt: longDate(daysAgo(53)) },
  { id: 'u_0p71', name: 'Isabel Fuentes', email: 'isabel@fuentes.mx', role: 'Admin', status: 'Active', createdAt: longDate(daysAgo(58)) },
  { id: 'u_0q38', name: 'Henrik Solberg', email: 'henrik@solberg.no', role: 'Member', status: 'Active', createdAt: longDate(daysAgo(64)) },
  { id: 'u_0r94', name: 'Grace Okafor', email: 'grace@okafor.ng', role: 'Owner', status: 'Active', createdAt: longDate(daysAgo(70)) },
  { id: 'u_0s50', name: 'Martin Novak', email: 'martin@novak.cz', role: 'Member', status: 'Active', createdAt: longDate(daysAgo(76)) },
  { id: 'u_0t17', name: 'Elena Petrova', email: 'elena@petrova.bg', role: 'Viewer', status: 'Inactive', createdAt: longDate(daysAgo(83)) },
];

/** The last five signups, shown in the overview table. */
export const recentSignups = usersTable.slice(0, 5);

/* ------------------------------------------------------------- dashboard UI */

export type Notification = {
  id: string;
  title: string;
  body: string;
  time: string;
};

export const notifications: Notification[] = [
  {
    id: 'n_1',
    title: 'Traffic alert cleared',
    body: '/pricing pageviews returned to normal after a 12 minute dip.',
    time: '18m ago',
  },
  {
    id: 'n_2',
    title: 'New API key created',
    body: 'Ingest key `live_…7f3a` was created by dana.whitfield@northbeam.io.',
    time: '2h ago',
  },
  {
    id: 'n_3',
    title: 'Weekly report ready',
    body: 'Sessions up 9.2% week over week. Report is available under Analytics.',
    time: 'Yesterday',
  },
];

export type TeamMember = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
};

export const teamMembers: TeamMember[] = [
  { id: 't_1', name: 'Dana Whitfield', email: 'dana.whitfield@northbeam.io', role: 'Owner', status: 'Active' },
  { id: 't_2', name: 'Tomas Lindqvist', email: 'tomas@ledgerly.app', role: 'Admin', status: 'Active' },
  { id: 't_3', name: 'Hannah Cho', email: 'hannah.cho@fastmail.com', role: 'Viewer', status: 'Active' },
  { id: 't_4', name: 'Gregor Malin', email: 'gregor@northbeam.io', role: 'Member', status: 'Inactive' },
];

export type Invoice = {
  id: string;
  date: string;
  amount: string;
  status: 'Paid' | 'Open';
};

export const invoices: Invoice[] = [
  { id: 'INV-2041', date: longDate(daysAgo(6)), amount: '$29.00', status: 'Paid' },
  { id: 'INV-2040', date: longDate(daysAgo(36)), amount: '$29.00', status: 'Paid' },
  { id: 'INV-2039', date: longDate(daysAgo(66)), amount: '$29.00', status: 'Paid' },
  { id: 'INV-2038', date: longDate(daysAgo(96)), amount: '$0.00', status: 'Paid' },
];

export const apiKeys = [
  { id: 'k_1', label: 'Production ingest', prefix: 'live_', tail: '7f3a', created: longDate(daysAgo(64)), lastUsed: '12 minutes ago' },
  { id: 'k_2', label: 'Staging ingest', prefix: 'test_', tail: 'b19c', created: longDate(daysAgo(21)), lastUsed: '3 days ago' },
];

/** CSV body for the analytics export button. Kept here so the button stays thin. */
export const analyticsCsv = [
  'date,sessions,users,conversions',
  ...multiSeries.map((point) => `${point.iso},${point.sessions},${point.users},${point.conversions}`),
].join('\n');
