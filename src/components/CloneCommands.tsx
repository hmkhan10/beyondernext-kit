'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';

const REPO_URL = process.env.NEXT_PUBLIC_REPO_URL ?? 'https://github.com/hmkhan10/beyondernext-kit';
const CLONE_CMD = `git clone ${REPO_URL}.git`;
const INSTALL_CMD = 'cd beyondernext-kit && npm install && npm run dev';

export function CloneCommands() {
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-stone-800 bg-stone-900/50 p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-stone-400">Clone</p>
          <Button type="button" variant="ghost" size="sm" onClick={() => copy(CLONE_CMD)}>
            {copied === CLONE_CMD ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied === CLONE_CMD ? 'Copied' : 'Copy'}
          </Button>
        </div>
        <p className="mt-1 break-all font-mono text-sm text-stone-200">{CLONE_CMD}</p>
      </div>

      <div className="rounded-lg border border-stone-800 bg-stone-900/50 p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-stone-400">Install & Run</p>
          <Button type="button" variant="ghost" size="sm" onClick={() => copy(INSTALL_CMD)}>
            {copied === INSTALL_CMD ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied === INSTALL_CMD ? 'Copied' : 'Copy'}
          </Button>
        </div>
        <p className="mt-1 break-all font-mono text-sm text-stone-200">{INSTALL_CMD}</p>
      </div>
    </div>
  );
}
