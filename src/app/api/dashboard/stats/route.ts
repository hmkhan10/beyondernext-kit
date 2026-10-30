import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAuthenticatedUser, unauthorized, serverError } from '@/lib/auth/route-guard';

export const revalidate = 3600;
export const dynamic = 'force-dynamic';

/**
 * Aggregate account counts for the dashboard.
 *
 * Requires a signed-in user and returns counts only. The earlier version used
 * the admin client with no authentication and handed back a hundred profiles
 * including their email addresses to any anonymous caller.
 */
export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return unauthorized();

  try {
    const supabase = createAdminClient();
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    const [total, pro, recent] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('plan', 'pro'),
      supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', since),
    ]);

    const error = total.error ?? pro.error ?? recent.error;
    if (error) {
      console.error('[stats] Query failed:', error.message);
      return serverError('Failed to fetch stats');
    }

    const totalUsers = total.count ?? 0;
    const proUsers = pro.count ?? 0;

    return NextResponse.json({
      totalUsers,
      proUsers,
      freeUsers: Math.max(totalUsers - proUsers, 0),
      recentSignups: recent.count ?? 0,
    });
  } catch (err) {
    console.error('[stats] Processing error:', err);
    return serverError();
  }
}
