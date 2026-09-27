import 'server-only';
import Stripe from 'stripe';
import { canCheckout } from './config';
import { applySubscription, attachCustomer } from './sync';
import type {
  CheckoutArgs,
  PaymentAdapter,
  SubscriptionUpdate,
} from './types';

// Imported lazily. Constructing Stripe at module scope means `next build`
// explodes when STRIPE_SECRET_KEY isn't set — the normal state for someone
// who cloned the repo and hasn't done the Stripe step yet.
let stripeClient: Stripe | null = null;

export function getStripe(): Stripe {
  if (!stripeClient) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      throw new Error(
        'STRIPE_SECRET_KEY is not set. Set PAYMENT_PROVIDER if you are billing ' +
          'through a different provider.'
      );
    }
    stripeClient = new Stripe(key, { typescript: true });
  }
  return stripeClient;
}

/**
 * Stripe moved `current_period_end` from Subscription down to SubscriptionItem
 * in the 2025-03-31 API revision. Depending on the version your account is
 * pinned to it lives in one place or the other, so read both.
 */
function getPeriodEnd(subscription: Stripe.Subscription): string | null {
  const item = subscription.items.data[0] as
    | (Stripe.SubscriptionItem & { current_period_end?: number })
    | undefined;
  const seconds =
    item?.current_period_end ??
    (subscription as { current_period_end?: number }).current_period_end;
  return seconds ? new Date(seconds * 1000).toISOString() : null;
}

function toCustomerId(
  customer: string | Stripe.Customer | Stripe.DeletedCustomer | null
): string | null {
  if (!customer) return null;
  return typeof customer === 'string' ? customer : customer.id;
}

function subscriptionUpdate(sub: Stripe.Subscription): SubscriptionUpdate {
  const status = sub.status ?? null;
  return {
    provider: 'stripe',
    // 'incomplete' / 'incomplete_expired' are pre-payment states. Only
    // active and trialing (plus past_due, while Stripe is still retrying)
    // mean the customer has a working subscription.
    plan:
      status && ['active', 'trialing', 'past_due'].includes(status)
        ? 'pro'
        : 'free',
    status,
    priceId: sub.items.data[0]?.price.id ?? null,
    periodEnd: getPeriodEnd(sub),
    userId: sub.metadata?.userId || null,
    customerId: toCustomerId(sub.customer),
    subscriptionId: sub.id,
    // Subscriptions don't carry an email. The caller fills it in from the
    // checkout session when we still have it; otherwise lookup falls through
    // to customer id, which is already attached at that point.
    email: null,
  };
}

async function handleWebhook(rawBody: string, headers: Headers) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = headers.get('stripe-signature');

  if (!secret) {
    console.error('[stripe] STRIPE_WEBHOOK_SECRET is not set — rejecting event.');
    return { outcome: 'unauthorized', reason: 'not configured' } as const;
  }
  if (!signature) {
    return { outcome: 'unauthorized', reason: 'missing signature' } as const;
  }

  let event: Stripe.Event;
  try {
    // Throws if the signature doesn't match — that's the point. Anyone can
    // POST to this URL; only Stripe can produce a valid signature.
    event = getStripe().webhooks.constructEvent(rawBody, signature, secret);
  } catch (err) {
    console.error('[stripe] Signature verification failed:', err);
    return { outcome: 'unauthorized', reason: 'bad signature' } as const;
  }

  let applied = false;

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      const userId = session.client_reference_id;
      const customerId = toCustomerId(session.customer);

      // Order matters: link the customer first, then sync the subscription.
      // The other way around there's no row to find.
      if (customerId && userId) {
        await attachCustomer('stripe', customerId, userId);
      }
      if (typeof session.subscription === 'string') {
        const subscription = await getStripe().subscriptions.retrieve(
          session.subscription
        );
        applied = await applySubscription({
          ...subscriptionUpdate(subscription),
          userId: userId ?? null,
          email:
            session.customer_details?.email ??
            session.customer_email ??
            null,
        });
      }
      break;
    }

    case 'customer.subscription.created':
    case 'customer.subscription.updated':
      applied = await applySubscription(subscriptionUpdate(event.data.object));
      break;

    case 'customer.subscription.deleted': {
      const subscription = event.data.object;
      applied = await applySubscription({
        provider: 'stripe',
        plan: 'free',
        status: 'canceled',
        periodEnd: null,
        customerId: toCustomerId(subscription.customer),
        subscriptionId: subscription.id,
        userId: subscription.metadata?.userId || null,
      });
      break;
    }

    case 'invoice.payment_failed':
    case 'invoice.paid':
      // Intentionally no-op. Stripe fires customer.subscription.updated itself
      // when status changes. Add this if you want dunning emails or an
      // invoice history in the UI.
      break;

    default:
      // Unknown ≠ broken. Swallow it so Stripe doesn't retry for days.
      console.log(`[stripe] Unhandled event type: ${event.type}`);
  }

  return { outcome: 'ok', event: event.type, applied } as const;
}

async function createCheckout(args: CheckoutArgs): Promise<string> {
  const priceId = process.env.STRIPE_PRO_PRICE_ID;
  if (!priceId) throw new Error('STRIPE_PRO_PRICE_ID is not set.');

  const session = await getStripe().checkout.sessions.create({
    mode: 'subscription',
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: args.successUrl,
    cancel_url: args.cancelUrl,
    client_reference_id: args.userId,
    ...(args.email ? { customer_email: args.email } : {}),
    // Duplicated into subscription_data so events fired after
    // checkout.session.completed can still identify the user.
    subscription_data: { metadata: { userId: args.userId } },
    allow_promotion_codes: true,
  });

  if (!session.url) throw new Error('Stripe did not return a checkout URL.');
  return session.url;
}

export const stripeAdapter: PaymentAdapter = {
  slug: 'stripe',
  label: 'Stripe',
  canCheckout: () => canCheckout('stripe'),
  process: handleWebhook,
  createCheckout,
};
