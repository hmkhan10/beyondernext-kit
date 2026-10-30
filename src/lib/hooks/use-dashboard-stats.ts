'use client';

import useSWR from 'swr';
import { fetcher } from '@/lib/fetcher';
import type { DashboardStats } from '@/lib/api-types';

/**
 * Dashboard stats via SWR, the Next.js flavor of the kit.
 *
 * `use-dashboard-stats-tanstack.ts` exports a hook with this exact name and
 * return shape. One of the two is deleted by
 * `scripts/select-data-stack.mjs`, so components must keep importing
 * `@/lib/hooks/use-dashboard-stats` regardless of flavor.
 */
export function useDashboardStats() {
  const { data, error, isLoading, mutate } = useSWR(
    '/api/dashboard/stats',
    (url: string) => fetcher<DashboardStats>(url),
    {
      revalidateOnFocus: false,
      dedupingInterval: 5000,
    },
  );

  return { data, error, isLoading, mutate };
}
