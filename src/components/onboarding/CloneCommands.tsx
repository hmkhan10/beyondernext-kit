'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * The four commands the buyer runs after checkout. Kept as data so the
 * "copy all" button can join them back up.
 *
 * NEXT_PUBLIC_REPO_URL is the seller's own repository — set it in .env.local
 * (or Vercel) and the clone block follows. No `.git` suffix, please.
 */
const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL ?? 'https://github.com/hmkhan10/beyondernext';

const COMMANDS = [
  `git clone ${REPO_URL}.git`,
  'cd beyondernext',
  'npm install',
  'npm run setup',
] as const;

async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API is blocked on insecure origins. Falling back to a
    // hidden textarea keeps the button working instead of failing silently.
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch {
      return false;
    }
  }
}

export function CloneCommands() {
  const [copied, setCopied] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  async function copy(text: string) {
    const ok = await writeClipboard(text);
    setFailed(!ok);
    if (!ok) return;

    setCopied(text);
    window.setTimeout(() => setCopied((current) => (current === text ? null : current)), 2000);
  }

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950">
        <div className="flex items-center gap-1.5 border-b border-zinc-800 px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" aria-hidden />
          <span className="h-2.5 w-2.5 rounded-full bg-yellow-500/70" aria-hidden />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" aria-hidden />
          <span className="ml-3 truncate font-mono text-xs text-zinc-500">beyondernext — zsh</span>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto h-7 px-2 text-zinc-400 hover:text-zinc-100"
            onClick={() => copy(COMMANDS.join('\n'))}
          >
            {copied === COMMANDS.join('\n') ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden />
            )}
            Copy all
          </Button>
        </div>

        <ol className="divide-y divide-zinc-800/60">
          {COMMANDS.map((command) => (
            <li key={command} className="group flex items-center gap-3 px-4 py-2.5">
              <span className="select-none font-mono text-xs text-zinc-600" aria-hidden>
                $
              </span>
              <code className="min-w-0 flex-1 overflow-x-auto whitespace-pre font-mono text-[13px] leading-6 text-zinc-100">
                {command}
              </code>
              <button
                type="button"
                onClick={() => copy(command)}
                aria-label={`Copy: ${command}`}
                className="shrink-0 rounded p-1.5 text-zinc-500 transition-colors hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {copied === command ? (
                  <Check className="h-4 w-4 text-emerald-500" aria-hidden />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden />
                )}
              </button>
            </li>
          ))}
        </ol>
      </div>

      <p className="text-sm text-zinc-500">
        Run these in the directory where you want the project. <code className="rounded bg-zinc-800 px-1 py-0.5 text-xs text-zinc-300">npm run setup</code>{' '}
        copies the example environment file and installs both workspaces.
      </p>

      {failed ? (
        <p className="text-sm text-red-400">
          Your browser blocked the clipboard. Select the line and copy it manually.
        </p>
      ) : null}
    </div>
  );
}
