import { redirect } from 'next/navigation';
import { getProfile } from '@/lib/billing';
import { AnalyticsPanel } from '@/components/dashboard/AnalyticsPanel';

// Force dynamic: this page reads the session cookie, so it can never be
// statically prerendered. Telling Next up front avoids a build-time surprise.
export const dynamic = 'force-dynamic';

export default async function AnalyticsPage() {
  const profile = await getProfile();
  if (!profile) redirect('/login');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Analytics
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Ninety days of sample traffic, sliced by the date range below. Export the
          slice as CSV to check the shape against your own pipeline.
        </p>
      </div>

      <AnalyticsPanel />
    </div>
  );
}
