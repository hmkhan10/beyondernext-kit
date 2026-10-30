import { redirect } from 'next/navigation';
import { Check, CreditCard, Download } from 'lucide-react';

import { getUser } from '@/lib/auth/get-user';
import { createAdminClient } from '@/lib/supabase/admin';
import { PLANS, PLAN_IDS, isPlanId, billingConfigured } from '@/lib/billing/plans';
import { stripeEnabled } from '@/lib/billing/stripe';
import { BillingAction } from '@/components/billing/billing-action';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatAmountFromCents } from '@/lib/utils';

export const dynamic = 'force-dynamic';

interface SubscriptionRow {
  status: string;
  plan: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
}

interface PaymentRow {
  id: string;
  amount_cents: number | null;
  currency: string;
  status: string;
  description: string | null;
  created_at: string;
}

function formatDate(value: string | null): string {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export default async function BillingPage() {
  const user = await getUser();
  if (!user) redirect('/login');

  // subscriptions and payments are service-role tables: no policies exist, so
  // the page reads them as the server and shows only this user's rows.
  const supabase = createAdminClient();

  const [{ data: subscription }, { data: payments }] = await Promise.all([
    supabase
      .from('subscriptions')
      .select('status, plan, current_period_end, cancel_at_period_end')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase
      .from('payments')
      .select('id, amount_cents, currency, status, description, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5),
  ]);

  const row = subscription as SubscriptionRow | null;
  const currentPlan = row && isPlanId(row.plan) ? row.plan : 'free';
  const managed = stripeEnabled() && billingConfigured();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-medium text-foreground">Billing</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your plan, renewal date, and recent payments.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Current plan</CardTitle>
          <CardDescription>
            {row && row.current_period_end
              ? row.cancel_at_period_end
                ? `Cancels on ${formatDate(row.current_period_end)}.`
                : `Renews on ${formatDate(row.current_period_end)}.`
              : 'No paid subscription yet.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Badge variant="secondary">{PLANS[currentPlan].name}</Badge>
          {row?.status && row.status !== 'active' ? (
            <Badge variant="outline">{row.status.replace(/_/g, ' ')}</Badge>
          ) : null}
          <div className="ml-auto flex flex-wrap gap-2">
            {managed && currentPlan === 'free' ? (
              <BillingAction mode="checkout" plan="pro" label="Upgrade to Pro" />
            ) : null}
            {managed && currentPlan !== 'free' ? (
              <BillingAction mode="portal" label="Manage subscription" variant="outline" />
            ) : null}
            {!managed ? (
              <p className="text-sm text-muted-foreground">
                Billing is not configured yet. Set the Stripe variables in{' '}
                <code className="text-foreground">.env.local</code> to enable checkout.
              </p>
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        {PLAN_IDS.map((id) => {
          const plan = PLANS[id];
          const isCurrent = id === currentPlan;
          return (
            <Card key={id} className={isCurrent ? 'border-primary/60' : undefined}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {plan.name}
                  {isCurrent ? <Check className="size-4 text-primary" aria-hidden /> : null}
                </CardTitle>
                <CardDescription>
                  {plan.priceMonthlyUsd === 0
                    ? 'Free forever'
                    : `$${plan.priceMonthlyUsd} per month`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-sm text-muted-foreground">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                {managed && !isCurrent && id !== 'free' ? (
                  <div className="mt-4">
                    <BillingAction
                      mode="checkout"
                      plan={id === 'enterprise' ? 'enterprise' : 'pro'}
                      label={currentPlan === 'free' ? `Upgrade to ${plan.name}` : `Switch to ${plan.name}`}
                      variant="outline"
                    />
                  </div>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="size-4 text-muted-foreground" aria-hidden />
            Recent payments
          </CardTitle>
          <CardDescription>The last {payments?.length ?? 0} charges on this account.</CardDescription>
        </CardHeader>
        <CardContent>
          {!payments || payments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No payments yet.</p>
          ) : (
            <ul className="divide-y divide-border">
              {(payments as PaymentRow[]).map((payment) => (
                <li key={payment.id} className="flex items-center gap-3 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-foreground">
                      {payment.description ?? 'Payment'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(payment.created_at)}
                    </p>
                  </div>
                  <span
                    className={
                      payment.status === 'succeeded'
                        ? 'text-muted-foreground'
                        : 'text-destructive'
                    }
                  >
                    {payment.amount_cents !== null
                      ? formatAmountFromCents(payment.amount_cents, payment.currency)
                      : '0.00'}
                  </span>
                  <Badge variant={payment.status === 'succeeded' ? 'secondary' : 'outline'}>
                    {payment.status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {managed && currentPlan !== 'free' ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Download className="size-3.5" aria-hidden />
          Invoices and card details live in the Stripe customer portal.
        </p>
      ) : null}
    </div>
  );
}
