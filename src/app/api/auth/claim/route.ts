import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service-role';
import { createClient } from '@/lib/supabase/server';

interface ProfileRow {
  id: string;
  plan: string;
  auth_status: string;
}

export async function POST(request: Request) {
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
      return NextResponse.json(
        { success: false, error: 'No active license found for this email.' },
        { status: 404 }
      );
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
}
