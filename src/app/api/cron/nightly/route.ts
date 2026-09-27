import { NextRequest, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

// Vercel Cron does not run this on a schedule by itself — vercel.json is
// what registers it. Keep the path in the two files in sync.
export const dynamic = 'force-dynamic';

/**
 * Nightly sweep.
 *
 * The webhook is the source of truth for plan changes, but webhooks drop
 * events: endpoint down, secret rotated, Stripe incident. This is the safety
 * net that catches anyone still marked Pro with a subscription that ended
 * yesterday.
 *
 * Auth: Vercel sends `Authorization: Bearer ${CRON_SECRET}` when CRON_SECRET
 * is set in the project env. Without that check, this URL is an open admin
 * endpoint for anyone who guesses it.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get('authorization');

  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const admin = createAdminClient();
  const now = new Date().toISOString();

  // Only touches rows that claim to be Pro but have no unexpired period end.
  // Narrow where-clause on purpose: this runs with the service role and
  // bypasses RLS, so a sloppy filter here is a production incident.
  const { data, error } = await admin
    .from('profiles')
    .update({
      plan: 'free',
      updated_at: now,
    })
    .eq('plan', 'pro')
    .not('billing_period_end', 'is', null)
    .lt('billing_period_end', now)
    .select('id');

  if (error) {
    console.error('[cron] sweep failed:', error);
    // 500 so Vercel surfaces the failure in the cron run history.
    return NextResponse.json({ error: 'Sweep failed.' }, { status: 500 });
  }

  const downgraded = data?.length ?? 0;
  if (downgraded > 0) {
    console.log(`[cron] downgraded ${downgraded} expired subscription(s)`);
  }

  return NextResponse.json({ ok: true, downgraded });
}
