import { redirect } from 'next/navigation';
import { getUser } from '@/lib/auth/get-user';
import { createClient } from '@/lib/supabase/server';
import { ProfileForm } from '@/components/settings/profile-form';

export const dynamic = 'force-dynamic';

interface ProfileRow {
  email: string | null;
  full_name: string | null;
}

export default async function SettingsPage() {
  const user = await getUser();
  if (!user) redirect('/login');

  const supabase = await createClient();
  const { data } = await supabase
    .from('profiles')
    .select('email, full_name')
    .eq('id', user.id)
    .maybeSingle();

  const row = data as unknown as ProfileRow | null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-medium text-foreground">Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage the profile details attached to your account.
        </p>
      </div>

      <section aria-labelledby="profile-heading" className="max-w-lg">
        <h2 id="profile-heading" className="text-base font-medium text-foreground">
          Profile
        </h2>
        <div className="mt-3">
          <ProfileForm
            userId={user.id}
            email={row?.email ?? user.email}
            defaultName={row?.full_name ?? user.fullName}
          />
        </div>
      </section>
    </div>
  );
}
