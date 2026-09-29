import { NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'crypto';
import { createServiceClient } from '@/lib/supabase/service-role';

type PaymentProvider = 'stripe' | 'whop' | 'lemonsqueezy';

interface ProfileRow {
  id: string;
  plan: string;
}

function getProvider(): PaymentProvider {
  const provider = process.env.PAYMENT_PROVIDER ?? 'stripe';
  if (provider === 'stripe' || provider === 'whop' || provider === 'lemonsqueezy') {
    return provider;
  }
  return 'stripe';
}

function verifySignature(rawBody: string, signature: string, secret: string): boolean {
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function extractEmail(payload: Record<string, unknown>): string | null {
  const customer = payload.customer as Record<string, unknown> | undefined;
  const email =
    (customer?.email as string | undefined) ??
    (payload.email as string | undefined) ??
    (payload.user_email as string | undefined) ??
    null;
  return email ? email.toLowerCase() : null;
}

export async function POST(request: Request) {
  const provider = getProvider();
  const rawBody = await request.text();

  const secrets: Record<PaymentProvider, string | undefined> = {
    stripe: process.env.STRIPE_WEBHOOK_SECRET,
    whop: process.env.WHOP_WEBHOOK_SECRET,
    lemonsqueezy: process.env.LEMONSQUEEZY_WEBHOOK_SECRET,
  };

  const secret = secrets[provider];
  if (!secret) {
    console.error(`[webhook] ${provider} webhook secret not configured`);
    return NextResponse.json({ received: true });
  }

  const signatures: Record<PaymentProvider, string | null> = {
    stripe: request.headers.get('stripe-signature'),
    whop: request.headers.get('webhook-signature'),
    lemonsqueezy: request.headers.get('x-signature'),
  };

  const signature = signatures[provider];
  if (!signature || !verifySignature(rawBody, signature, secret)) {
    console.warn(`[webhook] Invalid signature for ${provider}`);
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

    const { data: profile } = await supabase
      .from('profiles')
      .select('id, plan')
      .eq('email', email)
      .maybeSingle();

    if (!profile) {
      console.warn(`[webhook] No profile found for ${email}`);
      return NextResponse.json({ received: true });
    }

    const row = profile as unknown as ProfileRow;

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
    console.error(`[webhook] Processing error:`, err);
  }

  return NextResponse.json({ received: true });
}
