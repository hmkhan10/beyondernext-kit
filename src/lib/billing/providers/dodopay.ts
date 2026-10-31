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
 * DodoPayments webhooks.
 *
 * Same Standard Webhooks envelope as Polar, with a `whsec_` secret. The body is
 * `{ type, data }`, and the data object holds `customer.email` and the amount in
 * minor units.
 */

function parse(rawBody: string, headers: Headers): NormalizedEvent | null {
  const payload = asObject(JSON.parse(rawBody));
  if (!payload) return null;

  const type = str(payload.type) ?? '';
  const data = asObject(payload.data) ?? payload;
  const id = headers.get('webhook-id') ?? str(payload.id) ?? fallbackEventId(rawBody);

  const email = firstStr(payload, [
    'data.customer.email',
    'data.customer_email',
    'data.email',
    'customer.email',
  ]);
  const userId = firstStr(payload, ['data.metadata.user_id', 'data.metadata.userId']);

  if (type.startsWith('subscription.')) {
    const subscriptionId = firstStr(payload, ['data.subscription_id', 'data.id']);
    if (!subscriptionId) return null;

    return {
      id,
      type,
      userId,
      email,
      subscription: {
        id: subscriptionId,
        status: normalizeStatus(str(data.status) ?? type.replace('subscription.', '')),
        priceId: firstStr(payload, ['data.product_id', 'data.price_id']),
        currentPeriodEnd: isoDate(
          at(payload, 'data.next_billing_date') ?? at(payload, 'data.current_period_end')
        ),
        cancelAtPeriodEnd: asBool(at(payload, 'data.cancel_at_next_billing_date')),
        customerId: firstStr(payload, ['data.customer.customer_id', 'data.customer_id']),
      },
      payment: null,
    };
  }

  if (type.startsWith('payment.')) {
    const paymentId = firstStr(payload, ['data.payment_id', 'data.id']);
    if (!paymentId) return null;

    return {
      id,
      type,
      userId,
      email,
      subscription: null,
      payment: {
        id: paymentId,
        amountCents: centsFromMinor(
          at(payload, 'data.total_amount') ?? at(payload, 'data.amount')
        ),
        currency: (firstStr(payload, ['data.currency']) ?? 'usd').toLowerCase(),
        status: type.includes('failed') ? 'failed' : 'succeeded',
        description: `DodoPayments payment ${paymentId}`,
      },
    };
  }

  return null;
}

export const dodoAdapter: Adapter = {
  id: 'dodopay',
  secretEnv: 'DODO_WEBHOOK_SECRET',
  env: ['DODO_WEBHOOK_SECRET'],
  enabled() {
    return isSettled(process.env.DODO_WEBHOOK_SECRET);
  },
  async verify({ rawBody, headers, secret }: VerifyInput) {
    return verifyStandardWebhooks({ rawBody, headers, secret });
  },
  parse,
};
