import 'server-only';

/**
 * Payment provider adapters.
 *
 * One interface, one normalised event. A route in `app/api/webhooks/<name>`
 * reads the raw body, asks the adapter to verify it, then hands the parsed
 * event to `handleProviderWebhook`, which is the only place that writes.
 *
 * Adding a provider means one file here, one entry in the registry, one route
 * file, and its signing secret in `.env.example`. Nothing in the write path
 * changes.
 */

export type ProviderId = 'polar' | 'dodopay' | 'lemonsqueezy' | 'paddle' | 'paypal';

export type NormalizedSubscription = {
  /** Provider subscription id. */
  id: string;
  /** Provider status, already mapped to one the schema allows. */
  status: string;
  /** Product, price, variant, or plan id, whichever the provider uses. */
  priceId: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  /** Provider customer id, when the payload carries one. */
  customerId: string | null;
};

export type NormalizedPayment = {
  /** Provider payment, order, or transaction id. */
  id: string;
  amountCents: number | null;
  currency: string;
  status: 'succeeded' | 'failed';
  description: string | null;
};

export type NormalizedEvent = {
  /** Provider event id, or a body hash when the provider sends none. */
  id: string;
  /** Provider event type, as delivered. */
  type: string;
  /** User id the provider was told about, from custom data or metadata. */
  userId: string | null;
  /** Buyer email, when the provider sends one. */
  email: string | null;
  subscription: NormalizedSubscription | null;
  payment: NormalizedPayment | null;
};

export type VerifyInput = {
  rawBody: string;
  headers: Headers;
  secret: string;
};

export type Adapter = {
  id: ProviderId;
  /** Env var that holds this provider's signing secret. */
  secretEnv: string;
  /** Every env var the route needs before it accepts anything. */
  env: readonly string[];
  /** Empty or placeholder secrets keep the route closed. */
  enabled(): boolean;
  /** Verify the request. Returns false on a bad signature, never throws for it. */
  verify(input: VerifyInput): Promise<boolean>;
  /** Read a verified body. Returns null when the event is not about billing. */
  parse(rawBody: string, headers: Headers): NormalizedEvent | null;
};
