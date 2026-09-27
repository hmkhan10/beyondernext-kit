'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, CreditCard, Github, KeyRound, Loader2 } from 'lucide-react';
import { openCustomerPortal } from '@/app/(dashboard)/dashboard/billing/actions';
import { updateGithubUsername, type GithubUpdateResult } from '@/app/(dashboard)/actions';
import { createClient } from '@/lib/supabase/client';
import { signupSchema } from '@/lib/validations';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export function SectionHeading({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
        {title}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-sm text-muted-foreground">
      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden />
      {children}
    </p>
  );
}

/**
 * Settings' copy of Step 1: an inline form instead of the onboarding card's
 * dialog, because here editing the username is the page's whole purpose and
 * a modal would only hide it.
 *
 * Same server action, same two-write rule — see (dashboard)/actions.ts.
 */
export function GithubUsernameForm({
  username,
  access,
}: {
  username: string | null;
  access: 'none' | 'pending' | 'granted' | 'failed';
}) {
  const router = useRouter();
  const [value, setValue] = useState(username ?? '');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    startTransition(async () => {
      const result: GithubUpdateResult = await updateGithubUsername(value);
      if (!result.ok) {
        setError(result.error ?? 'Could not save that username.');
        return;
      }
      setNotice(result.message ?? 'Username saved.');
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Github className="h-4 w-4" aria-hidden />
          GitHub username
          {access === 'granted' ? (
            <Badge className="ml-auto border-emerald-500/30 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/10">
              Access granted
            </Badge>
          ) : access === 'failed' ? (
            <Badge className="ml-auto border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/10">
              Invite failed
            </Badge>
          ) : (
            <Badge className="ml-auto border-zinc-700 bg-zinc-800 text-zinc-400 hover:bg-zinc-800">
              {username ? 'Pending' : 'Not set'}
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          The account that holds access to the private repository. Saving re-sends the invite.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1 space-y-2">
            <Label htmlFor="settings-github-username">GitHub username</Label>
            <Input
              id="settings-github-username"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              placeholder="octocat"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <Button type="submit" variant="gradient" disabled={isPending}>
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            {isPending ? 'Saving…' : 'Save'}
          </Button>

          {error ? (
            <p role="alert" className="w-full text-sm text-destructive">
              {error}
            </p>
          ) : notice ? (
            <div className="w-full">
              <Notice>{notice}</Notice>
            </div>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}

/** Password change runs against the live session — no server action needed. */
export function PasswordForm() {
  const supabase = createClient();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    const parsed = signupSchema.shape.password.safeParse(password);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Password is too short.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password: parsed.data });
    setLoading(false);

    if (updateError) {
      setError(updateError.message);
      return;
    }

    setPassword('');
    setConfirmPassword('');
    setNotice('Password updated.');
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="h-4 w-4" aria-hidden />
          Change password
        </CardTitle>
        <CardDescription>At least 8 characters. You stay signed in.</CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm new password</Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
              />
            </div>
          </div>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : notice ? (
            <Notice>{notice}</Notice>
          ) : null}

          <Button type="submit" variant="ghost-glow" disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            {loading ? 'Saving…' : 'Update password'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

const BILLING_ERRORS: Record<string, string> = {
  'no-portal':
    'There is no billing portal for this account yet. Subscriptions bought through Lemon Squeezy are managed on the store page.',
  portal: 'The billing portal could not be opened. Try again in a moment.',
};

/**
 * Billing summary plus the Stripe customer portal.
 *
 * The portal action is bound to /settings so Stripe returns here rather than
 * to the old /dashboard/billing page.
 */
export function BillingPanel({
  plan,
  provider,
  billingStatus,
  billingError,
}: {
  plan: 'free' | 'pro';
  provider: string | null;
  billingStatus: string | null;
  billingError?: string;
}) {
  const isPro = plan === 'pro';

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <CreditCard className="h-4 w-4" aria-hidden />
          Billing
        </CardTitle>
        <CardDescription>
          {isPro
            ? `Active ${provider ? `(${provider})` : ''} subscription.`
            : 'No active subscription. One-time purchase — no renewal to manage.'}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-muted-foreground">Plan</dt>
            <dd className="mt-1 font-medium capitalize">{plan}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Status</dt>
            <dd className="mt-1 font-medium capitalize">{billingStatus ?? (isPro ? 'active' : '—')}</dd>
          </div>
        </dl>

        {billingError ? (
          <p role="alert" className="text-sm text-destructive">
            {BILLING_ERRORS[billingError] ?? 'Something went wrong. Try again.'}
          </p>
        ) : null}

        <form action={openCustomerPortal}>
          <Button type="submit" variant="ghost-glow">
            {isPro ? 'Manage subscription' : 'Open billing portal'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
