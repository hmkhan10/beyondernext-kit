import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type Stripe from 'stripe';
import type { Database } from '@/lib/supabase/types';
import { isPlanId, planIdForPriceId, type PlanId } from './plans';

/**
 * Writes Stripe state into the local tables.
 *
 * Everything here runs with the service role and is deliberately forgiving
 * about where the user identity comes from. A checkout session carries a user
 * id, a subscription carries a customer id, and an invoice carries neither
 * until you follow its parent, so each source is tried in order and the first
 * one that resolves to a profile wins.
 */

type Db = SupabaseClient<Database>;

export type UserHints = {
  /** Billing provider the ids belong to. Defaults to Stripe. */
  provider?: string;
  /** Set by the checkout route as session and subscription metadata. */
  metadataUserId?: string | null;
  /** Stripe subscription id, the most reliable key an invoice carries. */
  subscriptionId?: string | null;
  /** Stripe customer id. */
  customerId?: string | null;
  /** Last resort, matched against profiles.email. */
  email?: string | null;
};

/**
 * Statuses where the customer keeps their plan. `past_due` is included on
 * purpose: Stripe is still retrying the card, and pulling access the moment a
 * charge bounces turns a recoverable failure into a support ticket.
 */
const ENTITLED_STATUSES: ReadonlySet<string> = new Set([
  'active',
  'trialing',
  'past_due',
]);

function idOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === 'string' ? value : value.id;
}

export async function resolveUserId(db: Db, hints: UserHints): Promise<string | null> {
  const provider = hints.provider ?? 'stripe';

  if (hints.subscriptionId) {
    const { data } = await db
      .from('subscriptions')
      .select('user_id')
      .eq('provider', provider)
      .eq('provider_subscription_id', hints.subscriptionId)
      .maybeSingle();
    if (data) return data.user_id;
  }

  if (hints.metadataUserId) {
    const { data } = await db
      .from('profiles')
      .select('id')
      .eq('id', hints.metadataUserId)
      .maybeSingle();
    if (data) return data.id;
  }

  if (hints.customerId) {
    const { data } = await db
      .from('subscriptions')
      .select('user_id')
      .eq('provider', provider)
      .eq('provider_customer_id', hints.customerId)
      .maybeSingle();
    if (data) return data.user_id;
  }

  if (hints.email && hints.email.includes('@')) {
    // Auth providers keep the address the user typed, Stripe often lowercases
    // it, so both spellings are tried before giving up.
    const candidates = [...new Set([hints.email.trim(), hints.email.trim().toLowerCase()])];
    for (const candidate of candidates) {
      const { data } = await db
        .from('profiles')
        .select('id')
        .eq('email', candidate)
        .maybeSingle();
      if (data) return data.id;
    }
  }

  return null;
}

export type ProfileSnapshot = {
  email: string | null;
  fullName: string | null;
  plan: PlanId;
};

export async function profileFor(db: Db, userId: string): Promise<ProfileSnapshot | null> {
  const { data } = await db
    .from('profiles')
    .select('email, full_name, plan')
    .eq('id', userId)
    .maybeSingle();

  if (!data) return null;

  return {
    email: data.email,
    fullName: data.full_name,
    plan: isPlanId(data.plan) ? data.plan : 'free',
  };
}

function resolvePlan(
  sub: Stripe.Subscription,
  priceId: string | null,
  fallback: PlanId
): PlanId {
  // Order matters: a configured price id beats metadata, because metadata is
  // copied when a checkout is duplicated and can drift from the price.
  const fromPrice = priceId ? planIdForPriceId(priceId) : null;
  const fromMetadata = sub.metadata?.plan;
  const desired = fromPrice ?? (isPlanId(fromMetadata) ? fromMetadata : fallback);

  return ENTITLED_STATUSES.has(sub.status) ? desired : 'free';
}

export type SubscriptionSync = {
  userId: string;
  plan: PlanId;
  profile: ProfileSnapshot | null;
};

