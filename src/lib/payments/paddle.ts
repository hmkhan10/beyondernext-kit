import 'server-only';
import crypto from 'crypto';
import { canCheckout } from './config';
import { applySubscription, planFromStatus } from './sync';
import { pick, toIso } from './standard-webhooks';
import type { CheckoutArgs, PaymentAdapter } from './types';

// Paddle signs differently from everyone else in this folder:
//   Paddle-Signature: ts=<unix seconds>;h1=<hex hmac>
//   signed string    : `${ts}:${rawBody}`
// It's a plain HMAC-SHA256, so it stays local — no verification round trip.

function apiBase(): string {
  return process.env.PADDLE_MODE === 'sandbox'
    ? 'https://sandbox-api.paddle.com'
    : 'https://api.paddle.com';
}

function apiHeaders(): Record<string, string> {
  return {
    Authorization: `Bearer ${process.env.PADDLE_API_KEY}`,
    'Content-Type': 'application/json',
    // Sandbox objects only resolve when this header is present, even on the
    // sandbox host. Harmless on live, but keep it out anyway.
    ...(process.env.PADDLE_MODE === 'sandbox' ? { 'Paddle-Sandbox': 'true' } : {}),
  };
}

function verify(rawBody: string, headers: Headers): boolean {
  const header = headers.get('paddle-signature');
  const secret = process.env.PADDLE_WEBHOOK_SECRET;
  if (!header || !secret) return false;

  const parts: Record<string, string> = {};
  for (const segment of header.split(';')) {
    const eq = segment.indexOf('=');
    if (eq > 0) parts[segment.slice(0, eq).trim()] = segment.slice(eq + 1).trim();
  }

  const ts = Number(parts.ts);
  const h1 = parts.h1;
  if (!Number.isFinite(ts) || !h1) return false;

  // Replay window. Paddle lets you configure it; five minutes is their default.
  if (Math.abs(Math.floor(Date.now() / 1000) - ts) > 300) return false;

  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${ts}:${rawBody}`)
    .digest('hex');

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(h1, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const HANDLED = new Set([
  'subscription.created',
  'subscription.activated',
  'subscription.updated',
  'subscription.canceled',
  'subscription.past_due',
  'subscription.paused',
  'transaction.completed',
]);

async function handleWebhook(rawBody: string, headers: Headers) {
  if (!process.env.PADDLE_WEBHOOK_SECRET) {
    console.error('[paddle] PADDLE_WEBHOOK_SECRET is not set — rejecting event.');
    return { outcome: 'unauthorized', reason: 'not configured' } as const;
  }
  if (!verify(rawBody, headers)) {
    return { outcome: 'unauthorized', reason: 'bad signature' } as const;
  }

  let body: Record<string, any>;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return { outcome: 'unauthorized', reason: 'malformed JSON' } as const;
  }

  const event = typeof body.event_type === 'string' ? body.event_type : null;
  if (!event) return { outcome: 'unauthorized', reason: 'no event type' } as const;

  if (!HANDLED.has(event)) {
    console.log(`[paddle] Unhandled event: ${event}`);
    return { outcome: 'ok', event, applied: false } as const;
  }

  const data = (body.data ?? {}) as Record<string, any>;
  const status =
    pick(data, 'status') ?? (event.startsWith('transaction.') ? 'active' : null);
  const custom = pick(data, 'custom_data') ?? {};

  const applied = await applySubscription({
    provider: 'paddle',
    // A completed transaction with a recurring price is a paid subscription,
    // even though the event is about money rather than the subscription.
    plan: planFromStatus(status),
    status,
    priceId: pick(data, 'price_id') ?? itemPrice(data),
    periodEnd: toIso(
      pick(data, 'ends_at') ?? pick(pick(data, 'billing_cycle'), 'next_billed_at')
    ),
    userId: custom.userId ?? custom.user_id ?? null,
    customerId: pick(data, 'customer_id') ?? null,
    subscriptionId: pick(data, 'subscription_id') ?? null,
    email: pick(pick(data, 'customer'), 'email') ?? null,
  });

  return { outcome: 'ok', event, applied } as const;
}

function itemPrice(data: Record<string, any>): string | null {
  const items = Array.isArray(data.items) ? data.items : [];
  return items[0]?.price_id ?? null;
}

/**
 * Creates (or reuses) a Paddle customer, then a transaction whose hosted
 * checkout starts the subscription.
 *
 * Two calls instead of one because Paddle keys everything on `customer_id`
 * and the id is yours to supply — passing `custom_data.userId` on the
 * transaction is what comes back in the webhook, so it's worth the round trip.
 */
async function createCheckout(args: CheckoutArgs): Promise<string> {
  const apiKey = process.env.PADDLE_API_KEY;
  const priceId = process.env.PADDLE_PRICE_ID;
  if (!apiKey || !priceId) throw new Error('Paddle is not configured.');
  if (!args.email) throw new Error('Paddle checkout needs a signed-in email.');

  let customerId: string | undefined;

  const list = await fetch(
    `${apiBase()}/customers?email=${encodeURIComponent(args.email)}&per_page=100`,
    { headers: apiHeaders(), cache: 'no-store' }
  );
  if (list.ok) {
    const json = await list.json().catch(() => null);
    customerId = json?.data?.[0]?.id;
  }

  if (!customerId) {
    const created = await fetch(`${apiBase()}/customers`, {
      method: 'POST',
      headers: apiHeaders(),
      body: JSON.stringify({ email: args.email, name: args.userId }),
      cache: 'no-store',
    });
    if (!created.ok) {
      const detail = await created.text().catch(() => '');
      throw new Error(`Paddle customer failed (${created.status}): ${detail.slice(0, 300)}`);
    }
    const json = await created.json().catch(() => null);
    customerId = json?.data?.id;
    if (!customerId) throw new Error('Paddle created a customer with no id.');
  }

  const tx = await fetch(`${apiBase()}/transactions`, {
    method: 'POST',
    headers: apiHeaders(),
    body: JSON.stringify({
      items: [{ price_id: priceId, quantity: 1 }],
      customer_id: customerId,
      custom_data: { userId: args.userId },
    }),
    cache: 'no-store',
  });

  if (!tx.ok) {
    const detail = await tx.text().catch(() => '');
    throw new Error(`Paddle checkout failed (${tx.status}): ${detail.slice(0, 300)}`);
  }

  const json = await tx.json().catch(() => null);
  const url = json?.data?.checkout?.url ?? json?.data?.checkout?.effective_url;
  if (typeof url !== 'string' || !url) throw new Error('Paddle returned no checkout URL.');
  return url;
}

export const paddleAdapter: PaymentAdapter = {
  slug: 'paddle',
  label: 'Paddle',
  canCheckout: () => canCheckout('paddle'),
  process: handleWebhook,
  createCheckout,
};
