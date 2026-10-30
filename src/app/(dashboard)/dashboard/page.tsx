import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { getUser } from '@/lib/auth/get-user';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { drainOutbox, emailConfigured } from '@/lib/email';
import { isPlanId, PLANS } from '@/lib/billing/plans';
import { StatsPanel } from '@/components/dashboard/stats-panel';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

interface ProfileRow {
  plan: string | null;
  created_at: string | null;
}

export default async function DashboardPage() {
  const user = await getUser();
  if (!user) redirect('/login');

  const supabase = await createClient();
  const { data } = await supabase
    .from('profiles')
    .select('plan, created_at')
    .eq('id', user.id)
    .maybeSingle();

  const row = data as unknown as ProfileRow | null;
  const plan = row && isPlanId(row.plan) ? row.plan : 'free';
  const memberSince = row?.created_at
    ? new Date(row.created_at).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      })
    : 'not long ago';

  if (emailConfigured()) {
    // The sign-up trigger queues the welcome mail. Sending it after the
    // response goes out keeps the first authenticated page fast and gets the
    // message out now rather than on the next daily cron run.
    after(async () => {
      try {
        await drainOutbox(createAdminClient(), 5);
      } catch (err) {
        console.warn('[dashboard] Outbox drain skipped:', err);
      }
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-medium text-foreground">Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Welcome back{user.fullName ? `, ${user.fullName}` : ''}. You are signed in as{' '}
          {user.email}.
        </p>
      </div>

      <StatsPanel />

      <section aria-labelledby="account-heading" className="max-w-lg">
        <h2 id="account-heading" className="text-base font-medium text-foreground">
          Account
        </h2>
        <Card className="mt-3">
          <CardHeader>
            <CardDescription>Your current subscription</CardDescription>
            <CardTitle className="flex items-center gap-2 text-lg">
              {PLANS[plan].name} plan
              <Badge>{plan}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Member since {memberSince}. Plans update automatically when a payment webhook
            confirms a change.
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
