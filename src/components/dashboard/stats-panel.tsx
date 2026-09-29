'use client';

import { Skeleton } from '@/components/ui/skeleton';
import { StatsGrid } from '@/components/design/stats-grid';
import { useDashboardStats } from '@/lib/hooks/use-dashboard-stats';

/**
 * Account counts for the dashboard. Reads the cached stats endpoint with SWR,
 * so the numbers refresh on focus without hammering the database.
 */
export function StatsPanel() {
  const { data, error, isLoading } = useDashboardStats();

  if (error) {
    return (
      <p className="text-sm text-muted-foreground">Account statistics are unavailable right now.</p>
    );
  }

  if (isLoading || !data) {
    return <Skeleton className="h-32 w-full" />;
  }

  const items = [
    { label: 'Total accounts', value: String(data.totalUsers) },
    { label: 'Pro accounts', value: String(data.proUsers) },
    { label: 'Free accounts', value: String(data.freeUsers) },
    { label: 'Recent signups', value: String(data.recentUsers?.length ?? 0) },
  ];

  return <StatsGrid items={items} title="Accounts" description="Counts across all plans." />;
}
