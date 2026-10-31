import 'server-only';
import type { Adapter, ProviderId } from './types';
import { polarAdapter } from './polar';
import { dodoAdapter } from './dodopay';
import { lemonSqueezyAdapter } from './lemonsqueezy';
import { paddleAdapter } from './paddle';
import { paypalAdapter } from './paypal';

/**
 * The adapter registry. One entry per provider route under
 * `app/api/webhooks/`. Stripe and Whop keep their own routes because they
 * predate this layer and Stripe needs the SDK to verify.
 */
export const PROVIDER_ADAPTERS: Record<ProviderId, Adapter> = {
  polar: polarAdapter,
  dodopay: dodoAdapter,
  lemonsqueezy: lemonSqueezyAdapter,
  paddle: paddleAdapter,
  paypal: paypalAdapter,
};

export function adapterFor(id: string): Adapter | null {
  return id in PROVIDER_ADAPTERS ? PROVIDER_ADAPTERS[id as ProviderId] : null;
}

export type { Adapter, ProviderId };
