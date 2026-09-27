import { redirect } from 'next/navigation';
import { getProfile } from '@/lib/billing';
import { DashboardShell } from '@/components/dashboard/DashboardShell';

/**
 * Server Component — runs on every request for any route under (dashboard).
 *
 * The middleware already bounced anonymous users, so this check looks
 * redundant. It isn't: middleware is a routing concern you might edit or
 * narrow later, and this is the last gate before protected data gets read.
 * Belt and suspenders costs four lines.
 *
 * The shell below owns the interactive chrome (collapse, top bar, route
 * transition) and takes the profile as plain props.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getProfile();

  if (!profile) {
    redirect('/login');
  }

  return (
    <DashboardShell email={profile.email ?? 'unknown'} plan={profile.plan}>
      {children}
    </DashboardShell>
  );
}
