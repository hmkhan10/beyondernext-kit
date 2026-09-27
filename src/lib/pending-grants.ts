import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { inviteCollaborator, isValidGithubUsername } from '@/lib/github';
import type { SubscriptionUpdate } from '@/lib/payments/types';

/**
 * Payment before signup — the "pending grant" pattern.
 *
 * A buyer can pay on the public checkout link without ever having created an
 * account, so the webhook finds no profile row to update. Failing the request
 * would make Whop (and Stripe, and the rest) retry for days against a row that
 * is never going to appear; dropping it silently would take their money and
 * give them nothing.
 *
 * So the normalised update is parked in `pending_grants` and the webhook still
 * returns 200. The row is claimed the second that email creates an account —
 * signup, email confirmation, or the next password login — which is where the
 * profile row finally exists.
 *
 * Everything here runs through the service-role client: no session is involved
 * and RLS on `pending_grants` grants nothing to anon or authenticated.
 */
type PendingGrantRow = {
  id: string;
  email: string;
  github_username: string | null;
  provider: string;
  plan: 'free' | 'pro';
  status: string | null;
  price_id: string | null;
  period_end: string | null;
  customer_id: string | null;
  subscription_id: string | null;
  created_at: string;
};

function normalize(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Park a pro-level update whose email has no profile yet.
 *
 * Never throws: it is called from inside a webhook handler, and a database
 * hiccup here must not turn a successful payment into a 5xx retry loop.
 */
export async function recordPendingGrant(update: SubscriptionUpdate): Promise<void> {
  if (update.plan !== 'pro' || !update.email) return;

  const email = normalize(update.email);
  if (!email) return;

  try {
    const admin = createAdminClient();

    // One row per email: a later event replaces an earlier one instead of
    // stacking grants that would each be applied on the next signup.
    await admin.from('pending_grants').delete().eq('email', email);

    const { error } = await admin.from('pending_grants').insert({
      email,
      // Nothing has collected a GitHub name yet. The column exists so a
      // checkout that does collect one can carry it straight through.
      github_username: null,
      provider: update.provider,
      plan: 'pro',
      status: update.status,
      price_id: update.priceId ?? null,
      period_end: update.periodEnd ?? null,
      customer_id: update.customerId ?? null,
      subscription_id: update.subscriptionId ?? null,
    });

    if (error) throw error;

    console.log(`[payments] No profile for ${email} — pro grant parked for signup.`);
  } catch (err) {
    console.error('[payments] Could not park the pending grant:', err);
  }
}

/**
 * Move a parked grant onto the profile that just appeared, then send the
 * GitHub invite.
 *
 * Returns true when something was claimed. Safe to call on every session
 * start: it costs one indexed lookup and does nothing when the table has no
 * row for that email.
 */
export async function claimPendingGrant(
  userId: string,
  email: string | null | undefined
): Promise<boolean> {
  if (!email) return false;

  const normalized = normalize(email);
  if (!normalized) return false;

  let grant: PendingGrantRow;

  try {
    const admin = createAdminClient();

    const { data, error } = await admin
      .from('pending_grants')
      .select('*')
      .eq('email', normalized)
      .order('created_at', { ascending: false })
      .limit(1);

    if (error) throw error;
    if (!data?.length) return false;

    grant = data[0] as PendingGrantRow;

    const { data: updated, error: profileError } = await admin
      .from('profiles')
      .update({
        plan: grant.plan,
        billing_provider: grant.provider,
        billing_status: grant.status,
        billing_price_id: grant.price_id,
        billing_period_end: grant.period_end,
        billing_customer_id: grant.customer_id,
        billing_subscription_id: grant.subscription_id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId)
      .select('id');

    if (profileError) throw profileError;

    // No row touched: the profile trigger hasn't produced one yet. Leave the
    // grant in place so the next attempt can still claim it.
    if (!updated?.length) {
      console.warn(`[pending-grants] No profile row for user ${userId} yet — grant kept.`);
      return false;
    }

    // Delete after the write, never before: a failed update that had already
    // consumed the grant would lose the purchase outright.
    const { error: deleteError } = await admin
      .from('pending_grants')
      .delete()
      .eq('email', normalized);
    if (deleteError) throw deleteError;
  } catch (err) {
    console.error('[pending-grants] Claim failed:', err);
    return false;
  }

  console.log(
    `[pending-grants] Claimed ${grant.plan} grant for ${normalized} (user ${userId}, ${grant.provider}).`
  );

  // GitHub invite, best effort. The buyer is already pro at this point — a
  // GitHub outage must not undo that, and Step 1 of onboarding re-sends it.
  try {
    const admin = createAdminClient();

    const { data: profile } = await admin
      .from('profiles')
      .select('github_username, github_access')
      .eq('id', userId)
      .maybeSingle();

    const username = grant.github_username ?? profile?.github_username ?? null;
    if (!username || !isValidGithubUsername(username)) return true;
    if (profile?.github_access === 'granted') return true;

    const invite = await inviteCollaborator(username);

    await admin
      .from('profiles')
      .update({ github_access: invite.access, github_access_at: new Date().toISOString() })
      .eq('id', userId);

    console.log(`[pending-grants] Invite ${invite.access} for @${username}: ${invite.message}`);
  } catch (err) {
    console.error('[pending-grants] GitHub invite after claim failed:', err);
  }

  return true;
}
