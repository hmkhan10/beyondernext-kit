import 'server-only';
import type { Adapter, NormalizedEvent, VerifyInput } from './types';
import { verifyPaddleSignature } from './signatures';
import { isSettled } from '@/lib/env';
import {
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
 * Paddle Billing webhooks.
 *
 * `Paddle-Signature` is `ts=<unix>;h1=<hex>`, and the digest covers `ts:body`.
 * Paddle sends no customer email in the notification, so the checkout has to
 * put the address (and the user id) into `custom_data` for the plan to be
 * granted. Without it the event is recorded and skipped, never guessed.
 */

function parse(rawBody: string): NormalizedEvent | null {
  const payload = asObject(JSON.parse(rawBody));
  if (!payload) return null;

  const type = str(payload.event_type) ?? '';
  const data = asObject(payload.data) ?? {};
  const id = str(payload.event_id) ?? fallbackEventId(rawBody);

  const email = firstStr(payload, ['data.custom_data.email', 'data.customer.email']);
  const userId = firstStr(payload, ['data.custom_data.user_id', 'data.custom_data.userId']);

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
        priceId: firstStr(payload, ['data.items.0.price.id', 'data.items.0.price_id']),
        currentPeriodEnd: isoDate(at(payload, 'data.current_billing_period.ends_at')),
        cancelAtPeriodEnd: str(at(payload, 'data.scheduled_change.action')) === 'cancel',
        customerId: str(data.customer_id),
      },
      payment: null,
    };
  }

  if (type === 'transaction.completed' || type === 'transaction.payment_failed') {
    const transactionId = str(data.id);
    if (!transactionId) return null;

    return {
      id,
      type,
      userId,
      email,
      subscription: null,
      payment: {
        id: transactionId,
        amountCents: centsFromMinor(at(payload, 'data.details.totals.total')),
        currency: (
          firstStr(payload, [
            'data.currency_code',
            'data.details.totals.currency_code',
          ]) ?? 'usd'
        ).toLowerCase(),
        status: type === 'transaction.completed' ? 'succeeded' : 'failed',
        description: `Paddle transaction ${transactionId}`,
      },
    };
  }

  return null;
}

export const paddleAdapter: Adapter = {
  id: 'paddle',
  secretEnv: 'PADDLE_WEBHOOK_SECRET',
  env: ['PADDLE_WEBHOOK_SECRET'],
  enabled() {
    return isSettled(process.env.PADDLE_WEBHOOK_SECRET);
  },
  async verify({ rawBody, headers, secret }: VerifyInput) {
    return verifyPaddleSignature(rawBody, headers.get('paddle-signature'), secret);
  },
  parse,
};
