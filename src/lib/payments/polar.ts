import 'server-only';
import { canCheckout } from './config';
import { applySubscription, planFromStatus } from './sync';
import { pick, toIso, verifyStandardWebhook } from './standard-webhooks';
import type { CheckoutArgs, PaymentAdapter } from './types';

// Polar uses Standard Webhooks for endpoint secrets generated since
// 8 Sep 2026 (older secrets were a Polar-specific HMAC — rotate one of those
// instead of adding a second verifier here).

const API_BASE = process.env.POLAR_API_BASE ?? 'https://api.polar.sh';

async function handleWebhook(rawBody: string, headers: Headers) {
  const secret = process.env.POLAR_WEBHOOK_SECRET;
  if (!secret) {
    console.error('[polar] POLAR_WEBHOOK_SECRET is not set — rejecting event.');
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

  // Polar emits `checkout.completed` alongside its subscription events. We
  // handle subscription.* only: checkout.completed fires before the first
  // payment clears, and it has no status we'd want to write.
  if (!type.startsWith('subscription.')) {
    console.log(`[polar] Unhandled event: ${type}`);
    return { outcome: 'ok', event: type, applied: false } as const;
  }

  const sub = (body.data ?? body) as Record<string, any>;
  const status = pick(sub, 'status') ?? null;
  const customer = pick(sub, 'customer') ?? {};
  const price = pick(sub, 'price') ?? {};
  const metadata = pick(sub, 'metadata') ?? {};

  const applied = await applySubscription({
    provider: 'polar',
    plan: planFromStatus(status),
    status,
    priceId: pick(price, 'id') ?? null,
    periodEnd: toIso(
      pick(sub, 'current_period_end_at', 'ends_at', 'ends_at_at', 'period_end_at')
    ),
    userId: metadata.userId ?? metadata.user_id ?? null,
    customerId: pick(sub, 'customer_id') ?? pick(customer, 'id') ?? null,
    subscriptionId: pick(sub, 'id') ?? null,
    email: pick(customer, 'email') ?? null,
  });

  return { outcome: 'ok', event: type, applied } as const;
}

/**
 * Hosted checkout session.
 *
 * `customer_email` makes sure the webhook carries the address we can match
 * against `profiles.email`; `metadata.userId` rides along for the events
 * that expose it. Belt and braces, because a paid customer stuck on free
 * is the bug that gets reported at 11pm.
 */
async function createCheckout(args: CheckoutArgs): Promise<string> {
  const token = process.env.POLAR_ACCESS_TOKEN;
  const productId = process.env.POLAR_PRODUCT_ID;
  if (!token || !productId) throw new Error('Polar is not configured.');

  const res = await fetch(`${API_BASE}/v1/checkouts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      products: [productId],
      success_url: args.successUrl,
      cancel_url: args.cancelUrl,
      metadata: { userId: args.userId },
      ...(args.email ? { customer_email: args.email } : {}),
    }),
    cache: 'no-store',
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Polar checkout failed (${res.status}): ${detail.slice(0, 300)}`);
  }

  const json = await res.json();
  const url = json?.url;
  if (typeof url !== 'string' || !url) throw new Error('Polar returned no checkout URL.');
  return url;
}

export const polarAdapter: PaymentAdapter = {
  slug: 'polar',
  label: 'Polar',
  canCheckout: () => canCheckout('polar'),
  process: handleWebhook,
  createCheckout,
};
