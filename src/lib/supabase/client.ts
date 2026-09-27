import { createBrowserClient } from '@supabase/ssr';

// Browser-side Supabase client.
// Use this in 'use client' components for: sign in / sign up, public reads,
// anything that happens while the user is looking at the page.
//
// The anon key is public by design. Security comes from Row Level Security
// policies in the database, not from hiding this key.
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Deliberately does not throw. The auth pages call this during render, so a
  // hard failure here would make `next build` explode on a fresh clone before
  // .env.local exists — and the buyer's first impression would be a stack
  // trace. Instead we log loudly and hand back a client that Supabase will
  // reject, which surfaces as a normal auth error in the form.
  if (!url || !anonKey) {
    console.error(
      '[supabase] NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY are not set. ' +
        'Copy .env.example to .env.local and fill in the Supabase block — auth will not work until you do.'
    );
  }

  return createBrowserClient(
    url ?? 'https://invalid.supabase.co',
    anonKey ?? 'invalid-anon-key'
  );
}
