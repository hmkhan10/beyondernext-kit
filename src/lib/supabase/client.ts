import { createBrowserClient } from '@supabase/ssr';
import { isSettled } from '@/lib/env';
import type { Database } from './types';

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!isSettled(url) || !isSettled(anonKey)) {
    throw new Error(
      'Supabase env vars are missing or still placeholders in this browser build. ' +
        'Copy .env.example to .env.local, fill the Supabase block, then restart.'
    );
  }

  return createBrowserClient<Database>(url, anonKey);
}
