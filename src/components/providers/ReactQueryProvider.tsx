'use client';

import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * TanStack Query provider. Created lazily per browser session with
 * `useState(() => new QueryClient())`, which is the Next.js/React 19
 * recommended pattern: a module-level singleton would leak cache state
 * between users during server rendering.
 *
 * Defaults mirror the SWR config in `use-dashboard-stats.ts` so both
 * libraries feel the same to the user: no refetch on window focus,
 * 5s of deduped requests, one retry.
 */
export function ReactQueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            staleTime: 5000,
            retry: 1,
          },
        },
      }),
  );

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
