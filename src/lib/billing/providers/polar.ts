import 'server-only';
import type { Adapter, NormalizedEvent, VerifyInput } from './types';
import { verifyStandardWebhooks } from './signatures';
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
 * Polar webhooks.
 *
 * Deliveries use the Standard Webhooks headers (`webhook-id`, `webhook-timestamp`,
 * `webhook-signature`) and a `whsec_` secret. Secrets created before September
 * 2026 sign with a legacy key derivation, so both are accepted.
 *
 * Subscription events carry the customer object inline. Orders carry the
 * amount in minor units and the customer the same way.
 */

function eventId(headers: Headers, rawBody: string, fallback: string | null): string {
  return headers.get('webhook-id') ?? fallback ?? fallbackEventId(rawBody);
}

function parse(rawBody: string, headers: Headers): NormalizedEvent | null {
  const payload = asObject(JSON.parse(rawBody));
  if (!payload) return null;

  const type = str(payload.type) ?? '';
  const data = asObject(payload.data) ?? payload;
  const id = eventId(headers, rawBody, str(data.id));

  const email = firstStr(payload, [
    'data.customer.email',
    'data.customer_email',
    'customer.email',
    'data.user.email',
  ]);
  const userId = firstStr(payload, [
    'data.metadata.user_id',
    'data.metadata.userId',
    'data.customer.metadata.user_id',
  ]);

  if (type.startsWith('subscription.')) {
    const subscriptionId = str(data.id);
    if (!subscriptionId) return null;

    return {
      id,
      type,
      userId,
      email,
      subscription: {
        id: subscriptionId,
        status: normalizeStatus(str(data.status)),
        priceId: firstStr(payload, ['data.price_id', 'data.product_id']),
        currentPeriodEnd: isoDate(
          at(payload, 'data.current_period_end') ?? at(payload, 'data.ends_at')
        ),
        cancelAtPeriodEnd: asBool(at(payload, 'data.cancel_at_period_end')),
        customerId: firstStr(payload, ['data.customer_id', 'data.customer.id']),
      },
      payment: null,
    };
  }

  if (type === 'order.paid') {
    const orderId = str(data.id);
    if (!orderId) return null;

    return {
      id,
      type,
      userId,
      email,
      subscription: null,
      payment: {
        id: orderId,
        amountCents: centsFromMinor(
          at(payload, 'data.total_amount') ?? at(payload, 'data.net_amount')
        ),
        currency: (firstStr(payload, ['data.currency']) ?? 'usd').toLowerCase(),
        status: 'succeeded',
        description: `Polar order ${orderId}`,
      },
    };
  }

  return null;
}

export const polarAdapter: Adapter = {
  id: 'polar',
  secretEnv: 'POLAR_WEBHOOK_SECRET',
  env: ['POLAR_WEBHOOK_SECRET'],
  enabled() {
    return isSettled(process.env.POLAR_WEBHOOK_SECRET);
  },
  async verify({ rawBody, headers, secret }: VerifyInput) {
    return verifyStandardWebhooks({ rawBody, headers, secret }, { allowLegacyPolar: true });
  },
  parse,
};
