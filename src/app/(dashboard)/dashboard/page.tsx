import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  Activity,
  ArrowUpRight,
  CircleDollarSign,
  MousePointerClick,
  Users,
} from 'lucide-react';
import { getProfile, hasProAccess } from '@/lib/billing';
import { overviewStats, recentSignups, topPages, visitorsSeries } from '@/lib/mock-data';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ChartCard } from '@/components/dashboard/ChartCard';
import { StatCard } from '@/components/dashboard/StatCard';
import { TopPagesBar, TrafficSourcesPie, VisitorsArea } from '@/components/dashboard/charts';

// Force dynamic: this page reads the session cookie, so it can never be
// statically prerendered. Telling Next up front avoids a build-time surprise.
export const dynamic = 'force-dynamic';

// One icon per stat, matched by array order. Keeping them next to the labels
// instead of inside `overviewStats` avoids importing lucide into the data module.
const STAT_ICONS = [Users, Activity, CircleDollarSign, MousePointerClick];

export default async function DashboardPage() {
  const profile = await getProfile();
  if (!profile) redirect('/login');

  const pro = hasProAccess(profile);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
            Overview
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Sample traffic for the last 30 days. Your account:{' '}
            <code className="rounded bg-muted px-1">{profile.email}</code> on{' '}
            <span className="capitalize">{profile.plan}</span>
            {profile.billing_provider ? ` via ${profile.billing_provider}` : ''}.
          </p>
        </div>

        <Button asChild variant={pro ? 'outline-glow' : 'gradient'}>
          <Link href="/dashboard/billing">
            {pro ? 'Manage billing' : 'Upgrade to Pro'}
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          </Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {overviewStats.map((stat, index) => {
          const Icon = STAT_ICONS[index];
          return (
            <StatCard
              key={stat.key}
              label={stat.label}
              value={stat.value}
              hint={stat.hint}
              trend={stat.trend}
              icon={Icon}
            />
          );
        })}
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard
          title="Visitors"
          description="New vs. returning, last 30 days"
          className="xl:col-span-2"
        >
          <VisitorsArea data={visitorsSeries} />
        </ChartCard>

        <ChartCard title="Traffic sources" description="Sessions by channel">
          <TrafficSourcesPie />
        </ChartCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard title="Top pages" description="Views in the last 30 days">
          <TopPagesBar data={topPages} />
        </ChartCard>

        <ChartCard
          title="Recent signups"
          description="Newest accounts first"
          className="xl:col-span-2"
        >
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Name</TableHead>
                <TableHead className="hidden sm:table-cell">Role</TableHead>
                <TableHead className="hidden md:table-cell">Joined</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentSignups.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <span className="block font-medium">{user.name}</span>
                    <span className="block text-xs text-muted-foreground">{user.email}</span>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <Badge variant="secondary">{user.role}</Badge>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {user.createdAt}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 text-sm">
                      <span
                        className={
                          user.status === 'Active'
                            ? 'h-1.5 w-1.5 rounded-full bg-emerald-500'
                            : 'h-1.5 w-1.5 rounded-full bg-slate-400 dark:bg-slate-600'
                        }
                        aria-hidden
                      />
                      {user.status}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ChartCard>
      </div>
    </div>
  );
}
