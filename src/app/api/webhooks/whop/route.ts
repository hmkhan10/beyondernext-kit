import { NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';
import { createServiceClient } from '@/lib/supabase/service-role';

interface UpsertRow {
  email: string;
  plan: string;
  auth_status: string;
  updated_at: string;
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
  const secret = process.env.WHOP_WEBHOOK_SECRET ?? process.env.WHOP_WEBHOOK_KEY;
  if (!secret) {
    console.error('[webhook:whop] Secret not configured');
    return NextResponse.json({ received: true });
  }

  const rawBody = await request.text();
  const signature = request.headers.get('webhook-signature');

  if (!signature || !verifySignature(rawBody, signature, secret)) {
    console.warn('[webhook:whop] Invalid signature');
    return NextResponse.json({ received: true });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ received: true });
  }

  const email = extractEmail(payload);
  if (!email) {
    return NextResponse.json({ received: true });
  }

  try {
    const supabase = createServiceClient();

    const row: UpsertRow = {
      email,
      plan: 'pro',
      auth_status: 'paid_pending',
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('profiles')
      .upsert(row as never, { onConflict: 'email' });

    if (error) {
      console.error(`[webhook:whop] Failed to upsert profile: ${error.message}`);
    }
  } catch (err) {
    console.error('[webhook:whop] Processing error:', err);
  }

  return NextResponse.json({ received: true });
}
