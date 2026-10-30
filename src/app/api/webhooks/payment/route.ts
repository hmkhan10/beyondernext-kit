import { createHmac, timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { createAdminClient } from '@/lib/supabase/admin';
import { getStripe, stripeEnabled, stripeWebhookSecret } from '@/lib/billing/stripe';
import { isPlanId, PLANS } from '@/lib/billing/plans';
import {
  invoiceMetadataUserId,
  invoiceSubscriptionId,
  profileFor,
  recordInvoicePayment,
  resolveUserId,
  syncSubscription,
} from '@/lib/billing/sync';
import { drainOutbox, queueEmail } from '@/lib/email';
import { formatAmountFromCents } from '@/lib/utils';
import type { Json } from '@/lib/supabase/types';

/**
 * Payment webhook.
 *
 * Two verification paths share one pipeline:
 *
 * 1. A `stripe-signature` header is verified with the Stripe SDK against
 *    STRIPE_WEBHOOK_SECRET, which is the only correct way to check a Stripe
 *    signature. The Stripe side writes subscriptions, payments, plan changes
 *    and queued emails.
 * 2. Any other provider sending `x-signature` is verified with the generic
 *    HMAC check against PAYMENT_WEBHOOK_SECRET and gets the legacy behaviour:
 *    a valid signature upgrades the matching profile.
 *
 * Every accepted event is written to webhook_events first. The unique index on
 * (provider, event_id) is what makes Stripe's retries safe, and the claim row
 * is released again if processing fails so Stripe's redelivery can succeed.
 */

type Db = ReturnType<typeof createAdminClient>;

const GENERIC_EVENTS = new Set([
  'checkout.session.completed',
  'membership.activated',
  'membership.went_active',
  'subscription.activated',
  'payment.succeeded',
  'invoice.paid',
]);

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
    // 23505 is the unique violation on (provider, event_id): a replay.
    if (error.code === '23505') return false;
    console.error('[webhook] Failed to claim event:', error.message);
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
    console.error('[webhook] Failed to release claim:', error.message);
  }
}

/** Customer id across the string and expanded shapes Stripe sends. */
function customerIdOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === 'string' ? value : value.id;
}

async function handleCheckoutSession(db: Db, session: Stripe.Checkout.Session): Promise<void> {
  const hints = {
    metadataUserId: session.metadata?.user_id ?? session.client_reference_id,
    customerId: customerIdOf(session.customer),
    email: session.customer_details?.email ?? session.customer_email,
  };

  if (session.mode === 'subscription') {
    const subscriptionId =
      typeof session.subscription === 'string'
        ? session.subscription
        : session.subscription?.id;

    if (!subscriptionId) {
      console.warn(`[webhook:stripe] Checkout ${session.id} has no subscription id.`);
      return;
    }

    // Fetch the subscription rather than trusting the session snapshot: the
    // session carries an id, not the status, price or period end.
    const subscription = await getStripe().subscriptions.retrieve(subscriptionId);
    await syncSubscription(db, subscription, hints);
    return;
  }

  // One-time payment. There is no subscription to sync, so the payment row and
  // an explicit plan in session metadata are all that get written.
  const userId = await resolveUserId(db, hints);

  await db.from('payments').upsert(
    {
      user_id: userId,
      provider: 'stripe',
      provider_payment_id: typeof session.payment_intent === 'string' ? session.payment_intent : null,
      amount_cents: session.amount_total,
      currency: session.currency ?? 'usd',
      status: 'succeeded',
      description: 'Checkout payment',
    },
    { onConflict: 'provider_payment_id' }
  );

  const plan = session.metadata?.plan;
  if (userId && isPlanId(plan) && plan !== 'free') {
    const { error } = await db.from('profiles').update({ plan }).eq('id', userId);
    if (error) throw new Error(error.message);
  }
}

async function handleInvoice(db: Db, invoice: Stripe.Invoice, paid: boolean): Promise<void> {
  const userId = await resolveUserId(db, {
    subscriptionId: invoiceSubscriptionId(invoice),
    metadataUserId: invoiceMetadataUserId(invoice),
    customerId: customerIdOf(invoice.customer),
    email: invoice.customer_email,
  });

  await recordInvoicePayment(db, invoice, userId, paid ? 'succeeded' : 'failed');

  if (!userId || (paid && invoice.amount_paid <= 0)) return;

  const profile = await profileFor(db, userId);
  const recipient = profile?.email ?? invoice.customer_email;
  if (!recipient) return;

  if (paid) {
    await queueEmail(db, recipient, 'receipt', {
      name: profile?.fullName ?? '',
      amountLabel: formatAmountFromCents(invoice.amount_paid, invoice.currency),
      planName: PLANS[profile?.plan ?? 'pro'].name,
    });
  } else {
    await queueEmail(db, recipient, 'payment_failed', {
      name: profile?.fullName ?? '',
    });
  }

  // Send now instead of waiting for the daily cron. The outbox write already
  // committed, so a failure here costs a delay, not the message.
  try {
    await drainOutbox(db, 5);
  } catch (err) {
    console.warn('[webhook:stripe] Post-queue drain skipped:', err);
  }
}

