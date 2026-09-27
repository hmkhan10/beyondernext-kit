import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { PaymentProvider } from '@/lib/payments/types';

/**
 * The shape of a row in `profiles` (see supabase/schema.sql).
 * Not the whole table — just the columns billing code touches.
 */
export type Profile = {
  id: string;
  email: string | null;
  plan: 'free' | 'pro';
  billing_provider: PaymentProvider | null;
  billing_customer_id: string | null;
  billing_subscription_id: string | null;
  billing_price_id: string | null;
  billing_status: string | null;
  billing_period_end: string | null;
  /** From the required GitHub field on the checkout form. Null until it arrives. */
  github_username: string | null;
  /**
   * Whether the collaborator invite actually landed. 'granted' is the only
   * value the onboarding page shows as success — see src/lib/github.ts.
   */
  github_access: 'none' | 'pending' | 'granted' | 'failed';
  github_access_at: string | null;
};

/**
 * Single source of truth for "can this person use the paid features?".
 *
 * Everything else — middleware, layouts, individual routes — asks this
 * instead of re-deriving it. Two different definitions of "pro" is how you
 * end up charging people and still showing them the upsell banner.
 *
 * Trusts `plan`, but double-checks the expiry so a webhook that never fired
 * can't grant access forever. Fails closed: any missing data => free.
 */
export function hasProAccess(profile: Pick<Profile, 'plan' | 'billing_period_end'> | null) {
  if (!profile) return false;
  if (profile.plan !== 'pro') return false;

  // No expiry stored (lifetime deal, or manual grant in the dashboard).
  if (!profile.billing_period_end) return true;

  return new Date(profile.billing_period_end).getTime() > Date.now();
}

/**
 * Loads the signed-in user's profile. Returns null when signed out or when
 * the row doesn't exist yet (happens before the first Supabase sign-in,
 * since profiles are created by a database trigger).
 */
export async function getProfile(): Promise<Profile | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('profiles')
    .select(
      'id, email, plan, billing_provider, billing_customer_id, billing_subscription_id, billing_price_id, billing_status, billing_period_end, github_username, github_access, github_access_at'
    )
    .eq('id', user.id)
    .maybeSingle();

  return (data as Profile | null) ?? null;
}
