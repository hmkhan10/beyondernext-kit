import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

interface ProfileRow {
  plan: string;
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/claim');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('plan')
    .eq('id', user.id)
    .maybeSingle();

  const row = profile as unknown as ProfileRow | null;

  if (!row || row.plan !== 'pro') {
    redirect('/claim');
  }

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100">
      <main className="container mx-auto p-4 sm:p-6">{children}</main>
    </div>
  );
}
