import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { inviteCollaborator, isValidGithubUsername, type GithubAccess } from '@/lib/github';

/**
 * Post-payment half of the repository grant.
 *
 * The payment webhook knows *that* someone paid (it resolved their profile
 * id from the provider metadata) but not which GitHub account they want —
 * that lives on the profile row, typed in at checkout or in the onboarding
 * hub. This joins the two and asks GitHub for a read-only invite.
 *
 * Failure is never fatal: a webhook that returns 5xx gets redelivered for
 * days by every provider, and a GitHub outage is not a reason to re-run
 * payment handling. Everything below logs and returns instead, and the
 * buyer can still press Save in onboarding Step 1, which calls the same
 * invite directly.
 *
 * Idempotent by construction — the invite PUT is idempotent and the status
 * write is a plain overwrite — so redeliveries are harmless.
 */
export async function grantRepoAccessForUser(userId: string): Promise<void> {
  let username: string | null = null;
  let current: GithubAccess = 'none';

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('profiles')
      .select('github_username, github_access')
      .eq('id', userId)
      .maybeSingle();

    if (error) throw error;

    username = data?.github_username ?? null;
    current = (data?.github_access as GithubAccess | null) ?? 'none';
  } catch (err) {
    console.error('[github] Could not read the profile for the repo grant:', err);
    return;
  }

  // Checkout never carried a username, or it arrived malformed. Nothing to
  // invite yet — Step 1 of onboarding collects it and grants from there.
  if (!username || !isValidGithubUsername(username)) {
    console.warn(
      `[github] pro user ${userId} has no usable GitHub username yet — grant deferred to onboarding.`
    );
    return;
  }

  if (current === 'granted') return;

  const invite = await inviteCollaborator(username);

  try {
    const admin = createAdminClient();
    await admin
      .from('profiles')
      .update({ github_access: invite.access, github_access_at: new Date().toISOString() })
      .eq('id', userId);
  } catch (err) {
    console.error('[github] Could not record the invite status:', err);
  }

  console.log(`[github] ${invite.access} for @${username} (user ${userId}): ${invite.message}`);
}
