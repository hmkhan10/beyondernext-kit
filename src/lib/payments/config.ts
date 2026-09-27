import type { PaymentProvider } from './types';

type EnvSpec = {
  label: string;
  /** Vars required to send someone to a hosted checkout page. */
  checkout: string[];
  /** Vars required to trust an inbound webhook. */
  webhook: string[];
};

/**
 * What each provider needs from the environment.
 *
 * Checkout and webhook are listed separately on purpose: plenty of people
 * wire up checkout first and register the webhook once they have a URL to
 * give the dashboard. Bundling them would make `canCheckout()` lie.
 */
export const PROVIDER_ENV: Record<PaymentProvider, EnvSpec> = {
  stripe: {
    label: 'Stripe',
    checkout: ['STRIPE_SECRET_KEY', 'STRIPE_PRO_PRICE_ID'],
    webhook: ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'],
  },
  lemonsqueezy: {
    label: 'Lemon Squeezy',
    checkout: ['LEMONSQUEEZY_STORE_DOMAIN', 'LEMONSQUEEZY_PRO_VARIANT_ID'],
    webhook: ['LEMONSQUEEZY_WEBHOOK_SECRET'],
  },
  whop: {
    label: 'Whop',
    checkout: ['WHOP_PLAN_ID'],
    // Whop's signing secret is commonly pasted as WHOP_WEBHOOK_KEY in local
    // env files; either name is accepted.
    webhook: ['WHOP_WEBHOOK_SECRET|WHOP_WEBHOOK_KEY'],
  },
  polar: {
    label: 'Polar',
    checkout: ['POLAR_ACCESS_TOKEN', 'POLAR_PRODUCT_ID'],
    webhook: ['POLAR_WEBHOOK_SECRET'],
  },
  dodopay: {
    label: 'DodoPay',
    checkout: ['DODO_PAYMENTS_API_KEY', 'DODO_PAYMENTS_PRODUCT_ID'],
    webhook: ['DODO_PAYMENTS_WEBHOOK_KEY'],
  },
  paypal: {
    label: 'PayPal',
    checkout: ['PAYPAL_CLIENT_ID', 'PAYPAL_CLIENT_SECRET', 'PAYPAL_PLAN_ID'],
    webhook: [
      'PAYPAL_CLIENT_ID',
      'PAYPAL_CLIENT_SECRET',
      'PAYPAL_WEBHOOK_ID',
    ],
  },
  paddle: {
    label: 'Paddle',
    checkout: ['PADDLE_API_KEY', 'PADDLE_PRICE_ID'],
    webhook: ['PADDLE_API_KEY', 'PADDLE_WEBHOOK_SECRET'],
  },
};

/**
 * Auto-detect order when PAYMENT_PROVIDER isn't set: whatever is configured
 * first wins. Stripe first because it is the one the README walks through and
 * the one most people actually start with.
 */
const PROVIDER_ORDER: PaymentProvider[] = [
  'stripe',
  'lemonsqueezy',
  'whop',
  'polar',
  'dodopay',
  'paddle',
  'paypal',
];

function hasAll(vars: string[]): boolean {
  // `A|B` in a spec means "either name counts" — the same secret under two
  // key names, not two secrets you must both provide.
  return vars.every((spec) => spec.split('|').some((name) => Boolean(process.env[name])));
}

export function canCheckout(slug: PaymentProvider): boolean {
  return hasAll(PROVIDER_ENV[slug].checkout);
}

export function canVerifyWebhook(slug: PaymentProvider): boolean {
  return hasAll(PROVIDER_ENV[slug].webhook);
}

/**
 * Which provider this deployment sells through.
 *
 * Explicit beats inferred. If someone sets PAYMENT_PROVIDER=polar they mean
 * it, even if the Stripe keys from a previous experiment are still lying
 * around in the dashboard env.
 */
export function resolveProviderSlug(): PaymentProvider | null {
  const explicit = process.env.PAYMENT_PROVIDER;

  if (explicit) {
    const slug = explicit.trim().toLowerCase() as PaymentProvider;
    if (PROVIDER_ENV[slug]) return slug;
    console.warn(
      `[payments] PAYMENT_PROVIDER="${explicit}" is not one of ` +
        `${Object.keys(PROVIDER_ENV).join(', ')} — falling back to env detection.`
    );
  }

  return PROVIDER_ORDER.find((slug) => canCheckout(slug)) ?? null;
}
