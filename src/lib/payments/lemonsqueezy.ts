import 'server-only';
import crypto from 'crypto';
import { canCheckout } from './config';
import { applySubscription, planFromStatus } from './sync';
import { pick, toIso } from './standard-webhooks';
import type { CheckoutArgs, PaymentAdapter } from './types';

// Lemon Squeezy is hand-rolled instead of pulling in their SDK. All we need
// is signature verification and a checkout URL — two functions, ~20 lines.

/**
 * Signs the raw body with HMAC-SHA256 using the endpoint's signing secret.
 * Header: `x-signature`, value hex.
 *
 * Get it: Webhooks -> your endpoint -> Signing secret.
 * Returns false rather than throwing so the dispatcher can send a 401.
 */
function verifySignature(rawBody: string, headers: Headers): boolean {
  const signature = headers.get('x-signature');
  const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
  if (!signature || !secret) return false;

  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  // timingSafeEqual throws when lengths differ, so compare those first.
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

type LemonSqueezyPayload = {
  meta?: {
    event_name?: string;
    /** Shipped under either name depending on API revision. Costs nothing to check both. */
    custom?: Record<string, string>;
    custom_data?: Record<string, string>;
  };
  data?: { id?: string; attributes?: Record<string, any> };
};

/**
 * Builds a hosted Lemon Squeezy checkout URL.
 *
 * They host the page, take the card, and call your webhook. You never touch
 * card data, which keeps you out of most of PCI scope.
 */
function checkoutUrl(args: CheckoutArgs): string {
  const domain = process.env.LEMONSQUEEZY_STORE_DOMAIN;
  const variantId = process.env.LEMONSQUEEZY_PRO_VARIANT_ID;
  if (!domain || !variantId) throw new Error('Lemon Squeezy is not configured.');

  const url = new URL(`https://${domain}.lemonsqueezy.com/checkout/buy/${variantId}`);
  url.searchParams.set('checkout[custom][userId]', args.userId);
  if (args.email) url.searchParams.set('checkout[email]', args.email);
  return url.toString();
}

async function handleWebhook(rawBody: string, headers: Headers) {
  if (!process.env.LEMONSQUEEZY_WEBHOOK_SECRET) {
    console.error('[ls] LEMONSQUEEZY_WEBHOOK_SECRET is not set — rejecting event.');
    return { outcome: 'unauthorized', reason: 'not configured' } as const;
  }
  if (!verifySignature(rawBody, headers)) {
    return { outcome: 'unauthorized', reason: 'bad signature' } as const;
  }

  let payload: LemonSqueezyPayload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return { outcome: 'unauthorized', reason: 'malformed JSON' } as const;
  }

  const event = payload.meta?.event_name;
  if (!event) return { outcome: 'unauthorized', reason: 'no event name' } as const;

  if (!HANDLED.has(event)) {
    // Orders, license activations, refunds — none of them change entitlement.
    console.log(`[ls] Unhandled event: ${event}`);
    return { outcome: 'ok', event, applied: false } as const;
  }

  const attributes = payload.data?.attributes ?? {};
  const status = pick(attributes, 'status') ?? null;
  const renewsAt = pick(attributes, 'renews_at', 'ends_at');

  const applied = await applySubscription({
    provider: 'lemonsqueezy',
    plan: planFromStatus(status === 'on_trial' ? 'active' : status),
    status,
    priceId: attributes.variant_id ? String(attributes.variant_id) : null,
    periodEnd: toIso(renewsAt),
    userId: pick(payload.meta, 'custom', 'custom_data')?.userId ?? null,
    // LS doesn't know your internal user id unless you pass it at checkout.
    // Email is the pragmatic second shot — same person, one string match.
    email: pick(attributes, 'customer_email') ?? null,
    subscriptionId: payload.data?.id ?? null,
    customerId: payload.data?.id ?? null,
  });

  return { outcome: 'ok', event, applied } as const;
}

const HANDLED = new Set([
  'subscription_created',
  'subscription_updated',
  'subscription_payment_success',
  'subscription_payment_failed',
  'subscription_cancelled',
  'subscription_expired',
  'subscription_paused',
  'subscription_resumed',
]);

export const lemonSqueezyAdapter: PaymentAdapter = {
  slug: 'lemonsqueezy',
  label: 'Lemon Squeezy',
  canCheckout: () => canCheckout('lemonsqueezy'),
  process: handleWebhook,
  createCheckout: async (args) => checkoutUrl(args),
};
