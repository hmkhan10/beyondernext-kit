'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { claimPendingGrantForSession } from '@/app/(dashboard)/actions';
import { loginSchema } from '@/lib/validations';
import { logEvent } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';

// Reads ?next=... (set by middleware) so a blocked user lands back where
// they were going instead of always on the onboarding hub.
function useSafeNext() {
  const params = useSearchParams();
  const next = params.get('next') ?? '/';
  // Same open-redirect guard as the callback route. Never redirect to a
  // path you didn't validate.
  return next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

function LoginForm() {
  const router = useRouter();
  const next = useSafeNext();
  const supabase = createClient();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    // Parse before touching the network. The schema is the contract —
    // no `if (email.includes('@'))` scattered through the UI.
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check your details and try again.');
      return;
    }

    setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword(parsed.data);
    setLoading(false);

    if (signInError) {
      setError(
        signInError.message === 'Invalid login credentials'
          ? 'Wrong email or password.'
          : signInError.message
      );
      return;
    }

    await logEvent('login');
    // Safety net for a payment that arrived while nobody was signed in —
    // one indexed lookup, and a no-op for everyone without a parked grant.
    await claimPendingGrantForSession();
    // refresh() re-runs the Server Components so the new session cookie is
    // picked up immediately. Without it you get a stale shell for one render.
    router.push(next);
    router.refresh();
  }

  async function handleOAuth() {
    setError(null);
    const origin = window.location.origin;

    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        // Must match a URL registered under Authentication -> URL
        // Configuration -> Redirect URLs in Supabase, or it silently fails.
        redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });

    if (oauthError) setError(oauthError.message);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign in</CardTitle>
        <CardDescription>Use your email and password, or Google.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link
                href="/forgot-password"
                className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                Forgot password?
              </Link>
            </div>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error ? (
            // role="alert" so screen readers announce it. An error you can
            // only see is an error half your users won't understand.
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? <Loader2 className="animate-spin" /> : null}
            {loading ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        <div className="relative">
          <Separator />
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-2 text-xs text-muted-foreground">
            or
          </span>
        </div>

        <Button type="button" variant="outline" className="w-full" onClick={handleOAuth}>
          Continue with Google
        </Button>

        <p className="text-center text-sm text-muted-foreground">
          No account yet?{' '}
          <Link href="/signup" className="underline underline-offset-4 hover:text-foreground">
            Create one
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  // Suspense is required around any hook that reads the URL during
  // prerender. Next.js errors at build time without it.
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
