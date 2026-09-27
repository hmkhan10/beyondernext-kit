import { redirect } from 'next/navigation';
import { getProfile } from '@/lib/billing';
import { SettingsTabs } from '@/components/dashboard/SettingsTabs';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const profile = await getProfile();
  if (!profile) redirect('/login');

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          Settings
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Profile, notifications, team and API keys. Billing has its own page — the
          summary below is read from the same <code className="rounded bg-muted px-1">profiles</code>{' '}
          row the webhook writes to.
        </p>
      </div>

      <SettingsTabs
        email={profile.email ?? '—'}
        plan={profile.plan}
        userId={profile.id}
        provider={profile.billing_provider}
        billingStatus={profile.billing_status}
      />
    </div>
  );
}
