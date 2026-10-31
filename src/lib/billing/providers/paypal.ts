import 'server-only';
import type { Adapter, NormalizedEvent, VerifyInput } from './types';
import {
  asObject,
  at,
  centsFromDecimal,
  fallbackEventId,
  firstStr,
  isoDate,
  str,
} from './parse';
import { normalizeStatus } from './status';
import { isSettled } from '@/lib/env';

/**
 * PayPal webhooks.
 *
 * PayPal does not sign with a local HMAC. It asks you to forward the delivery
 * headers and the event to `/v1/notifications/verify-webhook-signature` with an
 * OAuth token, and answers `verification_status: SUCCESS`. That means the route
 * needs PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET, and PAYPAL_WEBHOOK_ID, and it
 * fails closed when any of them is missing.
 *
 * Email arrives from the payer or subscriber object, and the merchant's own
 * reference from `custom_id` (subscriptions) or `custom` (payments).
 */

const PAYMENT_EVENTS = new Set([
  'PAYMENT.SALE.COMPLETED',
  'PAYMENT.SALE.DENIED',
  'PAYMENT.SALE.REFUNDED',
  'PAYMENT.CAPTURE.COMPLETED',
  'PAYMENT.CAPTURE.DENIED',
  'PAYMENT.CAPTURE.REFUNDED',
]);

const FAILED_EVENTS = new Set([
  'PAYMENT.SALE.DENIED',
  'PAYMENT.SALE.REFUNDED',
  'PAYMENT.CAPTURE.DENIED',
  'PAYMENT.CAPTURE.REFUNDED',
  'BILLING.SUBSCRIPTION.PAYMENT.FAILED',
]);

function apiBase(): string {
  const explicit = process.env.PAYPAL_API_BASE?.trim();
  if (explicit) return explicit.replace(/\/$/, '');
  return process.env.PAYPAL_ENV?.trim().toLowerCase() === 'live'
    ? 'https://api-m.paypal.com'
    : 'https://api-m.sandbox.paypal.com';
}

function credentials(): { id: string; secret: string } | null {
  const id = process.env.PAYPAL_CLIENT_ID?.trim();
  const secret = process.env.PAYPAL_CLIENT_SECRET?.trim();
  return id && secret ? { id, secret } : null;
}

let cachedToken: { value: string; expiresAt: number } | null = null;

async function accessToken(): Promise<string | null> {
  const creds = credentials();
  if (!creds) return null;

  if (cachedToken && cachedToken.expiresAt > Date.now() + 30_000) {
    return cachedToken.value;
  }

  const basic = Buffer.from(`${creds.id}:${creds.secret}`).toString('base64');
  const response = await fetch(`${apiBase()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    cache: 'no-store',
  });

  if (!response.ok) return null;

  const body = (await response.json()) as {
    access_token?: string;
    expires_in?: number;
  };
  if (!body.access_token) return null;

  cachedToken = {
    value: body.access_token,
    expiresAt: Date.now() + (body.expires_in ?? 300) * 1000,
  };
  return cachedToken.value;
}

async function verify({ rawBody, headers }: VerifyInput): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID?.trim();
  const token = await accessToken();
  if (!webhookId || !token) return false;

  const transmissionId = headers.get('paypal-transmission-id');
  const transmissionTime = headers.get('paypal-transmission-time');
  const certUrl = headers.get('paypal-cert-url');
  const authAlgo = headers.get('paypal-auth-algo');
  const transmissionSig = headers.get('paypal-transmission-sig');

  if (!transmissionId || !transmissionTime || !certUrl || !authAlgo || !transmissionSig) {
    return false;
  }

  let event: unknown;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return false;
  }

  const response = await fetch(`${apiBase()}/v1/notifications/verify-webhook-signature`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      transmission_id: transmissionId,
      transmission_time: transmissionTime,
      cert_url: certUrl,
      auth_algo: authAlgo,
      transmission_sig: transmissionSig,
      webhook_id: webhookId,
      webhook_event: event,
    }),
    cache: 'no-store',
  });

  if (!response.ok) return false;

  const result = (await response.json()) as { verification_status?: string };
  return result.verification_status === 'SUCCESS';
}

function parse(rawBody: string): NormalizedEvent | null {
  const payload = asObject(JSON.parse(rawBody));
  if (!payload) return null;

  const type = str(payload.event_type) ?? '';
  const resource = asObject(payload.resource) ?? {};
  const id = str(payload.id) ?? fallbackEventId(rawBody);

  const email = firstStr(payload, [
    'resource.payer.email_address',
    'resource.subscriber.email_address',
    'resource.payer_info.email',
    'resource.payment_source.paypal.email_address',
  ]);
  const userId = firstStr(payload, ['resource.custom_id', 'resource.custom']);

  if (type.startsWith('BILLING.SUBSCRIPTION.')) {
    const subscriptionId = str(resource.id);
    if (!subscriptionId) return null;

    return {
      id,
      type,
      userId,
      email,
      subscription: {
        id: subscriptionId,
        status: normalizeStatus(str(resource.status)),
        priceId: str(resource.plan_id),
        currentPeriodEnd: isoDate(
          at(payload, 'resource.billing_info.next_billing_time')
        ),
        cancelAtPeriodEnd: false,
        customerId: firstStr(payload, ['resource.subscriber.payer_id']),
      },
      payment: null,
    };
  }

  if (PAYMENT_EVENTS.has(type)) {
    const paymentId = str(resource.id);
    if (!paymentId) return null;

    return {
      id,
      type,
      userId,
      email,
      subscription: null,
      payment: {
        id: paymentId,
        amountCents: centsFromDecimal(
          at(payload, 'resource.amount.value') ?? at(payload, 'resource.amount.total')
        ),
        currency: (
          firstStr(payload, [
            'resource.amount.currency_code',
            'resource.amount.currency',
          ]) ?? 'usd'
        ).toLowerCase(),
        status: FAILED_EVENTS.has(type) ? 'failed' : 'succeeded',
        description: `PayPal ${type}`,
      },
    };
  }

  return null;
}

export const paypalAdapter: Adapter = {
  id: 'paypal',
  secretEnv: 'PAYPAL_WEBHOOK_ID',
  env: ['PAYPAL_WEBHOOK_ID', 'PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET'],
  enabled() {
    return (
      isSettled(process.env.PAYPAL_WEBHOOK_ID) &&
      isSettled(process.env.PAYPAL_CLIENT_ID) &&
      isSettled(process.env.PAYPAL_CLIENT_SECRET)
    );
  },
  verify,
  parse,
};
