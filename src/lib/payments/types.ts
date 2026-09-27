// Shared contract every payment adapter implements.
//
// The point of this file: adding a provider should mean adding one file under
// src/lib/payments/, not editing the webhook route, the checkout action, and
// the entitlement check again.

export const PAYMENT_PROVIDERS = [
  'stripe',
  'lemonsqueezy',
  'whop',
  'polar',
  'dodopay',
  'paypal',
  'paddle',
] as const;

export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number];

export function isPaymentProvider(value: string): value is PaymentProvider {
  return (PAYMENT_PROVIDERS as readonly string[]).includes(value);
}

/** Everything a provider needs in order to send someone to a payment page. */
export type CheckoutArgs = {
  /** Your user id. Carried to the webhook when the provider supports custom data. */
  userId: string;
  email?: string;
  successUrl: string;
  cancelUrl: string;
};

/**
 * One webhook delivery, normalised.
 *
 * Adapters translate whatever their vendor sends into this. Nothing downstream
 * — sync, billing, the UI — ever sees a vendor payload.
 */
export type SubscriptionUpdate = {
  provider: PaymentProvider;
  plan: 'free' | 'pro';
  status: string | null;
  priceId?: string | null;
  /** ISO timestamp. Null means "no known expiry" (lifetime grant, or unknown). */
  periodEnd?: string | null;
  userId?: string | null;
  customerId?: string | null;
  subscriptionId?: string | null;
  email?: string | null;
};

export type WebhookResult =
  /** Signature missing, wrong secret, or the provider isn't configured. */
  | { outcome: 'unauthorized'; reason?: string }
  /** Verified. `applied` is false when we matched no profile row — worth a log line. */
  | { outcome: 'ok'; event: string; applied: boolean };

export type PaymentAdapter = {
  slug: PaymentProvider;
  label: string;
  /** True when every env var this adapter's checkout needs is present. */
  canCheckout(): boolean;
  /** Verify the signature, then apply. Never throws for "we don't handle this event". */
  process(rawBody: string, headers: Headers): Promise<WebhookResult>;
  /** Hosted checkout URL. Redirect the browser here; you never touch card data. */
  createCheckout(args: CheckoutArgs): Promise<string>;
};
