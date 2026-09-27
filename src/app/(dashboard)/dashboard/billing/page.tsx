import { redirect } from 'next/navigation';
import { CreditCard, ShieldCheck } from 'lucide-react';
import { getProfile, hasProAccess } from '@/lib/billing';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { PROVIDER_ENV, getActiveAdapter } from '@/lib/payments';
import { openBillingPortal, startCheckout } from './actions';

export const dynamic = 'force-dynamic';

const ERROR_MESSAGES: Record<string, string> = {
  checkout: 'The checkout request was refused. Check the server logs.',
  'no-provider': 'No payment provider configured. Set one block of payment env vars.',
  'no-portal': 'No billing portal available yet — the Stripe customer id is missing.',
  portal: 'Could not open the billing portal. Check the server logs.',
};

type SearchParams = Record<string, string | string[] | undefined>;

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const profile = await getProfile();
  if (!profile) redirect('/login');

  const pro = hasProAccess(profile);
  const status = typeof params.checkout === 'string' ? params.checkout : null;
  const errorCode = typeof params.error === 'string' ? params.error : null;
  const adapter = getActiveAdapter();
  const canBuy = Boolean(adapter?.canCheckout());
  const missingEnv = adapter
    ? PROVIDER_ENV[adapter.slug].checkout.filter((name) => !process.env[name])
    : [];
  const renewsAt = profile.billing_period_end
    ? new Date(profile.billing_period_end).toLocaleDateString('en-US', { dateStyle: 'medium' })
    : null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Billing</h1>
        <p className="text-sm text-muted-foreground">
          Plan changes are written by the webhook, not by this page. After
          checkout, give it a few seconds and refresh.
        </p>
      </div>

      {status === 'success' ? (
        <div className="flex items-center gap-2 rounded-md border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          Payment received. You are on Pro.
        </div>
      ) : null}

      {status === 'cancelled' ? (
        <div className="rounded-md border bg-muted px-4 py-3 text-sm text-muted-foreground">
          Checkout cancelled. Nothing was charged.
        </div>
      ) : null}

      {errorCode ? (
        <div role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {ERROR_MESSAGES[errorCode] ?? 'Something went wrong.'}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CreditCard className="h-4 w-4 text-muted-foreground" />
            Current subscription
          </CardTitle>
          <CardDescription>Read straight from your profiles row.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Row label="Plan">
              <span className="capitalize">{profile.plan}</span>
            </Row>
            <Row label="Status">
              <span>{profile.billing_status ?? '—'}</span>
            </Row>
            <Row label="Provider">
              <span className="capitalize">{profile.billing_provider ?? '—'}</span>
            </Row>
            <Row label={pro ? 'Renews' : 'Expired'}>
              <span>{renewsAt ?? '—'}</span>
            </Row>
          </div>

          <Separator />

          <div className="flex flex-col gap-3 sm:flex-row">
            {!pro ? (
              <form action={startCheckout} className="w-full sm:w-auto">
                <Button type="submit" className="w-full sm:w-auto" disabled={!canBuy}>
                  Upgrade to Pro
                </Button>
              </form>
            ) : (
              <form action={openBillingPortal} className="w-full sm:w-auto">
                <Button type="submit" variant="outline" className="w-full sm:w-auto">
                  Manage billing
                </Button>
              </form>
            )}

            {!canBuy ? (
              <p className="self-center text-xs text-muted-foreground">
                {!adapter ? (
                  <>
                    No provider found. Set <code className="rounded bg-muted px-1">PAYMENT_PROVIDER</code>{' '}
                    or fill in one payment block in <code className="rounded bg-muted px-1">.env.local</code>.
                  </>
                ) : (
                  <>
                    {adapter.label} is selected but missing{' '}
                    <code className="rounded bg-muted px-1">
                      {missingEnv.join(', ') || 'configuration'}
                    </code>
                    .
                  </>
                )}
              </p>
            ) : null}
          </div>

          <p className="flex items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="outline">test mode</Badge>
            Card details are handled on {adapter?.label ?? "your provider's"} hosted
            page. No card data ever touches this server.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium">{children}</p>
    </div>
  );
}
