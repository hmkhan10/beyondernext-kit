import { redirect } from 'next/navigation';
import { getProfile } from '@/lib/billing';
import { FadeIn } from '@/components/FadeIn';
import {
  BillingPanel,
  GithubUsernameForm,
  PasswordForm,
  SectionHeading,
} from '@/components/settings/SettingsForms';

export const dynamic = 'force-dynamic';

/**
 * Buyer-facing settings: three things, nothing else. The demo dashboard's
 * tabs (notifications, team, API keys) belong to the product being sold,
 * not to the boilerplate someone just bought.
 *
 * `searchParams` carries the error codes `openBillingPortal` redirects with.
 */
export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const profile = await getProfile();
  if (!profile) redirect('/login');

  const { error } = await searchParams;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <FadeIn>
        <SectionHeading
          title="Settings"
          description={`Signed in as ${profile.email ?? 'unknown'} — repository access, password and billing.`}
        />
      </FadeIn>

      <FadeIn delay={0.05}>
        <GithubUsernameForm username={profile.github_username} access={profile.github_access} />
      </FadeIn>

      <FadeIn delay={0.1}>
        <PasswordForm />
      </FadeIn>

      <FadeIn delay={0.15}>
        <BillingPanel
          plan={profile.plan}
          provider={profile.billing_provider}
          billingStatus={profile.billing_status}
          billingError={error}
        />
      </FadeIn>
    </div>
  );
}
