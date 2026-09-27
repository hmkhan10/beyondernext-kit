import { redirect } from 'next/navigation';
import { getProfile } from '@/lib/billing';
import { UsersPanel } from '@/components/dashboard/UsersPanel';

// Force dynamic: this page reads the session cookie, so it can never be
// statically prerendered. Telling Next up front avoids a build-time surprise.
export const dynamic = 'force-dynamic';

export default async function UsersPage() {
  const profile = await getProfile();
  if (!profile) redirect('/login');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Users
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Twenty-four sample accounts with search, sorting and pagination. Suspend and
          remove update the table immediately so you can see the empty states.
        </p>
      </div>

      <UsersPanel />
    </div>
  );
}
