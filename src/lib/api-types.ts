/**
 * Response shapes for the kit's own API routes, kept outside the data hooks
 * so both client-fetch flavors can import them.
 *
 * The two hook files (`use-dashboard-stats.ts` for SWR and
 * `use-dashboard-stats-tanstack.ts` for TanStack Query) export the same
 * `useDashboardStats` name and the same return shape on purpose:
 * `scripts/select-data-stack.mjs` then switches a clone between flavors by
 * deleting files, never by editing component imports.
 */
export interface DashboardStats {
  totalUsers: number;
  proUsers: number;
  freeUsers: number;
  recentSignups?: number;
}
