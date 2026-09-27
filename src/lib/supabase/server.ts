import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { cookies } from 'next/headers';

// Server-side Supabase client (Server Components, Route Handlers, Server Actions).
//
// It reads/writes the session cookie. That's the whole point of @supabase/ssr:
// the middleware refreshes the token, this client picks it up, and
// `getUser()` verifies it against Supabase's servers instead of trusting a
// cookie anyone can edit.
//
// `cookies()` is async on Next 15 and sync on Next 14 — `await` works on both.
export async function createClient() {
  const cookieStore = await cookies();

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. ' +
        'Copy .env.example to .env.local and fill in the Supabase block.'
    );
  }

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(
        cookiesToSet: { name: string; value: string; options: CookieOptions }[]
      ) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component — cookies are read-only there.
          // Not an error: middleware already refreshed the session for us,
          // so the stale value is one request old at worst.
        }
      },
    },
  });
}

/**
 * Convenience wrapper for "is anyone signed in on this page?".
 * Returns null for anonymous visitors instead of making you unwrap `data`.
 */
export async function getUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}
