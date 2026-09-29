import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth/get-user';
import { createClient } from '@/lib/supabase/server';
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
  const plan = row?.plan ?? 'free';
  const memberSince = row?.created_at
    ? new Date(row.created_at).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      })
    : 'not long ago';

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
              {plan === 'free' ? 'Free plan' : 'Pro plan'}
              <Badge>{plan}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Member since {memberSince}. Plans are updated automatically when a payment webhook
            confirms a new subscription.
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
