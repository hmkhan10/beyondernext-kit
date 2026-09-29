import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service-role';

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
};

interface ProfileRow {
  id: string;
  email: string | null;
  full_name: string | null;
}

export async function getUser(): Promise<AuthUser | null> {
  const provider = process.env.AUTH_PROVIDER ?? 'supabase';

  if (provider === 'clerk') {
    // Lazy import (see src/middleware.ts): never evaluate Clerk's module
    // init on Supabase installs, where its keys may be absent entirely.
    const { auth } = await import('@clerk/nextjs/server');
    const { userId } = await auth();
    if (!userId) return null;

    const supabase = createServiceClient();
    const { data } = await supabase
      .from('profiles')
      .select('id, email, full_name')
      .eq('id', userId)
      .maybeSingle();

    if (!data) return null;
    const row = data as unknown as ProfileRow;
    return {
      id: row.id,
      email: row.email ?? '',
      fullName: row.full_name ?? '',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;
  return {
    id: user.id,
    email: user.email ?? '',
    fullName: (user.user_metadata?.full_name as string) ?? '',
  };
}
