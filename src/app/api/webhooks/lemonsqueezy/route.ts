import { handleProviderWebhook } from '@/lib/billing/provider-webhook';

/**
 * Lemon Squeezy webhook. Signing secret: LEMONSQUEEZY_WEBHOOK_SECRET.
 */
export async function POST(request: Request) {
  return handleProviderWebhook('lemonsqueezy', request);
}
