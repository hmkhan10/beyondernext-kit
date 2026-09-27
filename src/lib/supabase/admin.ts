import 'server-only';
import { createClient } from '@supabase/supabase-js';

/**
 * Service-role client. Bypasses RLS entirely.
 *
 * This is the one you use in payment webhook handlers, where
 * there is no logged-in user and RLS would block every write.
 *
 * `import 'server-only'` makes the bundler throw if this ever ends up in a
 * client component. That's the safety net — the key itself would otherwise
 * be a full-database compromise.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. ' +
        'Webhooks cannot write to the database without the service role key.'
    );
  }

  return createClient(url, serviceKey, {
    auth: {
      // There is no session here. Auto-refresh would fire pointless network
      // calls on every webhook and eat your function duration.
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
