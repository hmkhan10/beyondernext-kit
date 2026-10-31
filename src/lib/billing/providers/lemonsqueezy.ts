import 'server-only';
import type { Adapter, NormalizedEvent, VerifyInput } from './types';
import { verifyHexBodySignature } from './signatures';
import { isSettled } from '@/lib/env';
import {
  asBool,
  asObject,
  at,
  centsFromMinor,
  fallbackEventId,
  firstStr,
  isoDate,
  str,
} from './parse';
import { normalizeStatus } from './status';

/**
 * Lemon Squeezy webhooks.
 *
 * The body is JSON:API, so everything interesting sits under `data.attributes`
 * and the event name under `meta.event_name`. The signature is a hex HMAC-SHA256
 * of the raw body in `X-Signature`.
 *
 * Lemon Squeezy sends no per-delivery event id, so the body hash is used. A
 * retry repeats the body byte for byte and therefore deduplicates.
 */

const PAYMENT_EVENTS = new Set(['order_created', 'order_refunded']);

function parse(rawBody: string): NormalizedEvent | null {
  const payload = asObject(JSON.parse(rawBody));
  if (!payload) return null;

  const meta = asObject(payload.meta) ?? {};
  const data = asObject(payload.data) ?? {};
  const attributes = asObject(data.attributes) ?? {};

  const type = str(meta.event_name) ?? '';
  const id = fallbackEventId(rawBody);

  const email = firstStr(payload, ['data.attributes.user_email', 'data.attributes.email']);
  const userId = firstStr(payload, ['meta.custom_data.user_id', 'meta.custom_data.userId']);
  const customerId = firstStr(payload, ['data.attributes.customer_id']);
  const priceId = firstStr(payload, [
    'data.attributes.variant_id',
    'data.attributes.product_id',
  ]);

  if (type.startsWith('subscription_')) {
    const subscriptionId = str(data.id);
    if (!subscriptionId) return null;

    return {
      id,
      type,
      userId,
      email,
      subscription: {
        id: subscriptionId,
        status: normalizeStatus(str(attributes.status)),
        priceId,
        currentPeriodEnd: isoDate(
          at(payload, 'data.attributes.renews_at') ?? at(payload, 'data.attributes.ends_at')
        ),
        cancelAtPeriodEnd: asBool(at(payload, 'data.attributes.cancelled')),
        customerId,
      },
      payment: null,
    };
  }

  if (PAYMENT_EVENTS.has(type)) {
    const orderId = str(data.id);
    if (!orderId) return null;

    const status = (str(attributes.status) ?? '').toLowerCase();

    return {
      id,
      type,
      userId,
      email,
      subscription: null,
      payment: {
        id: orderId,
        amountCents: centsFromMinor(at(payload, 'data.attributes.total')),
        currency: (firstStr(payload, ['data.attributes.currency']) ?? 'usd').toLowerCase(),
        status: type === 'order_refunded' || status === 'refunded' ? 'failed' : 'succeeded',
        description: `Lemon Squeezy order ${orderId}`,
      },
    };
  }

  return null;
}

export const lemonSqueezyAdapter: Adapter = {
  id: 'lemonsqueezy',
  secretEnv: 'LEMONSQUEEZY_WEBHOOK_SECRET',
  env: ['LEMONSQUEEZY_WEBHOOK_SECRET'],
  enabled() {
    return isSettled(process.env.LEMONSQUEEZY_WEBHOOK_SECRET);
  },
  async verify({ rawBody, headers, secret }: VerifyInput) {
    return verifyHexBodySignature(rawBody, headers.get('x-signature'), secret);
  },
  parse,
};
