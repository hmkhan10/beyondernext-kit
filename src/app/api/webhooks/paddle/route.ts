import { handleProviderWebhook } from '@/lib/billing/provider-webhook';

/**
 * Paddle webhook. Signing secret: PADDLE_WEBHOOK_SECRET.
 */
export async function POST(request: Request) {
  return handleProviderWebhook('paddle', request);
}
