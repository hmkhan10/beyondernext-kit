'use client';

import { useQuery, type QueryKey } from '@tanstack/react-query';
import { fetcher } from '@/lib/fetcher';
import type { DashboardStats } from '@/lib/api-types';

/**
 * Generic GET hook for any kit API route:
 * `useApiQuery(['billing', planId], `/api/billing/${planId}`)`.
 * Query keys must be unique per resource, that is what the cache and
 * invalidations key off.
 */
export function useApiQuery<T = unknown>(key: QueryKey, url: string) {
  return useQuery<T>({
    queryKey: key,
    queryFn: () => fetcher<T>(url),
  });
}

/**
 * Dashboard stats via TanStack Query, the TanStack flavor of the kit.
 *
 * Same exported name and return shape as the SWR hook in
 * `use-dashboard-stats.ts`, with SWR's `mutate` mapped onto `refetch`. That
 * parity is what lets `scripts/select-data-stack.mjs` turn a clone into this
 * flavor by deleting the SWR file and renaming this one over it, without
 * touching a single component import.
 */
export function useDashboardStats() {
  const { data, error, isLoading, refetch } = useApiQuery<DashboardStats>(
    ['dashboard', 'stats'],
    '/api/dashboard/stats',
  );

  return {
    data,
    error,
    isLoading,
    mutate: async () => {
      await refetch();
    },
  };
}
