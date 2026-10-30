'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';

type Mode = 'checkout' | 'portal';

/**
 * Fires a billing route and follows the Stripe URL it returns. Redirecting
 * from the server would lose the POST body, so the round trip starts here.
 */
export function BillingAction({
  mode,
  plan,
  label,
  variant = 'default',
  disabled,
}: {
  mode: Mode;
  plan?: 'pro' | 'enterprise';
  label: string;
  variant?: 'default' | 'outline' | 'secondary' | 'ghost';
  disabled?: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setPending(true);
    setError(null);

    try {
      const response = await fetch(`/api/billing/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(plan ? { plan } : {}),
      });

      const body = (await response.json().catch(() => null)) as { url?: string; error?: string } | null;

      if (!response.ok || !body?.url) {
        setError(body?.error ?? 'Billing is unavailable right now.');
        setPending(false);
        return;
      }

      window.location.href = body.url;
    } catch {
      setError('Billing is unavailable right now.');
      setPending(false);
      router.refresh();
    }
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <Button onClick={run} variant={variant} disabled={pending || disabled}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {label}
      </Button>
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </span>
  );
}
