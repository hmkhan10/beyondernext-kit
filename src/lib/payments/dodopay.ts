import 'server-only';
import { canCheckout } from './config';
import { applySubscription, planFromStatus } from './sync';
import { pick, toIso, verifyStandardWebhook } from './standard-webhooks';
import type { CheckoutArgs, PaymentAdapter } from './types';

// DodoPay follows Standard Webhooks for the signature and ships their own
// `standardwebhooks` verifier, so the only Dodo-specific part is the payload.

function apiBase(): string {
  return (
    process.env.DODO_PAYMENTS_BASE_URL ??
    `https://${process.env.DODO_PAYMENTS_MODE === 'test' ? 'test' : 'live'}.dodopayments.com`
  );
}

/**
 * `subscription.failed` is Dodo's name for a payment that didn't clear.
 * We treat it like Stripe's `past_due` — still inside the retry window, so
 * don't cut the customer off on the first bounce.
 */
function statusFromEvent(type: string, data: Record<string, any>): string | null {
  const explicit = pick(data, 'status');
  if (explicit) return explicit;

  const suffix = type.slice(type.indexOf('.') + 1);
  switch (suffix) {
    case 'created':
    case 'active':
    case 'renewed':
      return 'active';
    case 'failed':
      return 'past_due';
    default:
      return suffix;
  }
}

async function handleWebhook(rawBody: string, headers: Headers) {
  const secret = process.env.DODO_PAYMENTS_WEBHOOK_KEY;
  if (!secret) {
    console.error('[dodo] DODO_PAYMENTS_WEBHOOK_KEY is not set — rejecting event.');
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

  const type = typeof body.type === 'string' ? body.type : null;
  if (!type) return { outcome: 'unauthorized', reason: 'no event type' } as const;

  // Everything Dodo tells us about entitlement arrives as `subscription.*`.
  // `payment.*` and `refund.*` repeat it with less detail.
  if (!type.startsWith('subscription.')) {
    console.log(`[dodo] Unhandled event: ${type}`);
    return { outcome: 'ok', event: type, applied: false } as const;
  }

  const data = (body.data ?? {}) as Record<string, any>;
  const status = statusFromEvent(type, data);
  const metadata = pick(data, 'metadata') ?? {};

  const applied = await applySubscription({
    provider: 'dodopay',
    plan: planFromStatus(status),
    status,
    priceId: pick(data, 'product_id', 'price_id') ?? null,
    // Dodo sends plain dates ("2026-10-01"), which `toIso` normalises.
    periodEnd: toIso(pick(data, 'current_period_end_date', 'renewed_at', 'ends_at')),
    userId: metadata.userId ?? metadata.user_id ?? null,
    customerId: pick(data, 'customer_id') ?? null,
    subscriptionId: pick(data, 'subscription_id', 'id') ?? null,
    email:
      pick(data, 'email') ?? pick(pick(data, 'customer'), 'email') ?? null,
  });

  return { outcome: 'ok', event: type, applied } as const;
}

/**
 * Hosted checkout. `metadata.userId` is what lets the webhook find the right
 * profile row without relying on the buyer typing the same email twice.
 */
async function createCheckout(args: CheckoutArgs): Promise<string> {
  const apiKey = process.env.DODO_PAYMENTS_API_KEY;
  const productId = process.env.DODO_PAYMENTS_PRODUCT_ID;
  if (!apiKey || !productId) throw new Error('DodoPay is not configured.');

  const res = await fetch(`${apiBase()}/checkouts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      product_cart: [{ product_id: productId, quantity: 1 }],
      metadata: { userId: args.userId },
      ...(args.email ? { customer: { email: args.email } } : {}),
      return_url: args.successUrl,
      cancel_url: args.cancelUrl,
    }),
    cache: 'no-store',
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`DodoPay checkout failed (${res.status}): ${detail.slice(0, 300)}`);
  }

  const json = await res.json();
  const url = json?.checkout_url ?? json?.url;
  if (typeof url !== 'string' || !url) {
    throw new Error('DodoPay returned no checkout URL.');
  }
  return url;
}

export const dodoPayAdapter: PaymentAdapter = {
  slug: 'dodopay',
  label: 'DodoPay',
  canCheckout: () => canCheckout('dodopay'),
  process: handleWebhook,
  createCheckout,
};
