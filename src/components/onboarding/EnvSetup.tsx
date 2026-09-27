'use client';

import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

const COPY_COMMAND = 'cp .env.example .env.local';

/** Where every key in .env.example comes from. Order matches the file. */
const KEY_SOURCES: Array<{ group: string; items: Array<{ key: string; where: string }> }> = [
  {
    group: 'Supabase — required',
    items: [
      {
        key: 'NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY',
        where: 'Supabase Dashboard → Project Settings → API. Both are on that page.',
      },
      {
        key: 'SUPABASE_SERVICE_ROLE_KEY',
        where: 'Same page, under the `service_role` secret. Server-only — never expose it to the browser.',
      },
    ],
  },
  {
    group: 'GitHub — private repository',
    items: [
      {
        key: 'GITHUB_TOKEN',
        where: 'GitHub → Settings → Developer settings → Personal access tokens, with the `repo` scope.',
      },
      {
        key: 'GITHUB_REPOSITORY',
        where: '`owner/name` of the repository buyers are invited to.',
      },
    ],
  },
  {
    group: 'Payments — pick one provider',
    items: [
      {
        key: 'STRIPE_SECRET_KEY',
        where: 'Stripe Dashboard → Developers → API keys. Use the test key first.',
      },
      {
        key: 'STRIPE_WEBHOOK_SECRET',
        where: 'Stripe Dashboard → Developers → Webhooks → your endpoint → Signing secret. Blank until the endpoint exists.',
      },
      {
        key: 'STRIPE_PRO_PRICE_ID',
        where: 'Stripe Dashboard → Products → Pro → Pricing → the price ID.',
      },
      {
        key: 'LEMONSQUEEZY_STORE_DOMAIN, _PRO_VARIANT_ID, _WEBHOOK_SECRET',
        where: 'Store settings for the domain, the product page for the variant, the webhooks page for the secret.',
      },
      {
        key: 'PAYMENT_PROVIDER',
        where: 'Optional. Set it only if more than one provider block is filled in and you need to choose.',
      },
    ],
  },
];

export function EnvSetup() {
  const [copied, setCopied] = useState(false);

  async function copyCommand() {
    try {
      await navigator.clipboard.writeText(COPY_COMMAND);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-4">
      <Accordion type="single" collapsible defaultValue="copy" className="rounded-md border border-border px-4">
        <AccordionItem value="copy" className="border-b-border last:border-b-0">
          <AccordionTrigger className="py-4 text-foreground hover:text-foreground">
            Copy <code className="mx-1 rounded bg-accent px-1 py-0.5 text-xs">.env.example</code> to{' '}
            <code className="mx-1 rounded bg-accent px-1 py-0.5 text-xs">.env.local</code>
          </AccordionTrigger>
          <AccordionContent className="space-y-3 text-muted-foreground">
            <p>
              All configuration lives in <code className="rounded bg-accent px-1 py-0.5 text-xs text-foreground">apps/kit/.env.local</code>.
              Git ignores it, so your keys never leave your machine.
            </p>

            <div className="flex items-center gap-3 rounded-md border border-border bg-background px-3 py-2">
              <span className="select-none font-mono text-xs text-muted-foreground" aria-hidden>
                $
              </span>
              <code className="flex-1 font-mono text-[13px] text-foreground">{COPY_COMMAND}</code>
              <button
                type="button"
                onClick={copyCommand}
                aria-label="Copy command"
                className="rounded p-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-500" aria-hidden />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden />
                )}
              </button>
            </div>

            <p className="text-muted-foreground">
              <code className="rounded bg-accent px-1 py-0.5 text-xs text-foreground">npm run setup</code>{' '}
              in Step 2 already does this for you — run it by hand only if you skipped that step.
            </p>
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="keys" className="border-b-border last:border-b-0">
          <AccordionTrigger className="py-4 text-foreground hover:text-foreground">
            Where to find each key
          </AccordionTrigger>
          <AccordionContent className="space-y-5 text-muted-foreground">
            {KEY_SOURCES.map((group) => (
              <div key={group.group}>
                <p className="text-sm font-medium text-foreground">{group.group}</p>
                <ul className="mt-2 space-y-2">
                  {group.items.map((item) => (
                    <li key={item.key} className="flex gap-2.5 text-sm leading-relaxed">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted-foreground" aria-hidden />
                      <span>
                        <code className="rounded bg-accent px-1 py-0.5 text-xs text-foreground">
                          {item.key}
                        </code>{' '}
                        — {item.where}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            <p className="text-sm text-muted-foreground">
              The full list, including Whop, Polar, Paddle and PayPal, is in{' '}
              <code className="rounded bg-accent px-1 py-0.5 text-xs text-foreground">
                apps/kit/README.md
              </code>
              .
            </p>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <p className="text-sm text-muted-foreground">
        Supabase is the only hard requirement. The app boots without payment keys — checkout
        simply stays disabled until you add one — and without <code className="rounded bg-accent px-1 py-0.5 text-xs text-foreground">GITHUB_TOKEN</code> the
        invite badge just stays on Pending.
      </p>
    </div>
  );
}
