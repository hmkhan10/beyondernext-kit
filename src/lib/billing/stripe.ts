import 'server-only';
import Stripe from 'stripe';

/**
 * Lazily constructed Stripe client.
 *
 * Importing this module never throws, so pages that only want to know whether
 * billing is on can import `stripeEnabled()` freely. `getStripe()` throws with
 * a setup message, which the error boundary turns into the "Setup required"
 * card.
 */

export function stripeEnabled(): boolean {
  const key = process.env.STRIPE_SECRET_KEY;
  return Boolean(key && key.trim() && !key.includes('sk_test_...'));
}

let cached: Stripe | null = null;

export function getStripe(): Stripe {
  if (cached) return cached;

  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !key.trim() || key.includes('sk_test_...')) {
    throw new Error(
      'STRIPE_SECRET_KEY is missing or still a placeholder. ' +
        'Copy .env.example to .env.local and fill the Stripe block.'
    );
  }

  cached = new Stripe(key, {
    // Pinning nothing here means every environment uses its account default
    // API version, which is what the Stripe dashboard shows you.
    appInfo: {
      name: process.env.NEXT_PUBLIC_SITE_NAME?.trim() || 'nextjs-saas-kit',
      version: '1.0.0',
    },
  });

  return cached;
}

/** The webhook secret, or null when the route should answer without work. */
export function stripeWebhookSecret(): string | null {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  return secret && secret.trim() && !secret.includes('whsec_...') ? secret.trim() : null;
}

/**
 * The origin Stripe should return the customer to. Read from the request when
 * available so preview deployments and local tunnels both work.
 */
export function billingReturnUrl(origin: string | null): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  const base =
    (configured && configured.trim() ? configured.trim().replace(/\/$/, '') : null) ??
    origin ??
    'http://localhost:3000';
  return base;
}
