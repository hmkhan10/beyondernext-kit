import 'server-only';
import { canCheckout } from './config';
import { applySubscription, planFromStatus } from './sync';
import { pick, toIso, verifyStandardWebhook } from './standard-webhooks';
import type { CheckoutArgs, PaymentAdapter } from './types';

// Whop signs with the Standard Webhooks scheme, but hands you a `ws_...`
// secret instead of `whsec_...` — the verifier tries both key derivations,
// so this adapter just passes the secret through.

const BASE_URL = process.env.WHOP_BASE_URL ?? 'https://whop.com';

/**
 * Whop's webhook body shape has shifted across API revisions (top-level
 * `type`, or an `event` envelope), so read it the same way we read their
 * payload: take whichever of these actually exists.
 */
function eventType(body: Record<string, any>): string | null {
  if (typeof body.type === 'string') return body.type;
  if (typeof body.event === 'string') return body.event;
  if (typeof body.event_type === 'string') return body.event_type;
  if (typeof body.event?.type === 'string') return body.event.type;
  return null;
}

function eventObject(body: Record<string, any>): Record<string, any> {
  const inner = body.data ?? body.payload ?? body.event?.data;
  return inner && typeof inner === 'object' ? inner : body;
}

/**
 * `membership.active` -> `active`, `payment.failed` -> `past_due`.
 *
 * Whop doesn't spell these exactly like Stripe, and we'd rather map once
 * here than have three call sites guessing what `cancel_at_period_end`
 * means for entitlement.
 */
function statusFromEvent(type: string): string | null {
  const value = type.includes('.')
    ? type.slice(type.indexOf('.') + 1)
    : null;
  if (!value) return null;

  switch (value) {
    case 'activated':
    case 'succeeded':
      return 'active';
    case 'payment_failed':
      return 'past_due';
    default:
      return value;
  }
}

async function handleWebhook(rawBody: string, headers: Headers) {
  const secret = process.env.WHOP_WEBHOOK_SECRET ?? process.env.WHOP_WEBHOOK_KEY;
  if (!secret) {
    console.error('[whop] WHOP_WEBHOOK_SECRET is not set — rejecting event.');
    return { outcome: 'unauthorized', reason: 'not configured' } as const;
  }

  const verified = verifyStandardWebhook({
    rawBody,
    secret,
    webhookId: headers.get('webhook-id'),
    timestamp: headers.get('webhook-timestamp'),
    signature: headers.get('webhook-signature'),
  });
  if (!verified) {
    return { outcome: 'unauthorized', reason: 'bad signature' } as const;
  }

  let body: Record<string, any>;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return { outcome: 'unauthorized', reason: 'malformed JSON' } as const;
  }

  const type = eventType(body);
  if (!type) return { outcome: 'unauthorized', reason: 'no event type' } as const;

  // Only these move someone between free and pro. Whop's informational
  // siblings — membership.trial_ending_soon, membership.cancel_at_period_end_changed,
  // payment.pending, payment.authorized — map to a status string like
  // "trial_ending_soon", which planFromStatus() reads as "not active" and
  // would silently downgrade a paying customer mid-renewal. Ignoring them
  // keeps the last real state in place.
  //
  // Refunds are the other half. This is a lifetime purchase: nothing expires
  // on its own, so a refund is the only remaining way the money goes back —
  // and the only remaining reason to drop the profile to free. `refund.*`
  // maps to a status planFromStatus() doesn't recognise as paid, which is
  // exactly what we want here.
  const HANDLED = new Set([
    'membership.activated',
    'membership.deactivated',
    'payment.succeeded',
    'payment.failed',
    'payment.canceled',
    'refund.created',
    'refund.updated',
  ]);

  if (!HANDLED.has(type)) {
    console.log(`[whop] Ignored event: ${type}`);
    return { outcome: 'ok', event: type, applied: false } as const;
  }

  const obj = eventObject(body);
  const metadata = pick(obj, 'metadata') ?? body.metadata ?? {};
  const status = statusFromEvent(type);

  const applied = await applySubscription({
    provider: 'whop',
    plan: status ? planFromStatus(status) : 'free',
    status,
    priceId: pick(obj, 'plan_id') ?? null,
    periodEnd: toIso(pick(obj, 'current_period_end', 'renews_at', 'ends_at')),
    userId: metadata.userId ?? metadata.user_id ?? null,
    customerId: pick(obj, 'customer_id', 'whop_user_id', 'user_id') ?? null,
    subscriptionId: pick(obj, 'membership_id', 'id') ?? null,
    email: pick(obj, 'email') ?? pick(pick(obj, 'customer'), 'email') ?? null,
  });

  return { outcome: 'ok', event: type, applied } as const;
}

/**
 * Checkout link for a Whop plan.
 *
 * With WHOP_API_KEY we create a checkout configuration carrying `metadata.userId`
 * so the webhook can attribute the payment without guessing at emails. Without
 * it (or if the API call fails) we fall back to Whop's static plan URL — a
 * checkout that attributes imperfectly beats a checkout that doesn't exist.
 * Email lookup in `applySubscription` covers the fallback case.
 */
async function createCheckout(args: CheckoutArgs): Promise<string> {
  const planId = process.env.WHOP_PLAN_ID;
  if (!planId) throw new Error('WHOP_PLAN_ID is not set.');
  const fallback = `${BASE_URL}/checkout/${planId}`;

  const apiKey = process.env.WHOP_API_KEY;
  if (!apiKey) return fallback;

  try {
    const res = await fetch('https://api.whop.com/api/v1/checkout_configurations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        plan_id: planId,
        metadata: { userId: args.userId },
        ...(args.email ? { email: args.email } : {}),
      }),
      cache: 'no-store',
    });

    if (!res.ok) {
      console.warn(`[whop] Checkout configuration failed (${res.status}), using plan URL.`);
      return fallback;
    }

    const json = await res.json();
    const path = json?.data?.purchase_url ?? json?.purchase_url;
    if (typeof path === 'string' && path.startsWith('/')) return `${BASE_URL}${path}`;
    if (typeof path === 'string' && path.startsWith('http')) return path;
    return fallback;
  } catch (err) {
    console.warn('[whop] Checkout request failed, using plan URL.', err);
    return fallback;
  }
}

export const whopAdapter: PaymentAdapter = {
  slug: 'whop',
  label: 'Whop',
  canCheckout: () => canCheckout('whop'),
  process: handleWebhook,
  createCheckout,
};
