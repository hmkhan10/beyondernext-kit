import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { grantRepoAccessForUser } from '@/lib/github-access';
import { recordPendingGrant } from '@/lib/pending-grants';
import type { PaymentProvider, SubscriptionUpdate } from './types';

/**
 * Which statuses count as "paid". Kept in one place because every provider
 * spells it slightly differently and you do not want three definitions of
 * "the customer is current" floating around.
 */
const ACTIVE_STATUSES = new Set([
  'active',
  'trialing',
  'on_trial',
  'paid',
  'subscription_active',
]);

export function planFromStatus(status: string | null | undefined): 'free' | 'pro' {
  return status && ACTIVE_STATUSES.has(status) ? 'pro' : 'free';
}

/**
 * Writes a normalised subscription update into `profiles`.
 *
 * Every provider lands here, so the columns stay provider-agnostic and
 * `hasProAccess()` never has to ask who billed the customer.
 *
 * Row resolution is best-signal-first:
 *   1. userId          — the custom data we passed at checkout. Exact.
 *   2. customerId      — what we stored on a previous event.
 *   3. subscriptionId  — same, for providers that don't send a customer id.
 *   4. email           — the fallback. Costs one indexed lookup and saves a
 *                        paid customer from silently staying on free.
 *
 * Zero matches is logged, never thrown: the caller is a webhook, and Stripe
 * (etc.) would retry for days against a row that is never going to appear.
 */
export async function applySubscription(update: SubscriptionUpdate): Promise<boolean> {
  const admin = createAdminClient();

  const lookup = update.userId
    ? { column: 'id', value: update.userId }
    : update.customerId
      ? { column: 'billing_customer_id', value: update.customerId }
      : update.subscriptionId
        ? { column: 'billing_subscription_id', value: update.subscriptionId }
        : update.email
          ? { column: 'email', value: update.email }
          : null;

  if (!lookup) {
    console.warn(
      `[payments:${update.provider}] event carried no userId, customerId, subscriptionId or email — cannot attribute it.`
    );
    return false;
  }

  const updates = {
    billing_provider: update.provider,
    billing_customer_id: update.customerId ?? null,
    billing_subscription_id: update.subscriptionId ?? null,
    billing_price_id: update.priceId ?? null,
    billing_status: update.status,
    billing_period_end: update.periodEnd ?? null,
    plan: update.plan,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await admin
    .from('profiles')
    .update(updates)
    .eq(lookup.column, lookup.value)
    .select('id');

  if (error) throw error;

  if (!data?.length) {
    console.warn(
      `[payments:${update.provider}] matched no profile (${lookup.column}=${lookup.value})`
    );

    // Paid, but no account exists yet — the buyer checked out first and will
    // sign up in a moment. Park the grant instead of failing the webhook
    // (providers retry a 5xx for days) or dropping their money on the floor.
    // The webhook still returns 200 from here.
    if (update.plan === 'pro') {
      await recordPendingGrant(update);
    }

    return false;
  }

  // Payment landed: this is the moment to hand over the repository. It reads
  // the GitHub username off the row we just matched, so the invite and the
  // receipt always refer to the same person.
  //
  // Never let a GitHub failure turn a paid event into a webhook 5xx — the
  // provider would retry the payment for days. The buyer's own Save button
  // in onboarding is the second attempt.
  if (update.plan === 'pro') {
    try {
      await grantRepoAccessForUser(data[0].id);
    } catch (err) {
      console.error('[github] Post-payment grant failed:', err);
    }
  }

  return true;
}

/**
 * Ties a freshly-created customer id to a user. Runs on the first event we
 * receive for a purchase (checkout completed / subscription created), where
 * the custom data we sent at checkout comes back to us.
 *
 * Later events then resolve by customer id instead of relying on email
 * matching, which breaks the moment someone pays with a different address.
 */
export async function attachCustomer(
  provider: PaymentProvider,
  customerId: string,
  userId: string
): Promise<void> {
  const admin = createAdminClient();

  const { error } = await admin
    .from('profiles')
    .update({
      billing_provider: provider,
      billing_customer_id: customerId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);

  if (error) throw error;
}
