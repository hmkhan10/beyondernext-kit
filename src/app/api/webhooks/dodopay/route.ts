import { handleProviderWebhook } from '@/lib/billing/provider-webhook';

/**
 * Dodo Payments webhook. Signing secret: DODO_WEBHOOK_SECRET.
 */
export async function POST(request: Request) {
  return handleProviderWebhook('dodopay', request);
}
