import { NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';
import { createAdminClient } from '@/lib/supabase/admin';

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
    null;
  return email ? email.toLowerCase() : null;
}

export async function POST(request: Request) {
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!secret) {
    console.error('[webhook] PAYMENT_WEBHOOK_SECRET not configured');
    return NextResponse.json({ received: true });
  }

  const rawBody = await request.text();
  const signature = request.headers.get('stripe-signature') ?? request.headers.get('x-signature');

  if (!signature || !verifySignature(rawBody, signature, secret)) {
    console.warn('[webhook] Invalid signature');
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
    const supabase = createAdminClient();

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, plan')
      .eq('email', email)
      .maybeSingle();

    const row = profile as unknown as { id: string; plan: string } | null;

    if (!row) {
      console.warn(`[webhook] No profile found for ${email}`);
      return NextResponse.json({ received: true });
    }

    if (row.plan === 'pro') {
      return NextResponse.json({ received: true });
    }

    const { error } = await supabase
      .from('profiles')
      .update({ plan: 'pro' } as never)
      .eq('id', row.id);

    if (error) {
      console.error(`[webhook] Failed to update plan: ${error.message}`);
    }
  } catch (err) {
    console.error('[webhook] Processing error:', err);
  }

  return NextResponse.json({ received: true });
}
