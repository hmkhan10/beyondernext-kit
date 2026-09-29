import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const revalidate = 3600;

export async function GET() {
  try {
    const supabase = createAdminClient();

    const { data: profiles, error } = await supabase
      .from('profiles')
      .select('id, email, plan, created_at')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      console.error('[stats] Query failed:', error.message);
      return NextResponse.json({ error: 'Failed to fetch stats' }, { status: 500 });
    }

    const rows = (profiles ?? []) as unknown as { plan: string }[];
    const totalUsers = rows.length;
    const proUsers = rows.filter((p) => p.plan === 'pro').length;
    const freeUsers = totalUsers - proUsers;

    return NextResponse.json({
      totalUsers,
      proUsers,
      freeUsers,
      recentUsers: profiles?.slice(0, 10) ?? [],
    });
  } catch (err) {
    console.error('[stats] Processing error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