/**
 * Upsert one subscription and keep profiles.plan in step with it. Returns null
 * when the event cannot be tied to a local user, which is logged rather than
 * thrown: a stray test-mode event should not fail the webhook.
 */
export async function syncSubscription(
  db: Db,
  sub: Stripe.Subscription,
  hints: UserHints = {}
): Promise<SubscriptionSync | null> {
  const userId = await resolveUserId(db, {
    ...hints,
    subscriptionId: hints.subscriptionId ?? sub.id,
    customerId: hints.customerId ?? idOf(sub.customer),
  });

  if (!userId) {
    console.warn(
      `[webhook:stripe] No local user for subscription ${sub.id} (customer ${idOf(sub.customer) ?? 'unknown'}).`
    );
    return null;
  }

  const [{ data: existing }, profile] = await Promise.all([
    db.from('subscriptions').select('plan').eq('user_id', userId).maybeSingle(),
    profileFor(db, userId),
  ]);

  const item = sub.items.data[0];
  const priceId = item?.price?.id ?? null;
  const currentPlan = existing && isPlanId(existing.plan) ? existing.plan : (profile?.plan ?? 'free');
  const plan = resolvePlan(sub, priceId, currentPlan);

  const periodEnd = item?.current_period_end ?? null;

  const { error } = await db.from('subscriptions').upsert(
    {
      user_id: userId,
      provider: 'stripe',
      provider_customer_id: idOf(sub.customer),
      provider_subscription_id: sub.id,
      status: sub.status,
      plan,
      price_id: priceId,
      current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
      cancel_at_period_end: sub.cancel_at_period_end,
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    console.error(`[webhook:stripe] Failed to upsert subscription ${sub.id}:`, error.message);
    throw new Error(error.message);
  }

  if (profile?.plan !== plan) {
    const { error: profileError } = await db
      .from('profiles')
      .update({ plan })
      .eq('id', userId);

    if (profileError) {
      console.error(`[webhook:stripe] Failed to update plan for ${userId}:`, profileError.message);
      throw new Error(profileError.message);
    }
  }

  return {
    userId,
    plan,
    profile: profile ? { ...profile, plan } : null,
  };
}

export type PaymentOutcome = 'succeeded' | 'failed';

/**
 * Record one invoice as a payment row. The Stripe invoice id is the natural
 * key, so a redelivered event overwrites its own row instead of adding one.
 */
export async function recordInvoicePayment(
  db: Db,
  invoice: Stripe.Invoice,
  userId: string | null,
  outcome: PaymentOutcome
): Promise<void> {
  const amount = outcome === 'succeeded' ? invoice.amount_paid : invoice.amount_due;

  const { error } = await db.from('payments').upsert(
    {
      user_id: userId,
      provider: 'stripe',
      provider_payment_id: invoice.id,
      amount_cents: amount,
      currency: invoice.currency,
      status: outcome,
      description: invoice.number
        ? `Invoice ${invoice.number}`
        : (invoice.description ?? 'Subscription invoice'),
    },
    { onConflict: 'provider_payment_id' }
  );

  if (error) {
    // A ledger write that fails must surface, because Stripe will only retry
    // while this route answers with an error.
    console.error(`[webhook:stripe] Failed to record ${invoice.id}:`, error.message);
    throw new Error(error.message);
  }
}

/** Subscription id an invoice belongs to, across old and new Stripe shapes. */
export function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const parent = invoice.parent?.subscription_details;
  if (!parent) return null;
  return idOf(parent.subscription);
}

/** User id stamped on an invoice, when the subscription carried metadata. */
export function invoiceMetadataUserId(invoice: Stripe.Invoice): string | null {
  const fromParent = invoice.parent?.subscription_details?.metadata?.user_id;
  const direct = invoice.metadata?.user_id;
  const value = direct ?? fromParent;
  return value && value.length > 0 ? value : null;
}
