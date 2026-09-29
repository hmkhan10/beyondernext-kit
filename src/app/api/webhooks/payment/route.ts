import { NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Generic SaaS payment webhook.
 *
 * Handles standard checkout and membership events from any provider that can
 * sign its payloads (Stripe, Whop, and similar). A valid signature upgrades
 * the matching profile to the pro plan. Idempotent: an already pro profile is
 * left untouched.
 *
 * Provider-specific flows (license delivery, private repository invites) do
 * not belong here. Keep this route generic.
 */

const ALLOWED_EVENTS = new Set([
  'checkout.session.completed',
  'membership.activated',
  'membership.went_active',
  'subscription.activated',
  'payment.succeeded',
  'invoice.paid',
]);

function verifySignature(rawBody: string, signature: string, secret: string): boolean {
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function extractEventType(payload: Record<string, unknown>): string | null {
  const value = payload.type ?? payload.event_type ?? payload.event;
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function extractEmail(payload: Record<string, unknown>): string | null {
  const obj = (payload.data ?? payload.payload ?? payload) as Record<string, unknown>;
  const customer = obj.customer as Record<string, unknown> | undefined;
  const email =
    (customer?.email as string | undefined) ??
    (obj.email as string | undefined) ??
    (obj.customer_email as string | undefined) ??
    null;
  return email ? email.toLowerCase() : null;
}

export async function POST(request: Request) {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!secret) {
    console.error('[webhook:payment] PAYMENT_WEBHOOK_SECRET not configured');
    return NextResponse.json({ received: true });
  }

  const rawBody = await request.text();
  const signature = request.headers.get('stripe-signature') ?? request.headers.get('x-signature');

  if (!signature || !verifySignature(rawBody, signature, secret)) {
    console.warn('[webhook:payment] Invalid signature');
    return NextResponse.json({ received: true });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ received: true });
  }

  const eventType = extractEventType(payload);
  if (eventType && !ALLOWED_EVENTS.has(eventType)) {
    console.log(`[webhook:payment] Ignoring event type: ${eventType}`);
    return NextResponse.json({ received: true, ignored: true });
  }

  const email = extractEmail(payload);
  if (!email) {
    return NextResponse.json({ received: true });
  }

  try {
    const supabase = createAdminClient();

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, plan')
      .eq('email', email)
      .maybeSingle();

    if (!profile) {
      console.warn(`[webhook:payment] No profile found for ${email}`);
      return NextResponse.json({ received: true });
    }

    if (profile.plan !== 'free') {
      return NextResponse.json({ received: true });
    }

    const { error } = await supabase
      .from('profiles')
      .update({ plan: 'pro' })
      .eq('id', profile.id);

    if (error) {
      console.error(`[webhook:payment] Failed to update plan: ${error.message}`);
    }
  } catch (err) {
    console.error('[webhook:payment] Processing error:', err);
  }

  return NextResponse.json({ received: true });
}
