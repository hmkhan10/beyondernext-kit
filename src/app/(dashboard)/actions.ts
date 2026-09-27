'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { inviteCollaborator, isValidGithubUsername, type GithubAccess } from '@/lib/github';
import { claimPendingGrant } from '@/lib/pending-grants';

/**
 * Claims a payment that arrived before this person had an account.
 *
 * Called from every place a session is born — signup, the email-confirmation
 * callback, and password login — because that is the exact moment the profile
 * row exists for a buyer who paid first.
 *
 * Takes no arguments on purpose: the email comes from the verified session,
 * never from the client, so nobody can claim someone else's purchase.
 */
export async function claimPendingGrantForSession(): Promise<boolean> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) return false;
  return claimPendingGrant(user.id, user.email);
}

export type GithubUpdateResult = {
  ok: boolean;
  /** Field-level validation message, safe to render inline. */
  error?: string;
  access?: GithubAccess;
  /** GitHub's own status line — invitation sent, refused, token missing… */
  message?: string;
};

/**
 * Step 1 of onboarding: correct the GitHub username that came from checkout
 * and re-send the collaborator invite.
 *
 * Two writes, deliberately in this order:
 *
 *  1. The username goes through the signed-in user's client. RLS lets a
 *     user update only their own row, and only the columns granted in
 *     schema.sql — so this cannot touch anyone else's access.
 *  2. The invite status goes through the service-role client, because
 *     `github_access` must never be something a user can set for themselves.
 *     Skipping step 2 just leaves the card on "Pending", which is honest.
 *
 * The invite itself is a PUT to /repos/../collaborators/.., which GitHub
 * treats idempotently — re-sending for a corrected username is the point.
 */
export async function updateGithubUsername(raw: string): Promise<GithubUpdateResult> {
  // Leading @ is the single most common paste habit; GitHub's API wants it gone.
  const username = raw.trim().replace(/^@/, '');

  if (!username) {
    return { ok: false, error: 'Enter your GitHub username.' };
  }
  if (!isValidGithubUsername(username)) {
    return {
      ok: false,
      error: 'Usernames are 1-39 characters: letters, numbers or single hyphens.',
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: 'Your session expired. Sign in and try again.' };
  }

  const { error: writeError } = await supabase
    .from('profiles')
    .update({ github_username: username, github_access_at: new Date().toISOString() })
    .eq('id', user.id);

  if (writeError) {
    console.error('[onboarding] Saving GitHub username failed:', writeError.message);
    return {
      ok: false,
      error: 'Could not save your username. If this keeps happening, run the migration in supabase/schema.sql.',
    };
  }

  const invite = await inviteCollaborator(username);

  // Status write is best-effort: the username is already saved, so a missing
  // service-role key costs a "Pending" badge, not the whole step.
  try {
    const admin = createAdminClient();
    await admin
      .from('profiles')
      .update({ github_access: invite.access, github_access_at: new Date().toISOString() })
      .eq('id', user.id);
  } catch (err) {
    console.error('[onboarding] Could not record invite status:', err);
  }

  revalidatePath('/');
  revalidatePath('/settings');

  return { ok: true, access: invite.access, message: invite.message };
}
