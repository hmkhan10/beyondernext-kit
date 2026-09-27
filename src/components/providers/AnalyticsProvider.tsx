'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { logEvent } from '@/lib/firebase';

/**
 * Fires a `page_view` on every route change.
 *
 * Next.js never reloads the document, so Firebase's built-in automatic
 * page_view (which only fires on initial load) undercounts badly. This is
 * the fix, and it's four lines — don't reach for a heavier library.
 *
 * Query strings are deliberately ignored: utm params on every event make
 * reports unusable, and the useful stuff lives in `page_path`.
 */
export function AnalyticsProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    logEvent('page_view', { page_path: pathname });
  }, [pathname]);

  return <>{children}</>;
}
