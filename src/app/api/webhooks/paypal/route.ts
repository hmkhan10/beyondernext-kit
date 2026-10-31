import { handleProviderWebhook } from '@/lib/billing/provider-webhook';

/**
 * PayPal webhook.
 *
 * PayPal does not sign the body with a shared secret. The route sends the
 * transmission headers back to PayPal's verify-webhook-signature endpoint, so
 * it needs PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET in addition to
 * PAYPAL_WEBHOOK_ID. Until all three are set the route answers 503.
 */
export async function POST(request: Request) {
  return handleProviderWebhook('paypal', request);
}
