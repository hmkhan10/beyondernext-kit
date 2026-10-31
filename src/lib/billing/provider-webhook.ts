import 'server-only';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSettled } from '@/lib/env';
import type { Json } from '@/lib/supabase/types';
import { isPlanId, planIdForProviderPrice } from './plans';
import { isEntitled } from './providers/status';
import { adapterFor } from './providers';
import type { NormalizedEvent, ProviderId } from './providers/types';
import { profileFor, resolveUserId } from './sync';

/**
 * The shared write path for every provider that uses an adapter.
 *
 * Order of operations: verify in the route, claim the event, resolve the local
 * user, then write subscription and payment rows. The claim row makes retries
 * safe; it is released again when processing throws so the provider's next
 * attempt can succeed.
 *
 * Identity is never guessed. An event that cannot be tied to a profile is
 * recorded and skipped, because granting a plan to the wrong account is worse
 * than asking the buyer to contact support.
 */

type Db = ReturnType<typeof createAdminClient>;

function toJson(value: unknown): Json {
  return JSON.parse(JSON.stringify(value)) as Json;
}

async function claimEvent(
  db: Db,
  provider: string,
  eventId: string,
  eventType: string,
  payload: Json
): Promise<boolean> {
  const { data, error } = await db
    .from('webhook_events')
    .insert({ provider, event_id: eventId, event_type: eventType, payload })
    .select('id');

  if (error) {
    if (error.code === '23505') return false;
    throw new Error(error.message);
  }

  return Boolean(data && data.length > 0);
}

async function releaseClaim(db: Db, provider: string, eventId: string): Promise<void> {
  const { error } = await db
    .from('webhook_events')
    .delete()
    .eq('provider', provider)
    .eq('event_id', eventId);

  if (error) {
    console.error(`[webhook:${provider}] Failed to release claim:`, error.message);
  }
}

async function applyEvent(db: Db, provider: ProviderId, event: NormalizedEvent): Promise<void> {
  const userId = await resolveUserId(db, {
    provider,
    metadataUserId: event.userId,
    email: event.email,
    subscriptionId: event.subscription?.id ?? null,
    customerId: event.subscription?.customerId ?? null,
  });

  if (event.payment) {
    const { error } = await db.from('payments').upsert(
      {
        user_id: userId,
        provider,
        provider_payment_id: event.payment.id,
        amount_cents: event.payment.amountCents,
        currency: event.payment.currency,
        status: event.payment.status,
        description: event.payment.description,
      },
      { onConflict: 'provider_payment_id' }
    );

    if (error) {
      throw new Error(error.message);
    }
  }

  if (!event.subscription) return;

  if (!userId) {
    console.warn(
      `[webhook:${provider}] No local user for subscription ${event.subscription.id}. ` +
        'Recorded the event and skipped the plan change.'
    );
    return;
  }

  const [existing, profile] = await Promise.all([
    db.from('subscriptions').select('plan').eq('user_id', userId).maybeSingle(),
    profileFor(db, userId),
  ]);

  const configured = planIdForProviderPrice(provider, event.subscription.priceId);
  const current =
    existing.data && isPlanId(existing.data.plan)
      ? existing.data.plan
      : (profile?.plan ?? 'free');

  // A status-only event (renewal, cancellation notice) does not carry a price
  // the env map recognises. Keeping the current plan avoids a spurious downgrade
  // while the subscription is still entitled.
  const plan = isEntitled(event.subscription.status) ? (configured ?? current) : 'free';

  const { error: subscriptionError } = await db.from('subscriptions').upsert(
    {
      user_id: userId,
      provider,
      provider_customer_id: event.subscription.customerId,
      provider_subscription_id: event.subscription.id,
      status: event.subscription.status,
      plan,
      price_id: event.subscription.priceId,
      current_period_end: event.subscription.currentPeriodEnd,
      cancel_at_period_end: event.subscription.cancelAtPeriodEnd,
    },
    { onConflict: 'user_id' }
  );

  if (subscriptionError) {
    throw new Error(subscriptionError.message);
  }

  if (profile?.plan !== plan) {
    const { error } = await db.from('profiles').update({ plan }).eq('id', userId);
    if (error) throw new Error(error.message);
  }
}

export async function handleProviderWebhook(
  provider: ProviderId,
  request: Request
): Promise<NextResponse> {
  const adapter = adapterFor(provider);
  if (!adapter) {
    return NextResponse.json({ error: 'Unknown provider' }, { status: 404 });
  }

  const missing = adapter.env.filter((name) => !isSettled(process.env[name]));
  const secret = process.env[adapter.secretEnv];
  if (missing.length > 0 || !secret) {
    console.error(`[webhook:${provider}] Missing configuration: ${missing.join(', ')}`);
    return NextResponse.json(
      {
        error: `${provider} webhooks are disabled until ${missing.join(', ')} ${
          missing.length > 1 ? 'are' : 'is'
        } set.`,
      },
      { status: 503 }
    );
  }

  const rawBody = await request.text();

  let verified = false;
  try {
    verified = await adapter.verify({ rawBody, headers: request.headers, secret });
  } catch (err) {
    console.error(`[webhook:${provider}] Verification threw:`, err);
    verified = false;
  }

  if (!verified) {
    console.warn(`[webhook:${provider}] Invalid signature`);
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let event: NormalizedEvent | null;
  try {
    event = adapter.parse(rawBody, request.headers);
  } catch {
    return NextResponse.json({ error: 'Malformed body' }, { status: 400 });
  }

  if (!event) {
    return NextResponse.json({ received: true, ignored: true });
  }

  const db = createAdminClient();

  let claimed = false;
  try {
    claimed = await claimEvent(db, provider, event.id, event.type, toJson(event));
  } catch (err) {
    console.error(`[webhook:${provider}] Claim failed:`, err);
    return NextResponse.json({ error: 'Could not record event' }, { status: 500 });
  }

  if (!claimed) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  try {
    await applyEvent(db, provider, event);
  } catch (err) {
    await releaseClaim(db, provider, event.id);
    console.error(`[webhook:${provider}] Processing failed:`, err);
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
