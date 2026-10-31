import 'server-only';
import type { ProviderId } from './providers/types';

/**
 * Plan catalogue.
 *
 * Prices live in Stripe, not in the database: the mapping is configuration,
 * and hard coding price ids in SQL means every environment switch needs a
 * migration. Change a plan here and in the Stripe dashboard, nothing else.
 */

export type PlanId = 'free' | 'pro' | 'enterprise';

export type Plan = {
  id: PlanId;
  name: string;
  /** Marketing price. `null` for free. */
  priceMonthlyUsd: number | null;
  features: string[];
  /** Environment variable holding the recurring Stripe price id. */
  stripePriceEnv: string | null;
};

export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: 'free',
    name: 'Free',
    priceMonthlyUsd: 0,
    features: ['Everything in the starter', 'One project', 'Community support'],
    stripePriceEnv: null,
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    priceMonthlyUsd: 19,
    features: ['Unlimited projects', 'Priority support', 'Usage exports'],
    stripePriceEnv: 'STRIPE_PRICE_PRO',
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise',
    priceMonthlyUsd: 99,
    features: ['Team seats', 'SSO', 'Audit log', 'Dedicated support'],
    stripePriceEnv: 'STRIPE_PRICE_ENTERPRISE',
  },
};

export const PLAN_IDS = Object.keys(PLANS) as PlanId[];

export function isPlanId(value: string | null | undefined): value is PlanId {
  return value !== null && value !== undefined && value in PLANS;
}

/** The Stripe price id for a plan, or null when it is not configured yet. */
export function stripePriceIdFor(plan: PlanId): string | null {
  const env = PLANS[plan].stripePriceEnv;
  if (!env) return null;
  const value = process.env[env];
  return value && value.trim() ? value.trim() : null;
}

/** Reverse lookup, used by the webhook to map an incoming price to a plan. */
export function planIdForPriceId(priceId: string): PlanId | null {
  for (const id of PLAN_IDS) {
    if (stripePriceIdFor(id) === priceId) return id;
  }
  return null;
}

/**
 * Product, variant, price, or plan id per provider, read from env.
 *
 * Each provider names the purchased thing differently: Polar and Dodo call it a
 * product, Lemon Squeezy a variant, Paddle a price, PayPal a plan. The mapping
 * stays configuration so a new region or test account is an env change, not a
 * code change.
 */
const PROVIDER_PRICE_ENV: Record<ProviderId, Record<'pro' | 'enterprise', string>> = {
  polar: { pro: 'POLAR_PRODUCT_PRO', enterprise: 'POLAR_PRODUCT_ENTERPRISE' },
  dodopay: { pro: 'DODO_PRODUCT_PRO', enterprise: 'DODO_PRODUCT_ENTERPRISE' },
  lemonsqueezy: {
    pro: 'LEMONSQUEEZY_VARIANT_PRO',
    enterprise: 'LEMONSQUEEZY_VARIANT_ENTERPRISE',
  },
  paddle: { pro: 'PADDLE_PRICE_PRO', enterprise: 'PADDLE_PRICE_ENTERPRISE' },
  paypal: { pro: 'PAYPAL_PLAN_PRO', enterprise: 'PAYPAL_PLAN_ENTERPRISE' },
};

/** Map a provider's product id to a plan, or null when it is not configured. */
export function planIdForProviderPrice(
  provider: ProviderId,
  priceId: string | null | undefined
): PlanId | null {
  if (!priceId) return null;

  const env = PROVIDER_PRICE_ENV[provider];
  for (const plan of ['pro', 'enterprise'] as const) {
    const configured = process.env[env[plan]];
    if (configured && configured.trim() === priceId.trim()) return plan;
  }
  return null;
}

/** True when every paid plan has a price id, so checkouts can be created. */
export function billingConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY) && stripePriceIdFor('pro') !== null;
}
