import { NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';
import { createServiceClient } from '@/lib/supabase/service-role';

interface UpsertRow {
  email: string;
  plan: string;
  updated_at: string;
}

const ALLOWED_EVENTS = new Set([
  'checkout.session.completed',
  'membership.activated',
  'membership.went_active',
  'subscription.activated',
  'payment.succeeded',
  'invoice.paid',
]);

function extractEventType(payload: Record<string, unknown>): string | null {
  const value = payload.type ?? payload.event_type ?? payload.event;
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function verifySignature(rawBody: string, signature: string, secret: string): boolean {
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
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
  try {
    const secret = process.env.WHOP_WEBHOOK_SECRET ?? process.env.WHOP_WEBHOOK_KEY;
    if (!secret) {
      console.error('[webhook:whop] Secret not configured');
      return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 });
    }

    const rawBody = await request.text();
    const signature = request.headers.get('webhook-signature');

    if (!signature || !verifySignature(rawBody, signature, secret)) {
      console.warn('[webhook:whop] Invalid signature');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawBody) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    const email = extractEmail(payload);
    if (!email) {
      return NextResponse.json({ error: 'No email found in payload' }, { status: 400 });
    }

    const eventType = extractEventType(payload);
    if (eventType && !ALLOWED_EVENTS.has(eventType)) {
      console.log(`[webhook:whop] Ignoring event type: ${eventType}`);
      return NextResponse.json({ received: true, ignored: true });
    }

    try {
      const supabase = createServiceClient();

      const row: UpsertRow = {
        email,
        plan: 'pro',
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from('profiles')
        .upsert(row, { onConflict: 'email' });

      if (error) {
        console.error(`[webhook:whop] DB upsert failed: ${error.message}`);
        return NextResponse.json({ error: 'Database update failed' }, { status: 500 });
      }
    } catch (err) {
      console.error('[webhook:whop] DB processing error:', err);
      return NextResponse.json({ error: 'Database update failed' }, { status: 500 });
    }

    // 200 only reaches here when the signature was valid, the event was
    // allowed, and the database write succeeded.
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error('[webhook:whop] Unhandled error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
