import { NextResponse } from 'next/server';
import { canVerifyWebhook, getAdapter, isPaymentProvider } from '@/lib/payments';

/**
 * One endpoint for every payment provider:
 *
 *   /api/webhooks/stripe
 *   /api/webhooks/lemonsqueezy
 *   /api/webhooks/whop
 *   /api/webhooks/polar
 *   /api/webhooks/dodopay
 *   /api/webhooks/paypal
 *   /api/webhooks/paddle
 *
 * Existing Stripe/Lemon Squeezy endpoints keep their old URLs — this is a
 * dynamic segment, so nothing in a provider dashboard needs re-registering.
 *
 * Three rules that matter more than the rest of the file:
 *
 * 1. Read the body as raw text. `request.json()` parses and re-serialises,
 *    and every HMAC in this folder is computed over the bytes as sent.
 * 2. Return 2xx for events you don't handle. An unknown event replying
 *    404/500 makes Stripe (and everyone else) retry for days.
 * 3. Return 5xx only for real failures, so the provider's retry actually
 *    pays off — a DB blip should be redelivered.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider } = await params;

  if (!isPaymentProvider(provider)) {
    return NextResponse.json({ error: 'Unknown provider.' }, { status: 404 });
  }

  if (!canVerifyWebhook(provider)) {
    console.error(`[payments:${provider}] Webhook env vars are not set — rejecting event.`);
    return NextResponse.json({ error: 'Webhook not configured.' }, { status: 500 });
  }

  const adapter = getAdapter(provider)!;
  const rawBody = await request.text();

  let result;
  try {
    result = await adapter.process(rawBody, request.headers);
  } catch (err) {
    console.error(`[payments:${provider}] Handler failed:`, err);
    return NextResponse.json({ error: 'Handler failed.' }, { status: 500 });
  }

  if (result.outcome === 'unauthorized') {
    console.warn(`[payments:${provider}] Rejected event: ${result.reason ?? 'unverified'}`);
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 401 });
  }

  if (!result.applied) {
    // Verified but nothing was written: unknown event, or an event whose
    // customer we couldn't match to a profile. The log line is your only
    // signal, so don't drop it silently.
    console.warn(`[payments:${provider}] ${result.event} — verified, nothing written.`);
  }

  return NextResponse.json({ received: true });
}
