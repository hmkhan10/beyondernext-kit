'use client';

import { useEffect } from 'react';

type ErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

// Env problems surface as thrown setup messages from src/lib/supabase/*.
// In production Next.js redacts Server Component messages and keeps only the
// digest, so the preflight banner in src/app/layout.tsx is what actually
// carries the instructions for build-time misconfiguration. This branch still
// catches the local dev case, where the real message reaches the client.
const SETUP_PATTERN = /NEXT_PUBLIC_SUPABASE|ENCRYPTION_KEY|_KEY/;

const SETUP_STEPS = `cp .env.example .env.local
# fill in the Supabase block, then restart
npm run dev`;

export default function Error({ error, reset }: ErrorProps) {
  useEffect(() => {
    console.error('[error boundary]', error);
  }, [error]);

  if (SETUP_PATTERN.test(error.message)) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="w-full max-w-md space-y-4 rounded-lg border border-border bg-card p-6">
          <div className="space-y-2">
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              Setup required
            </h1>
            <p className="break-words text-sm text-muted-foreground">{error.message}</p>
          </div>
          <pre className="overflow-x-auto rounded-md border border-border bg-background p-3 text-xs leading-relaxed text-muted-foreground">
            <code>{SETUP_STEPS}</code>
          </pre>
          <p className="text-xs text-muted-foreground">
            The app refuses to run with placeholder credentials on purpose.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-md space-y-4 rounded-lg border border-border bg-card p-6">
        <div className="space-y-2">
          <h1 className="text-lg font-semibold tracking-tight text-foreground">
            Something went wrong
          </h1>
          <p className="break-words text-sm text-muted-foreground">{error.message}</p>
          {error.digest ? (
            <p className="text-xs text-muted-foreground">Reference: {error.digest}</p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={reset}
          className="text-sm text-foreground underline underline-offset-4"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
