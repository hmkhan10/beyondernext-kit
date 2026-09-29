import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service-role';
import { createClient } from '@/lib/supabase/server';

interface ProfileRow {
  id: string;
  plan: string;
  auth_status: string;
}

const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 5;
const RATE_WINDOW = 60_000;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(ip, { count: 1, resetAt: now + RATE_WINDOW });
    return false;
  }

  if (entry.count >= RATE_LIMIT) {
    return true;
  }

  entry.count++;
  return false;
}

export async function POST(request: Request) {
  try {
    const ip = request.headers.get('x-forwarded-for') ?? 'localhost';

    if (isRateLimited(ip)) {
      return NextResponse.json(
        { success: false, error: 'Too many requests. Please try again later.' },
        { status: 429 }
      );
    }

    let body: { email?: unknown };
    try {
      body = (await request.json()) as { email?: unknown };
    } catch {
      return NextResponse.json(
        { success: false, error: 'Invalid request body.' },
        { status: 400 }
      );
    }

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!email || !email.includes('@')) {
      return NextResponse.json(
        { success: false, error: 'Please enter a valid email address.' },
        { status: 400 }
      );
    }

    try {
      const admin = createServiceClient();

      const { data: profile } = await admin
        .from('profiles')
        .select('id, plan, auth_status')
        .eq('email', email)
        .maybeSingle();

      const row = profile as unknown as ProfileRow | null;

      if (!row || row.plan !== 'pro' || row.auth_status !== 'paid_pending') {
        return NextResponse.json({
          success: true,
          message: 'If an active license exists, a login link has been sent.',
        });
      }

      const supabase = await createClient();
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email,
        options: { shouldCreateUser: true },
      });

      if (otpError) {
        console.error('[claim] Failed to send magic link:', otpError.message);
        return NextResponse.json(
          { success: false, error: 'Could not send login link. Please try again.' },
          { status: 500 }
        );
      }

      const { error: updateError } = await admin
        .from('profiles')
        .update({ auth_status: 'verified' } as never)
        .eq('id', row.id);

      if (updateError) {
        console.error('[claim] Failed to update auth_status:', updateError.message);
      }

      return NextResponse.json({ success: true });
    } catch (err) {
      console.error('[claim] Processing error:', err);
      return NextResponse.json(
        { success: false, error: 'Something went wrong. Please try again.' },
        { status: 500 }
      );
    }
  } catch (err) {
    console.error('[claim] Unhandled error:', err);
    return NextResponse.json(
      { success: false, error: 'Something went wrong. Please try again.' },
      { status: 500 }
    );
  }
}
