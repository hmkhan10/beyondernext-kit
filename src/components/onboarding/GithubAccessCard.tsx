'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Pencil } from 'lucide-react';
import { updateGithubUsername, type GithubUpdateResult } from '@/app/(dashboard)/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type GithubAccessCardProps = {
  username: string | null;
  access: 'none' | 'pending' | 'granted' | 'failed';
};

/**
 * Only `granted` renders as success. 'pending' covers both "invite queued"
 * and "GITHUB_TOKEN not configured yet", so it says so in plain words
 * rather than implying everything is fine.
 */
function StatusBadge({ access, hasUsername }: { access: string; hasUsername: boolean }) {
  if (access === 'granted') {
    return (
      <Badge className="border-emerald-500/30 bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/10">
        Access Granted ✅
      </Badge>
    );
  }
  if (access === 'failed') {
    return (
      <Badge className="border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/10">
        Invite failed
      </Badge>
    );
  }
  if (hasUsername) {
    return (
      <Badge className="border-border bg-accent text-muted-foreground hover:bg-accent">Pending</Badge>
    );
  }
  return (
    <Badge className="border-border bg-accent text-muted-foreground hover:bg-accent">
      Not set
    </Badge>
  );
}

export function GithubAccessCard({ username, access }: GithubAccessCardProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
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

      setOpen(false);
      setNotice(result.message ?? 'Username saved.');
      // Re-reads the profile on the server so the badge reflects the new row.
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 rounded-md border border-border bg-background/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            GitHub username
          </p>
          <p className="mt-1 truncate font-mono text-sm text-foreground" title={username ?? undefined}>
            {username ?? 'Not set — add it below to receive your invite.'}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <StatusBadge access={access} hasUsername={Boolean(username)} />
          <Button
            type="button"
            variant="ghost-glow"
            size="sm"
            onClick={() => {
              setValue(username ?? '');
              setError(null);
              setOpen(true);
            }}
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden />
            Edit
          </Button>
        </div>
      </div>

      {notice ? (
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden />
          {notice}
        </p>
      ) : null}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="border-border bg-card">
          <DialogHeader>
            <DialogTitle>Update GitHub username</DialogTitle>
            <DialogDescription>
              The username must match the account you will sign in to GitHub with. Saving
              re-sends the collaborator invite to the repository.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="github-username">GitHub username</Label>
              <Input
                id="github-username"
                value={value}
                onChange={(event) => setValue(event.target.value)}
                placeholder="octocat"
                autoComplete="off"
                spellCheck={false}
                aria-describedby={error ? 'github-username-error' : undefined}
              />
              {error ? (
                <p id="github-username-error" className="text-sm text-red-400">
                  {error}
                </p>
              ) : null}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" variant="gradient" disabled={isPending}>
                {isPending ? 'Saving…' : 'Save and re-send invite'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
