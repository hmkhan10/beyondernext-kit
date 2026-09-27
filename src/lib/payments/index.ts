import 'server-only';
import { resolveProviderSlug } from './config';
import { dodoPayAdapter } from './dodopay';
import { lemonSqueezyAdapter } from './lemonsqueezy';
import { paddleAdapter } from './paddle';
import { paypalAdapter } from './paypal';
import { polarAdapter } from './polar';
import { stripeAdapter } from './stripe';
import { whopAdapter } from './whop';
import type { PaymentAdapter, PaymentProvider } from './types';

export * from './types';
export { applySubscription, attachCustomer, planFromStatus } from './sync';
export {
  PROVIDER_ENV,
  canCheckout,
  canVerifyWebhook,
  resolveProviderSlug,
} from './config';
// Kept exported because Stripe's customer portal is the one thing the billing
// page still reaches for by name.
export { getStripe } from './stripe';

export const PAYMENT_ADAPTERS: Record<PaymentProvider, PaymentAdapter> = {
  stripe: stripeAdapter,
  lemonsqueezy: lemonSqueezyAdapter,
  whop: whopAdapter,
  polar: polarAdapter,
  dodopay: dodoPayAdapter,
  paypal: paypalAdapter,
  paddle: paddleAdapter,
};

/** Adapter for a URL segment like `/api/webhooks/stripe`. */
export function getAdapter(slug: string): PaymentAdapter | null {
  return (PAYMENT_ADAPTERS as Record<string, PaymentAdapter>)[slug] ?? null;
}

/**
 * The adapter this deployment bills through.
 *
 * Returns null when nothing is configured — callers turn that into a clear
 * `?error=no-provider` redirect rather than a stack trace.
 */
export function getActiveAdapter(): PaymentAdapter | null {
  const slug = resolveProviderSlug();
  return slug ? PAYMENT_ADAPTERS[slug] : null;
}
