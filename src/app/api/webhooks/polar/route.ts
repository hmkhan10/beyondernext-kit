import { handleProviderWebhook } from '@/lib/billing/provider-webhook';

/**
 * Polar webhook. Signing secret: POLAR_WEBHOOK_SECRET.
 * Verification and writes live in the adapter layer, so this file stays a
 * two-line binding.
 */
export async function POST(request: Request) {
  return handleProviderWebhook('polar', request);
}
