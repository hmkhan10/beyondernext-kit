# Your App

Production-ready Next.js SaaS starter with auth, payments, and a dashboard already connected.

## Requirements

| | |
| --- | --- |
| Node | 22 or newer (`setup.sh` refuses older versions) |
| Package manager | npm, lockfile is `package-lock.json` |
| Supabase project | https://supabase.com/dashboard |
| Accounts for optional features | Clerk, a payment provider, Upstash |

## Getting Started

### 1. Install dependencies

```bash
npm run setup -- --data=tanstack
```

`setup.sh` refuses Node versions older than 22, copies `.env.example` to `.env.local`
without overwriting an existing copy, prints a warning when the copy still carries
placeholder credentials, and installs from the nearest npm workspace root when the kit
is inside one. A standalone clone has no parent workspace and no lockfile, so the
script falls back to `npm install` in the kit directory.

The optional `--data` flag picks your client data layer and prunes the other one
before install: `--data=nextjs` keeps SWR, `--data=tanstack` keeps TanStack Query.
Without the flag the kit keeps both. See [Data fetching](#data-fetching).

Manual equivalent:

```bash
npm ci
cp .env.example .env.local
```

### 2. Configure environment

Every variable the kit reads:

| Variable | Required | Where to get it |
| --- | --- | --- |
| `AUTH_PROVIDER` | yes | `supabase` or `clerk` |
| `NEXT_PUBLIC_SUPABASE_URL` | always | Supabase Dashboard -> Project Settings -> API -> Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | always | Same page, `anon` `public` key |
| `SUPABASE_SERVICE_ROLE_KEY` | always | Same page, `service_role` key. Server only, never send it to the browser |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | only with `AUTH_PROVIDER=clerk` | https://dashboard.clerk.com -> API keys |
| `CLERK_SECRET_KEY` | only with `AUTH_PROVIDER=clerk` | Same page, secret key |
| `STRIPE_SECRET_KEY` | for billing | https://dashboard.stripe.com -> Developers -> API keys |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | for billing | Same page, publishable key |
| `STRIPE_PRICE_PRO` | for billing | Stripe Dashboard -> Products -> the pro price id |
| `STRIPE_PRICE_ENTERPRISE` | for billing | Same, enterprise price id |
| `STRIPE_WEBHOOK_SECRET` | for billing | Webhook endpoint pointing at `/api/webhooks/payment` |
| `PAYMENT_WEBHOOK_SECRET` | for non-Stripe providers | Plain HMAC secret for `/api/webhooks/payment` with `x-signature` |
| `WHOP_WEBHOOK_SECRET` | for `/api/webhooks/whop` | Whop dashboard -> webhooks |
| `POLAR_WEBHOOK_SECRET` | for `/api/webhooks/polar` | Polar dashboard -> Settings -> Webhooks |
| `DODO_WEBHOOK_SECRET` | for `/api/webhooks/dodopay` | Dodo dashboard -> Developer -> Webhooks |
| `LEMONSQUEEZY_WEBHOOK_SECRET` | for `/api/webhooks/lemonsqueezy` | Lemon Squeezy -> Settings -> Webhooks (the signing secret, not the API key) |
| `PADDLE_WEBHOOK_SECRET` | for `/api/webhooks/paddle` | Paddle -> Developer Tools -> Notifications |
| `PAYPAL_WEBHOOK_ID` | for `/api/webhooks/paypal` | PayPal Developer Dashboard -> Webhooks |
| `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET` | for `/api/webhooks/paypal` | Same dashboard -> Apps & Credentials |
| `*_PRO`, `*_ENTERPRISE` | optional, per provider | Product, variant, price or plan id that maps a purchase to a plan. The exact names are in `.env.example` |
| `RESEND_API_KEY` | for email | https://resend.com -> API keys |
| `EMAIL_FROM` | for email | Sender, use a domain you verified in Resend |
| `CRON_SECRET` | for `/api/cron/emails` | Any long random string, also set on the Vercel project. Unset, and the drain refuses to run |
| `UPSTASH_REDIS_REST_URL` | production | https://upstash.com -> Redis -> REST |
| `UPSTASH_REDIS_REST_TOKEN` | production | Same page |
| `NEXT_PUBLIC_APP_URL` | yes | The public origin, `http://localhost:3000` in dev |
| `NEXT_PUBLIC_SITE_NAME` | no | Display name used in metadata |

Supabase is the only hard requirement. Billing and email degrade honestly when
unconfigured: the Billing page replaces its buttons with a note, and the email
queue is written but never sent.

`src/lib/env.ts` exports `isSettled()`, which returns `false` for the shipped
placeholders. The root layout uses it to render a red banner, and both Supabase
clients use it to fail with a setup message instead of silently pointing at a
fake project.

### 3. Set up the database

Run these steps in order. Each step is safe to re-run.

1. Open Supabase SQL Editor -> New query
2. Paste the entire contents of `supabase/schema.sql` and run it
3. Generate database types from the schema you just applied:

```bash
npm run db:types   # replace YOUR_PROJECT_ID with your Supabase project id
```

4. Confirm the generated file matches the checked-in one:

```bash
npm run db:types:diff
```

`npm run db:migrate` prints this runbook if you forget the order.

### 4. Run locally

```bash
npm run dev
```

Open http://localhost:3000.

## Project Structure

```
src/
├── app/
│   ├── (auth)/
│   │   ├── login/                 sign in page
│   │   └── signup/                create account page
│   ├── (dashboard)/               protected dashboard, billing and settings
│   ├── api/
│   │   ├── billing/               checkout and customer portal sessions
│   │   ├── cron/emails/           outbox drain, guarded by CRON_SECRET
│   │   ├── dashboard/stats/       authenticated dashboard counts
│   │   └── webhooks/              Stripe, membership and provider webhooks
│   ├── faq/                       FAQ page with FAQPage JSON-LD
│   ├── page.tsx                   landing page
│   ├── layout.tsx                 fonts, metadata, JSON-LD, env preflight
│   ├── error.tsx                  error boundary with setup guidance
│   ├── loading.tsx                route loading state
│   ├── not-found.tsx              404 page
│   └── globals.css                design tokens
├── components/
│   ├── auth/                      OAuth buttons
│   ├── billing/                   upgrade and manage billing buttons
│   ├── dashboard/                 dashboard stats panel
│   ├── settings/                  profile settings form
│   ├── ui/                        shadcn/ui primitives
│   ├── design/                    pre-styled sections (DashboardShell, PricingCard, EmptyState)
│   └── seo/                       JSON-LD structured data, FAQ component
├── lib/
│   ├── auth/get-user.ts           unified auth helper
│   ├── auth/route-guard.ts        401 and 400 helpers for API routes
│   ├── billing/                   plans, Stripe client, adapters, table writes
│   ├── email/                     templates, queueEmail, drainOutbox
│   ├── env.ts                     isSettled() placeholder detection
│   ├── rate-limit.ts              shared store or in-memory limiter
│   ├── supabase/                  client, server, admin, types
│   ├── hooks/                     data hooks (SWR + TanStack Query)
│   └── seo.ts                     metadata helper
├── middleware.ts                  dual-auth route protection, auth pages only

supabase/
├── schema.sql                     database schema with RLS
└── smoke.sql                      schema assertions used by CI

scripts/check-db-types.mjs         schema versus types drift check
docs/                              billing, email, database, deployment, verification
```

## Auth

Set `AUTH_PROVIDER` in `.env.local`:

- `supabase`: Uses Supabase Auth with cookie-based sessions
- `clerk`: Uses Clerk with `clerkMiddleware`

Both providers write to the same `profiles` table. The unified `getUser()` helper in
`src/lib/auth/get-user.ts` returns a consistent shape regardless of provider.

## Billing

Stripe checkout, a customer portal, subscription state and payment history are
wired end to end. Full guide: [docs/billing.md](docs/billing.md).

```
POST /api/billing/checkout     creates a Stripe Checkout session
POST /api/billing/portal       opens the Stripe customer portal
POST /api/webhooks/payment     Stripe events, or HMAC from other providers
POST /api/webhooks/whop        Whop membership events
POST /api/webhooks/polar       Polar events
POST /api/webhooks/dodopay     Dodo Payments events
POST /api/webhooks/lemonsqueezy  Lemon Squeezy events
POST /api/webhooks/paddle      Paddle Billing events
POST /api/webhooks/paypal      PayPal events
GET  /api/dashboard/stats      account counts, requires a signed-in user
GET  /api/cron/emails          drains the email outbox, guarded by CRON_SECRET
```

The `/billing` page shows the current plan, the renewal date, recent payments
and per-plan upgrade buttons.

What the Stripe webhook guarantees:

- Signature verified with `stripe.webhooks.constructEvent` before anything is
  parsed.
- Every event recorded in `webhook_events`, which has a unique index on
  `(provider, event_id)`, so Stripe's retries cannot double grant a plan.
- A failed event releases its claim and answers `500`, so Stripe retries it.
- `subscriptions`, `payments` and `profiles.plan` are written with the service
  role. Those tables have RLS enabled and no policies, so no client can write
  them.
- `invoice.paid` and `invoice.payment_failed` queue email through
  `email_outbox`, so a receipt is not lost to a provider outage.

Without Stripe configured the Billing page shows a plain note instead of
buttons, and both billing routes answer `400` with the missing variable.

### Other providers

Polar, Dodo Payments, Lemon Squeezy, Paddle and PayPal each have a route and an
adapter in `src/lib/billing/providers/`. They share one interface: verify the
request, parse it into the same normalised event, then claim and write through
`src/lib/billing/provider-webhook.ts`. Adding a provider means one adapter file,
one registry entry, one route file and its secret in `.env.example`.

Each route answers `503` until its signing secret is set, so a provider you do
not use stays closed rather than accepting unsigned requests. PayPal verifies
through its own API and therefore needs `PAYPAL_CLIENT_ID`,
`PAYPAL_CLIENT_SECRET` and `PAYPAL_WEBHOOK_ID`.

## Email

Transactional mail is queued into `email_outbox` and sent by the drain in
`src/lib/email/index.ts`. Full guide: [docs/email.md](docs/email.md).

```bash
RESEND_API_KEY=re_...
EMAIL_FROM=Your App <onboarding@resend.dev>
CRON_SECRET=a-long-random-string
```

Three templates ship: `welcome` (queued by the sign-up trigger), `receipt` and
`payment_failed`. The queue is drained right after the action that produced the
mail, and `/api/cron/emails` runs daily as the backstop for retries.

## Rate limiting

`/login` and `/signup` allow 10 attempts per IP per minute.

- With `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` set, counters live in
  Redis and every serverless instance sees one shared budget.
- Without them the limiter falls back to an in-memory `Map`. That is fine locally. In
  production each isolate keeps its own counts, so the real budget becomes 10 per
  instance and scales with your instance count.

Set the Upstash variables before you deploy.

## Data fetching

Client-side fetching ships with two libraries in the repo, and one in your clone.
Pick an edition with `--data=` during setup (see [Keeping one flavor](#keeping-one-flavor))
and the other library is deleted. Until then, use whichever you prefer per page:

- **SWR** (default, used by the dashboard panel): `useDashboardStats()` from
  `src/lib/hooks/use-dashboard-stats.ts`.
- **TanStack Query**: `useDashboardStatsTanstack()` and the generic
  `useApiQuery(key, url)` from `src/lib/hooks/use-dashboard-stats-tanstack.ts`.

`QueryClientProvider` is mounted in `src/components/providers/ReactQueryProvider.tsx`
and wrapped once by `AppProviders`, with the client created lazily per session so no
cache state leaks between users during server rendering. Both libraries share
`src/lib/fetcher.ts` and the same behavior: no refetch on window focus, 5s of
dedupe/staleTime, one retry.

Server components should keep using Supabase directly; neither library is needed there.

### Keeping one flavor

A clone only needs one of the two. `scripts/select-data-stack.mjs` deletes the other
library's hook file, its provider, its entry in `package.json` and the doc lines that
describe it, so nothing half-installed is left behind:

```bash
npm run stack:nextjs     # keeps SWR, removes TanStack Query
npm run stack:tanstack   # keeps TanStack Query, removes SWR
```

Both files export a hook named `useDashboardStats` with the same return shape, which is
why switching is a delete and a rename rather than a rewrite of every component import.
Run `npm install` afterwards, or let `npm run setup -- --data=...` do both in order.

## UI components

Every `@radix-ui/*` dependency must have a matching wrapper in `src/components/ui/`.
Adding a Radix package without its wrapper leaves imports broken out of the box:

```bash
npx shadcn@latest add popover checkbox textarea alert progress calendar command scroll-area
```

## Deployment

Full checklist: [docs/deployment.md](docs/deployment.md).

1. Push to GitHub
2. Import into Vercel (root directory: project root, or this folder inside a workspace)
3. Copy every variable from the environment table above into Vercel Environment Variables
4. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, otherwise rate limits are
   per instance
5. Register the webhook URL in the Stripe dashboard and put the signing secret in
   `STRIPE_WEBHOOK_SECRET`
6. Set `CRON_SECRET` on the project, which `vercel.json` sends to `/api/cron/emails`
7. Verify your sending domain in Resend, then set `EMAIL_FROM`
8. Confirm the deployed database matches `supabase/schema.sql`, then run
   `npm run db:types:diff` in CI

## Checks and CI

```bash
npm run check   # lint, typecheck, db:types:check, build
```

`.github/workflows/ci.yml` runs the same four commands plus a schema smoke test
against PostgreSQL 16, which applies `supabase/schema.sql` and asserts the
contract the app depends on: sign-up writes both rows, the billing tables are
invisible to client roles, and the event ledger rejects replays.

Details: [docs/verification.md](docs/verification.md).

## AI-native development

The kit ships the operating system for the AI that builds on top of it, not
just code. Every clone contains:

- `.inloop`, `.cursorrules`, `CLAUDE.md`, `AGENTS.md`, `.windsurfrules`, and
  `.github/copilot-instructions.md`, which force any AI assistant to follow the
  in-loop protocol (research, validate, think, plan, design, code, verify,
  repeat) and to get your approval before schema, auth, webhook, dependency, or
  deploy changes.
- MCP configuration for the Stitch design server (`.cursor/mcp.json`, `.mcp.json`,
  `.gemini/settings.json`, `opencode.json`), so the AI designs pages live with
  `generate_screen_from_text` and `get_screen_code` instead of guessing layouts.
  VS Code is the only tool without a shipped config file; add `.vscode/mcp.json`
  yourself as described in [docs/ai.md](docs/ai.md).

One-time setup:

```bash
npx @_davideast/stitch-mcp init   # authenticate Stitch
# then set STITCH_API_KEY in .env.local to skip OAuth on later runs
```

Full guide: [docs/ai.md](docs/ai.md).

## Documentation

| Guide | |
| --- | --- |
| [Billing](docs/billing.md) | Stripe setup, webhook behaviour, adding a plan |
| [Email](docs/email.md) | Outbox, Resend, cron, adding a template |
| [Database](docs/database.md) | Tables, RLS model, type drift checks |
| [Deployment](docs/deployment.md) | Vercel, environment, post-deploy checklist |
| [Verification](docs/verification.md) | CI jobs and how to run them locally |

## Troubleshooting

| Error | Fix |
| --- | --- |
| Red banner listing `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Copy `.env.example` to `.env.local`, fill the Supabase block, restart |
| `Missing or placeholder NEXT_PUBLIC_SUPABASE_URL` | Same as above. Placeholders are rejected on purpose |
| `PGRST205: Could not find the table 'public.profiles'` | Run `supabase/schema.sql` in SQL Editor |
| `42703: column ... does not exist` | The database is behind the code. Re-run `supabase/schema.sql`, it is idempotent |
| `no unique or exclusion constraint matching the ON CONFLICT specification` | Re-run `supabase/schema.sql`, it creates `profiles_email_idx` |
| `violates check constraint for column "plan"` | `plan` accepts `free`, `pro`, or `enterprise` only |
| `429 Too many requests` on login | Expected after 10 attempts per minute. Raise the budget in `src/lib/rate-limit.ts` or configure Upstash |
| `Node 22+ required` from `setup.sh` | Upgrade Node, then re-run `npm run setup` |
| `npm warn EBADENGINE` | npm is telling you the same thing. The kit declares `engines.node >= 22` |
| Lint errors after adding a component | Run `npm run lint:fix`, then check that the new `@radix-ui/*` package has a wrapper in `src/components/ui/` |
| `Billing is not configured yet` on `/billing` | Set `STRIPE_SECRET_KEY` and `STRIPE_PRICE_PRO`, restart |
| `401 Unauthorized` from a billing route | Sign in first, billing routes require a session just like the pages |
| `Invalid signature` logged by `/api/webhooks/payment` | `STRIPE_WEBHOOK_SECRET` does not match the endpoint. Copy it again from Stripe |
| Webhook answers `400` saying Stripe is not configured | Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` |
| Plan did not change after a test checkout | Check `webhook_events` for the event, then `last_error` in logs. A duplicate event id is skipped on purpose |
| Receipt email never arrives | `select status, last_error from public.email_outbox`, then check `RESEND_API_KEY` and `EMAIL_FROM` |
| Cron returns `401 Unauthorized` | `CRON_SECRET` is set on the project but the request did not send it, or the reverse |
| Cron returns `503` | `CRON_SECRET` is unset, so the drain refuses to run rather than sit open |
| `permission denied for table email_outbox` outside server code | Expected, RLS has no policies on purpose. Use the service role only in server routes |
