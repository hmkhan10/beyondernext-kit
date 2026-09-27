import 'server-only';
import { canCheckout } from './config';
import { applySubscription, planFromStatus } from './sync';
import { pick, toIso } from './standard-webhooks';
import type { CheckoutArgs, PaymentAdapter } from './types';

// PayPal is the one provider here that cannot verify a webhook with a local
// HMAC: their signature is an ECDSA signature over a certificate chain, and
// the only supported check is an API round trip to
// /v1/notifications/verify-webhook-signature. That means an extra network
// call per event and a dependency on PayPal being up — the price of not
// rolling your own X.509 chain parser.

function apiBase(): string {
  const mode = process.env.PAYPAL_MODE === 'live' ? 'live' : 'sandbox';
  return `https://api-m.${mode}.paypal.com`;
}

let cachedToken: { value: string; expiresAt: number } | null = null;

/** Client-credentials token, cached until shortly before it expires. */
async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) {
    return cachedToken.value;
  }

  const clientId = process.env.PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!clientId || !secret) throw new Error('PayPal credentials are not set.');

  const res = await fetch(`${apiBase()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${clientId}:${secret}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    cache: 'no-store',
  });

  if (!res.ok) {
    throw new Error(`PayPal auth failed (${res.status}).`);
  }

  const json = await res.json();
  cachedToken = {
    value: json.access_token,
    // expires_in is seconds; subtract a minute so we never race the expiry.
    expiresAt: Date.now() + Math.max(60, Number(json.expires_in ?? 3600) - 60) * 1000,
  };
  return cachedToken.value;
}

/**
 * Delegated verification. Returns false on any failure — a PayPal API hiccup
 * looks identical to a forged request from our side, which is the correct
 * conservative answer for something that grants access.
 */
async function verify(rawBody: string, headers: Headers): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  if (!webhookId) return false;

  const header = (name: string) => headers.get(name);

  try {
    const token = await getAccessToken();
    const res = await fetch(`${apiBase()}/v1/notifications/verify-webhook-signature`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        auth_algo: header('paypal-auth-algo'),
        cert_url: header('paypal-cert-url'),
        transmission_id: header('paypal-transmission-id'),
        transmission_sig: header('paypal-transmission-sig'),
        transmission_time: header('paypal-transmission-time'),
        webhook_id: webhookId,
        webhook_event: JSON.parse(rawBody),
      }),
      cache: 'no-store',
    });

    if (!res.ok) return false;
    const json = await res.json();
    return json.verification_status === 'SUCCESS';
  } catch (err) {
    console.error('[paypal] Verification request failed:', err);
    return false;
  }
}

const HANDLED = new Set([
  'BILLING.SUBSCRIPTION.ACTIVATED',
  'BILLING.SUBSCRIPTION.CREATED',
  'BILLING.SUBSCRIPTION.UPDATED',
  'BILLING.SUBSCRIPTION.CANCELLED',
  'BILLING.SUBSCRIPTION.EXPIRED',
  'BILLING.SUBSCRIPTION.SUSPENDED',
  'BILLING.SUBSCRIPTION.PAYMENT.FAILED',
]);

async function handleWebhook(rawBody: string, headers: Headers) {
  if (!process.env.PAYPAL_WEBHOOK_ID) {
    console.error('[paypal] PAYPAL_WEBHOOK_ID is not set — rejecting event.');
    return { outcome: 'unauthorized', reason: 'not configured' } as const;
  }

  if (!(await verify(rawBody, headers))) {
    return { outcome: 'unauthorized', reason: 'bad signature' } as const;
  }

  let body: Record<string, any>;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return { outcome: 'unauthorized', reason: 'malformed JSON' } as const;
  }

  const type = typeof body.event_type === 'string' ? body.event_type : null;
  if (!type) return { outcome: 'unauthorized', reason: 'no event type' } as const;

  if (!HANDLED.has(type)) {
    console.log(`[paypal] Unhandled event: ${type}`);
    return { outcome: 'ok', event: type, applied: false } as const;
  }

  const resource = (body.resource ?? {}) as Record<string, any>;
  const status = pick(resource, 'status') ?? null;

  const applied = await applySubscription({
    provider: 'paypal',
    plan: planFromStatus(status),
    status,
    priceId: pick(resource, 'plan_id') ?? null,
    periodEnd: toIso(
      pick(pick(resource, 'billing_info'), 'next_billing_time') ??
        pick(resource, 'next_billing_time')
    ),
    // `custom_id` is set by createCheckout; it's the only stable link back
    // to your users, since PayPal ids and emails are both theirs, not yours.
    userId: pick(resource, 'custom_id', 'custom') ?? null,
    customerId: pick(pick(resource, 'subscriber'), 'payer_id') ?? null,
    subscriptionId: pick(resource, 'id') ?? null,
    email: pick(pick(resource, 'subscriber'), 'email_address') ?? null,
  });

  return { outcome: 'ok', event: type, applied } as const;
}

/**
 * Creates a PayPal billing subscription and returns the approval URL.
 *
 * Requires a billing plan you made in the PayPal dashboard
 * (Products -> Subscriptions -> Plans) with PAYPAL_PLAN_ID pointing at it.
 * PayPal hosts the approval screen; we never see the funding instrument.
 */
async function createCheckout(args: CheckoutArgs): Promise<string> {
  const planId = process.env.PAYPAL_PLAN_ID;
  if (!planId) throw new Error('PAYPAL_PLAN_ID is not set.');

  const token = await getAccessToken();
  const res = await fetch(`${apiBase()}/v1/billing/subscriptions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      plan_id: planId,
      custom_id: args.userId,
      application_context: {
        return_url: args.successUrl,
        cancel_url: args.cancelUrl,
        user_action: 'PAY_NOW',
        ...(args.email ? { customer_email: args.email } : {}),
      },
    }),
    cache: 'no-store',
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`PayPal subscription failed (${res.status}): ${detail.slice(0, 300)}`);
  }

  const json = await res.json();
  const approve = (json.links ?? []).find(
    (link: { rel?: string; href?: string }) => link.rel === 'approve'
  );
  if (!approve?.href) throw new Error('PayPal returned no approval link.');
  return approve.href;
}

export const paypalAdapter: PaymentAdapter = {
  slug: 'paypal',
  label: 'PayPal',
  canCheckout: () => canCheckout('paypal'),
  process: handleWebhook,
  createCheckout,
};