async function dispatchStripeEvent(db: Db, event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case 'checkout.session.completed': {
      await handleCheckoutSession(db, event.data.object as Stripe.Checkout.Session);
      return;
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      await syncSubscription(db, subscription, {
        metadataUserId: subscription.metadata?.user_id ?? null,
      });
      return;
    }
    case 'invoice.paid': {
      await handleInvoice(db, event.data.object as Stripe.Invoice, true);
      return;
    }
    case 'invoice.payment_failed': {
      await handleInvoice(db, event.data.object as Stripe.Invoice, false);
      return;
    }
    default:
      console.log(`[webhook:stripe] Ignoring event type: ${event.type}`);
  }
}

async function handleStripeRequest(rawBody: string, header: string): Promise<NextResponse> {
  const secret = stripeWebhookSecret();

  if (!stripeEnabled() || !secret) {
    console.error('[webhook:stripe] STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET not configured');
    return NextResponse.json(
      { error: 'Stripe is not configured. Set STRIPE_WEBHOOK_SECRET.' },
      { status: 400 }
    );
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(rawBody, header, secret);
  } catch (err) {
    console.warn(
      '[webhook:stripe] Signature rejected:',
      err instanceof Error ? err.message : String(err)
    );
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const db = createAdminClient();

  try {
    const claimed = await claimEvent(db, 'stripe', event.id, event.type, toJson(event));
    if (!claimed) {
      return NextResponse.json({ received: true, duplicate: true });
    }
  } catch (err) {
    console.error('[webhook:stripe] Claim failed:', err);
    return NextResponse.json({ error: 'Could not record event' }, { status: 500 });
  }

  try {
    await dispatchStripeEvent(db, event);
  } catch (err) {
    // Give the claim back so Stripe's redelivery retries this event instead of
    // being told it was already handled.
    await releaseClaim(db, 'stripe', event.id);
    console.error('[webhook:stripe] Processing failed:', err);
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

function verifyGenericSignature(rawBody: string, signature: string, secret: string): boolean {
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function extractEventType(payload: Record<string, unknown>): string | null {
  const value = payload.type ?? payload.event_type ?? payload.event;
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function extractEmail(payload: Record<string, unknown>): string | null {
  const obj = (payload.data ?? payload.payload ?? payload) as Record<string, unknown>;
  const customer = obj.customer as Record<string, unknown> | undefined;
  const email =
    (customer?.email as string | undefined) ??
    (obj.email as string | undefined) ??
    (obj.customer_email as string | undefined) ??
    null;
  return email ? email.toLowerCase() : null;
}

async function handleGenericRequest(rawBody: string, header: string): Promise<NextResponse> {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;

  if (!secret || !verifyGenericSignature(rawBody, header, secret)) {
    console.warn('[webhook:payment] Missing secret or invalid signature');
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Malformed body' }, { status: 400 });
  }

  const eventType = extractEventType(payload);
  if (!eventType || !GENERIC_EVENTS.has(eventType)) {
    console.log(`[webhook:payment] Ignoring event type: ${eventType ?? 'unknown'}`);
    return NextResponse.json({ received: true, ignored: true });
  }

  const email = extractEmail(payload);
  if (!email) {
    return NextResponse.json({ received: true });
  }

  const db = createAdminClient();
  const eventId =
    typeof payload.id === 'string' && payload.id.length > 0
      ? payload.id
      : createHmac('sha256', 'generic').update(rawBody).digest('hex');

  try {
    const claimed = await claimEvent(db, 'generic', eventId, eventType, toJson(payload));
    if (!claimed) return NextResponse.json({ received: true, duplicate: true });
  } catch (err) {
    console.error('[webhook:payment] Claim failed:', err);
    return NextResponse.json({ error: 'Could not record event' }, { status: 500 });
  }

  try {
    const { data: profile } = await db
      .from('profiles')
      .select('id, plan')
      .eq('email', email)
      .maybeSingle();

    if (!profile) {
      console.warn(`[webhook:payment] No profile found for ${email}`);
      return NextResponse.json({ received: true });
    }

    if (profile.plan === 'free') {
      const { error } = await db.from('profiles').update({ plan: 'pro' }).eq('id', profile.id);
      if (error) throw new Error(error.message);
    }
  } catch (err) {
    await releaseClaim(db, 'generic', eventId);
    console.error('[webhook:payment] Processing failed:', err);
    return NextResponse.json({ error: 'Processing failed' }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

export async function POST(request: Request) {
  const rawBody = await request.text();

  const stripeHeader = request.headers.get('stripe-signature');
  if (stripeHeader) {
    return handleStripeRequest(rawBody, stripeHeader);
  }

  const genericHeader = request.headers.get('x-signature');
  if (genericHeader) {
    return handleGenericRequest(rawBody, genericHeader);
  }

  console.warn('[webhook] No signature header on request');
  return NextResponse.json({ error: 'Missing signature' }, { status: 401 });
}
