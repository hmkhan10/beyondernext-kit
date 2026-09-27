import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { claimPendingGrant } from '@/lib/pending-grants';

/**
 * OAuth / magic-link landing pad.
 *
 * Supabase redirects the browser here with a one-time `code` in the query
 * string; we swap it for a real session cookie. This route has to be a Route
 * Handler (not a page) because it needs to Set-Cookie and then redirect.
 *
 * Register it in Supabase: Authentication -> URL Configuration ->
 * Redirect URLs -> https://yourdomain.com/auth/callback
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const rawNext = url.searchParams.get('next') ?? '/';

  // `next` comes straight from the query string. If we don't police it,
  // ?next=//evil.com bounces users off-site with a valid session cookie in
  // their jar. Only accept same-origin paths.
  const next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/';

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      // This path is how email-confirmation and OAuth signups get a session,
      // so it is also where a buyer who paid before signing up has to be
      // claimed. claimPendingGrant swallows its own failures.
      if (data.user?.email) {
        await claimPendingGrant(data.user.id, data.user.email);
      }

      return NextResponse.redirect(new URL(next, url.origin));
    }
  }

  // Fall through: bad/expired code, or someone hit this URL directly.
  return NextResponse.redirect(new URL('/login?error=auth', url.origin));
}
