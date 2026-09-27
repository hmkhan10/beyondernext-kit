# Beyondernext Kit

A Next.js 15 app with auth, payments, analytics, and a protected dashboard
already connected. The goal is that your first commit adds product code, not
session-refresh logic.

Everything below assumes you just cloned the repo and have never run this
before.

**During checkout, you will be prompted to enter your GitHub username. This is
required to automatically grant you access to the private repository.**

Once you are in, the onboarding hub at `/` shows your username, the clone
commands and the environment steps; `/settings` lets you change any of it later.

---

## What's wired

| Area      | What you get                                                                                                                                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Auth      | Supabase SSR: browser/server/admin clients, middleware session refresh, route protection, login, signup, forgot/reset password, OAuth callback     |
| Payments  | Seven providers behind one adapter layer — Stripe, Lemon Squeezy, Whop, Polar, DodoPay, PayPal, Paddle — all writing the same columns   |
| Entitlement | one function, `hasProAccess()`, in `src/lib/billing.ts`                                                                                         |
| Analytics | Firebase, lazy-loaded, silently disabled when the env vars are missing, `page_view` fired on every route change                                   |
| UI        | Tailwind + shadcn/ui (14 components) + Framer Motion, dark mode via `next-themes`                                                            |
| Jobs      | Vercel Cron with a bearer check, plus a nightly sweep for lapsed subscriptions                                                                    |

**Requirements:** Node 20+ (22 recommended — `@supabase/supabase-js` is
dropping Node 20), a free Supabase project. A payment provider only if you
charge money. Firebase only if you want analytics.

---

## Quick start

The four commands the onboarding hub gives you after checkout:

```bash
git clone https://github.com/hmkhan10/beyondernext.git
cd beyondernext
npm install
npm run setup   # copies .env.example -> .env.local, installs the workspaces
```

Edit `apps/kit/.env.local` — the Supabase block is the only hard requirement —
then:

```bash
npm run dev
```

Open http://localhost:3000.

`npm run setup` runs `apps/kit/setup.sh`. Doing it by hand is the same thing:
`cp apps/kit/.env.example apps/kit/.env.local`, `npm install`, `npm run dev`.

`npm run build` works before you configure anything. You'll see a
`[supabase] ... not set` line in the output and auth won't function, but it
won't fall over.

---

## Project structure

```
apps/kit/src/
├── app/
│   ├── (auth)/                 login · signup · forgot-password · reset-password
│   ├── (auth)/auth/callback/   OAuth / magic-link code exchange
│   ├── (dashboard)/            protected routes, server-checked
│   │   ├── page.tsx            onboarding hub — invite check, clone, env setup
│   │   ├── settings/           GitHub username, password, billing
│   │   ├── dashboard/          demo overview · users · analytics · billing · settings
│   │   └── layout.tsx          the gate + DashboardShell
│   ├── api/
│   │   ├── webhooks/[provider]/  one endpoint, all seven providers
│   │   └── cron/nightly/
│   ├── layout.tsx              fonts, metadata, providers
│   └── globals.css             design tokens + demo utilities
├ components/
│   ├── ui/                     shadcn/ui (copy-paste, edit freely)
│   ├── dashboard/              shell, sidebar, charts, tables, settings tabs
│   └── providers/              theme + analytics
├ lib/
│   ├── supabase/               client.ts · server.ts · admin.ts
│   ├── payments/               one adapter per provider + shared dispatch
│   ├── firebase.ts
│   ├── billing.ts              the one place that decides "is this user pro"
│   ├── mock-data.ts            sample series, tables and metrics for the demo
│   └── validations.ts          zod schemas at every user-facing edge
├── middleware.ts               session refresh + route protection
└── ../../supabase/schema.sql   paste this into Supabase
```

The `admin.ts` client uses the service role key. It's marked `import 'server-only'`
so the bundler fails loudly if it ever drifts into a component.

---

## The demo dashboard

Five routes under `(dashboard)/dashboard`, all gated by the layout and all
reading `getProfile()` before they render:

| Route                    | What it shows                                                             |
| ------------------------ | ------------------------------------------------------------------------- |
| `/dashboard`             | four stat cards, 30-day area chart, traffic donut, top pages, recent signups |
| `/dashboard/users`       | searchable / sortable / paginated table, add-user dialog, suspend and remove |
| `/dashboard/analytics`   | date-range picker, eight metric cards, multi-series line chart, CSV + PDF export |
| `/dashboard/billing`     | the real billing page — checkout, portal, `profiles` row                   |
| `/dashboard/settings`    | tabs: profile and notifications, billing summary, team roles, API keys     |

The numbers come from `src/lib/mock-data.ts`: deterministic series computed in
UTC so server and client render the same labels, plus the rows for the tables.
There is no API behind them. Replace the import and the components keep
working — `StatCard`, `ChartCard`, `DataTable`, `charts.tsx` and
`DateRangePicker` all take their data as props.

Two things worth knowing before you edit:

- `DataTable` owns sorting and pagination; the page above it owns filtering.
  The search input stays outside the table so it is visible next to the results.
- The shell (`components/dashboard/DashboardShell.tsx`) holds the collapse
  flag and the route transition. `(dashboard)/layout.tsx` stays a server
  component that reads the profile and passes it down as props.

---

## Environment variables

Copy `.env.example` to `.env.local`. Nothing else is read.

| Variable                              | Where to get it                                                            | Required |
| ------------------------------------- | -------------------------------------------------------------------------- | -------- |
| `NEXT_PUBLIC_SUPABASE_URL`            | Supabase → Settings → API → Project URL                                    | yes      |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`       | Same page → `anon` `public`                                                 | yes      |
| `SUPABASE_SERVICE_ROLE_KEY`           | Same page → `service_role` (secret, server only)                           | yes      |
| `GITHUB_TOKEN`                        | GitHub → Settings → Developer settings → Personal access tokens (`repo`)   | for repo |
| `GITHUB_REPOSITORY`                   | `owner/name` of the repository buyers are invited to                       | for repo |
| `NEXT_PUBLIC_REPO_URL`                | clone URL shown in onboarding, without the `.git` suffix                   | no       |
| `PAYMENT_PROVIDER`                     | which block of payment vars below to use (`stripe` by default if it's set) | no       |
| Payment vars                           | `.env.example` has a block per provider — fill in **one** block            | for sales |
| `NEXT_PUBLIC_FIREBASE_*`              | Firebase console → Project settings → Your apps → SDK setup                | no        |
| `CRON_SECRET`                         | any long random string; set in Vercel, not locally                         | for cron  |
| `NEXT_PUBLIC_APP_URL`                 | `http://localhost:3000` locally, your domain in prod                       | no        |

`.env.local` is gitignored. Vercel does **not** read it — copy the values into
the project's Environment Variables by hand when you deploy.

---

## Repository access

Buyers get read-only access to `GITHUB_REPOSITORY` — they can clone it, they
cannot push to it.

The invite is a `PUT /repos/{owner}/{repo}/collaborators/{username}` with
`permission: 'pull'`, sent from two places:

1. **The payment webhook.** When an event flips a profile to `pro`,
   `applySubscription()` calls `grantRepoAccessForUser()`, which reads the
   `github_username` already on the row and sends the invite. If the row has
   no username yet, it logs and waits — nothing fails.
2. **Step 1 of the onboarding hub** (and the same form in `/settings`).
   Entering or correcting a username sends the invite immediately and updates
   the badge: `Access granted`, `Pending` or `Invite failed`.

A missing `GITHUB_TOKEN` is not fatal: the badge stays on `Pending` and says
so. The `pull` permission is the whole security model here, so don't change it
unless you want buyers writing to your repository.

---

## 1. Supabase — do this first

### Create a project

1. <https://supabase.com/dashboard> → **New project**
2. Pick a name, a database password, and a region near you.
3. Wait about a minute for provisioning.

### Copy the keys

**Settings → API**:

- **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
- **anon public** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **service_role** (the one marked *secret*) → `SUPABASE_SERVICE_ROLE_KEY`

The service role key bypasses row level security. It goes in a server-only
variable, never in a `NEXT_PUBLIC_` one. Anything with `NEXT_PUBLIC_` is
compiled into the browser bundle and is visible to anyone with devtools open.

### Create the tables

**SQL Editor → New query** → paste the entire contents of
`supabase/schema.sql` → **Run**.

What that file does, and why it's shaped that way:

- creates the `profiles` table, keyed to `auth.users`
- creates a trigger so every new sign-up gets a profile row automatically
- enables RLS and lets a user read and update **only their own row**
- **revokes `UPDATE` on every column except `email` and `updated_at`**

That last one is the part people skip. RLS decides *which row* you can touch;
column grants decide *what you can change in it*. Without the revoke, a user
can run `update profiles set plan = 'pro' where id = auth.uid()` — the policy
says yes, because it is their own row.

### Point Supabase at your app

**Authentication → URL Configuration**:

- **Site URL**: `http://localhost:3000` (change to your domain when you deploy)
- **Redirect URLs**: add
  - `http://localhost:3000/auth/callback`
  - `https://yourdomain.com/auth/callback`

Miss this and Google login "succeeds", then bounces to a blank page with no
error anywhere. It is the single most common support question for this stack.

### Email confirmation

**Authentication → Providers → Email** → "Confirm email" is **on** by default.
Turn it off while you develop, turn it on before you launch. With it on, sign-up
returns a "check your inbox" message instead of a session, and the signup page
handles that case already.

### Google login (optional)

1. <https://console.cloud.google.com> → new project
2. **APIs & Services → OAuth consent screen** → External → fill in the app name
   and your email. Add yourself under **Test users** while in testing mode.
3. **Credentials → Create credentials → OAuth client ID → Web application**
4. **Authorized redirect URI**: `https://<project-ref>.supabase.co/auth/v1/callback`
   (the project ref is the first part of your Supabase URL)
5. Copy the client ID and secret
6. Supabase → **Authentication → Providers → Google** → enable → paste both →
   Save

---

## 2. Stripe

### Keys

<https://dashboard.stripe.com/test/apikeys> → reveal **Secret key** →
`STRIPE_SECRET_KEY`. Make sure you're in **Test mode** (toggle top-right).

The publishable key is only needed if you embed checkout in your own page. This
kit uses Stripe's hosted page, so you can leave it blank.

### Product and price

**Product catalog → Add product**:

- name: `Pro`
- pricing model: **Recurring**, monthly, e.g. `10 USD`
- **Create price**, then open it and copy the ID starting with `price_` →
  `STRIPE_PRO_PRICE_ID`

The checkout helper uses `mode: 'subscription'`, so it expects a recurring
price. Selling a lifetime licence instead? Change `mode` in
`src/lib/payments/stripe.ts` and drop the `customer.subscription.*` handlers —
`checkout.session.completed` is the only one you'd still need.

### The webhook — the step people skip

**Developers → Webhooks → Add endpoint**:

- **Endpoint URL**: `https://yourdomain.com/api/webhooks/stripe`
- **Listen to events** → select:
  - `checkout.session.completed`
  - `customer.subscription.created`
  - `customer.subscription.updated`
  - `customer.subscription.deleted`
  - `invoice.paid`
  - `invoice.payment_failed`
- Create it, then copy the **Signing secret** (`whsec_...`) →
  `STRIPE_WEBHOOK_SECRET`

Without this, checkout succeeds, the customer pays, and your database never
finds out. They stay on the free plan forever and you get an angry email.

### Test it locally

Stripe's CLI forwards events to your machine:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

Copy the `whsec_...` it prints into `.env.local` and restart `npm run dev`.
Note that a local endpoint and a dashboard endpoint have **different** signing
secrets — this is the usual cause of `Invalid signature`.

Then buy your own product with `4242 4242 4242 4242`, any future expiry, any
CVC. You want a `200` and `{"received":true}` in the forwarded events, and a
`pro` row in `profiles` afterwards.

### Customer portal

**Settings → Billing → Customer portal → Enable.** Turn on cancel / pause if
you want self-serve churn. The "Manage billing" button on
`/dashboard/billing` opens it — no code needed, Stripe hosts the page.

---

## 3. Choosing a payment provider

Every provider goes through the same route:

```
POST /api/webhooks/<provider>      stripe · lemonsqueezy · whop · polar
                                   dodopay · paypal · paddle
```

That's a dynamic segment, so the old `/api/webhooks/stripe` and
`/api/webhooks/lemonsqueezy` URLs still work — nothing in a provider dashboard
needs re-registering if you're upgrading.

Which one you get is decided in this order:

1. `PAYMENT_PROVIDER`, if you set it
2. otherwise the first block of env vars that is complete (Stripe, Lemon
   Squeezy, Whop, Polar, DodoPay, Paddle, PayPal)

Set `PAYMENT_PROVIDER` explicitly once you're on a real domain. A forgotten
Stripe key from an experiment otherwise keeps winning the auto-detect.

All seven write the same `profiles` columns, so `hasProAccess()` and the
billing page don't change when you swap. Attribution works the same way too:
whatever custom data we passed at checkout, then the customer id, then the
email address as a last resort.

### Paying before signup

This is a lifetime purchase, so `billing_period_end` stays null and
`hasProAccess()` treats `plan='pro'` as never expiring. Nothing rolls off on
its own, and no webhook event takes access back either: reversing a lifetime
grant is a manual decision, so `refund.*` is acknowledged and ignored.

A buyer can pay on the public checkout link without ever having created an
account, so the webhook finds no `profiles` row. Failing that request would
make the provider retry for days against a row that is never going to appear,
and dropping it would take their money and give them nothing.

Instead the normalised update is parked in `pending_grants` (see
`supabase/schema.sql`) and the endpoint still returns 200. The grant is
claimed the moment that email gets a session — signup, the email-confirmation
callback, and password login all call `claimPendingGrant()`
(`src/lib/pending-grants.ts`), which copies the stored plan and status onto
the new profile row, deletes the parked record, and sends the GitHub invite.

Whop setup:

- URL: `https://yourdomain.com/api/webhooks/whop`
- events: `membership.activated`, `membership.deactivated`,
  `payment.succeeded`, `payment.failed`, `payment.canceled`
- signing secret → `WHOP_WEBHOOK_SECRET` (the name `WHOP_WEBHOOK_KEY` is
  accepted too)

Anything else in the event list is ignored. `membership.trial_ending_soon`,
`membership.cancel_at_period_end_changed` and the informational `payment.*`
events would otherwise map to a status like `trial_ending_soon` and read as
"not active", downgrading a paying customer mid-renewal.

---

## 4. Lemon Squeezy

If you'd rather have someone else handle merchant-of-record and sales tax:

1. **Settings → Stores** → copy the subdomain (`acme` for
   `acme.lemonsqueezy.com`) → `LEMONSQUEEZY_STORE_DOMAIN`
2. **Products → your product → Variants** → copy the variant ID →
   `LEMONSQUEEZY_PRO_VARIANT_ID`
3. **Webhooks → New webhook**:
   - URL: `https://yourdomain.com/api/webhooks/lemonsqueezy`
   - events: `subscription_created`, `subscription_updated`,
     `subscription_payment_success`, `subscription_payment_failed`,
     `subscription_cancelled`, `subscription_expired`
   - copy the signing secret → `LEMONSQUEEZY_WEBHOOK_SECRET`
4. Delete the Stripe block from `.env.local`

Local testing: their dashboard has no `stripe listen` equivalent, so use
**Webhooks → Send test event** after pointing the endpoint at a deployed URL,
or expose localhost with a tunnel.

---

## 5. The other five

Each one needs the same three things: an id for the thing you're selling, an
API key if checkout is created server-side, and a webhook secret. The exact
dashboard path differs; that's all.

### Whop

1. **Plans → your plan** → copy the plan id → `WHOP_PLAN_ID`
2. **Developer → Webhooks → Add endpoint**:
   `https://yourdomain.com/api/webhooks/whop`
3. Copy the signing secret (it starts with `ws_`) → `WHOP_WEBHOOK_SECRET`
4. Subscribe to `payment.succeeded` and the `membership.*` events
5. Optional: an API token → `WHOP_API_KEY`. With it, checkout is created with
   `metadata.userId` so the webhook can find the user without guessing.
   Without it we fall back to Whop's static plan link, which relies on the
   email match.

### Polar

1. **Products → your product → context menu → Copy Product ID** →
   `POLAR_PRODUCT_ID`
2. **Settings → Access tokens → create one** with checkout write access →
   `POLAR_ACCESS_TOKEN`
3. **Settings → Webhooks → Add endpoint**:
   `https://yourdomain.com/api/webhooks/polar`
4. Copy the secret (`whsec_...`) → `POLAR_WEBHOOK_SECRET`
5. Subscribe to `subscription.created`, `subscription.active`,
   `subscription.updated`, `subscription.canceled`

Polar issues Standard Webhooks secrets for endpoints created after
8 September 2026. If yours is older than that, rotate it — the kit only
implements the current scheme.

### DodoPay

1. **Products → copy the product id** → `DODO_PAYMENTS_PRODUCT_ID`
2. **API keys → copy** → `DODO_PAYMENTS_API_KEY`
3. **Webhooks → Add endpoint**:
   `https://yourdomain.com/api/webhooks/dodopay` → copy the signing key →
   `DODO_PAYMENTS_WEBHOOK_KEY`
4. Subscribe to `subscription.active`, `subscription.renewed`,
   `subscription.canceled`, `subscription.past_due`, `subscription.failed`
5. Testing? Set `DODO_PAYMENTS_MODE=test` so checkout hits their test host

### PayPal

1. <https://developer.paypal.com> → **My Apps & Credentials** → create a
   REST app → copy client id and secret → `PAYPAL_CLIENT_ID`,
   `PAYPAL_CLIENT_SECRET`
2. **Products → Subscriptions → create a plan** (monthly, `10 USD`) → copy the
   `I-xxxx` id → `PAYPAL_PLAN_ID`
3. **Webhooks → Add endpoint**:
   `https://yourdomain.com/api/webhooks/paypal` → subscribe to
   `BILLING.SUBSCRIPTION.ACTIVATED`, `.UPDATED`, `.CANCELLED`, `.EXPIRED`,
   `.SUSPENDED`, `.PAYMENT.FAILED`
4. Copy the **Webhook ID** (different from the endpoint URL) →
   `PAYPAL_WEBHOOK_ID`
5. `PAYPAL_MODE=sandbox` while testing, `live` when you ship

PayPal is the one provider here that can't be verified with a local HMAC —
their signature covers a certificate chain, so each event is checked with an
API call to PayPal. It works, it just means PayPal has to be up when the
webhook arrives.

### Paddle

1. **Catalog → your product → Pricing** → copy the price id (`pri_...`) →
   `PADDLE_PRICE_ID`
2. **Developers → API keys → copy** → `PADDLE_API_KEY`
3. **Developers → Webhooks → Add endpoint**:
   `https://yourdomain.com/api/webhooks/paddle` → copy the secret key →
   `PADDLE_WEBHOOK_SECRET`
4. Subscribe to `subscription.created`, `subscription.activated`,
   `subscription.updated`, `subscription.canceled`, `subscription.past_due`,
   `transaction.completed`
5. Testing? Set `PADDLE_MODE=sandbox` alongside sandbox API keys

Checkout is created server-side (find-or-create the customer, then a
transaction) because that's how `custom_data.userId` gets attached. If that
call ever fails, the error lands in the server log and the billing page
shows `?error=checkout`.

---

## 6. Firebase (optional)

1. <https://console.firebase.google.com> → **Add project**
2. **Project settings → General → Your apps → Web** (`</>` icon) → register
   the app
3. Copy the `firebaseConfig` values into the `NEXT_PUBLIC_FIREBASE_*` vars
4. For `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` you need a GA4 property
   (**Analytics → Settings → Data streams**)

Leave them blank and `logEvent()` becomes a no-op. Nothing crashes, no
hydration errors — that's deliberate, since analytics should never be able to
take the app down.

---

## 7. Vercel Cron

`vercel.json` already registers:

```json
{ "crons": [{ "path": "/api/cron/nightly", "schedule": "0 9 * * *" }] }
```

1. Set `CRON_SECRET` in **Vercel → Project → Settings → Environment
   Variables** to a long random string (`openssl rand -hex 32`).
2. Vercel sends it as `Authorization: Bearer <CRON_SECRET>` on every cron
   request. The route returns `401` for anything else.

Don't skip the secret. Without it the URL is guessable and the handler runs
with your service role key.

What the job does: downgrades anyone still marked `pro` whose
`billing_period_end` has passed. Webhooks drop events — endpoint down, secret
rotated, vendor incident — and this is the net underneath them.

---

## Deploying

1. Push the repo to GitHub.
2. <https://vercel.com> → **Add new → Project** → import it.
3. **Root Directory**: `apps/kit`. Framework preset: Next.js (auto-detected).
4. Copy every value from `.env.local` into **Settings → Environment
   Variables**. Vercel ignores `.env.local`.
5. Supabase → **URL Configuration**: set Site URL and the `/auth/callback`
   redirect to your production domain.
6. Your payment provider → register the **production** webhook URL. A
   localhost endpoint does not fire in production.
7. Deploy, then run one real test purchase against the live webhook.

---

## Swapping Supabase for Clerk

Clerk is in `package.json` but deliberately not wired in. Two auth middlewares
fight over the same requests, so the kit ships with exactly one.

1. In `src/app/layout.tsx`, wrap the tree:

```tsx
import { ClerkProvider } from '@clerk/nextjs';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en" suppressHydrationWarning>
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}
```

2. Replace the body of `src/middleware.ts`:

```ts
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

const isProtected = createRouteMatcher(['/dashboard(.*)']);

export default clerkMiddleware(async (auth, request) => {
  if (isProtected(request)) await auth.protect();
});

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
```

3. Delete `src/lib/supabase/` and replace `getProfile()` in
   `src/lib/billing.ts` with a Clerk user lookup backed by your own table.

Anything that reads `createClient()` — the auth pages, the dashboard layout —
moves to `auth()` / `useUser()`. The webhook routes don't care: they only
touch `profiles` through the admin client, and that stays as-is.

---

## Adding more shadcn/ui components

`components.json` is already configured, so from `apps/kit`:

```bash
npx shadcn@latest add accordion table tooltip calendar
```

Files land in `src/components/ui/` as plain source. Edit them directly —
that's the point of shadcn, there is no package to fork.

---

## Getting updates

```bash
git remote add upstream https://github.com/hmkhan10/beyondernext.git
git fetch upstream
git merge upstream/main
```

Resolve conflicts in `src/` rather than accepting wholesale — the files you've
edited are the ones you've made your own.

---

## Troubleshooting

| Symptom                                                              | Cause                                                                 | Fix |
| -------------------------------------------------------------------- | --------------------------------------------------------------------- | --- |
| `Did not find 'profiles' relation`                                   | schema.sql hasn't been run                                            | SQL Editor → paste → Run |
| `Invalid login credentials` on a brand-new account                   | "Confirm email" is on and you never clicked the link                 | Turn it off in Providers → Email, or check the inbox |
| Google login redirects to a blank page                               | Redirect URL missing in Supabase                                     | Add `/auth/callback` to Authentication → URL Configuration |
| Webhook returns `Invalid signature`                                  | Wrong signing secret — `stripe listen` and the dashboard issue different ones | Re-copy the secret for the endpoint you're actually using |
| Webhook returns `401` on Whop/Polar/DodoPay                          | Secret copied from the wrong endpoint, or the clock is off by >5 minutes    | Re-copy the secret; check the server clock                |
| Checkout succeeds but the plan stays `free`                          | Webhook not registered, or it returned 4xx                           | Check the provider's recent deliveries, and the server log for `matched no profile` |
| Billing page says "No provider found"                                | No complete block of payment env vars                                | Fill in one block in `.env.local`, or set `PAYMENT_PROVIDER` |
| Page flashes white on load in dark mode                              | `<html>` missing `suppressHydrationWarning`                          | It's set in `src/app/layout.tsx`; don't remove it |
| `useSearchParams() should be wrapped in a suspense boundary`         | You copied the login form into a new page without the export wrapper | Copy `LoginPage`'s `Suspense` wrapper too |
| Cron returns `401` in Vercel                                         | `CRON_SECRET` not set in the project env, or mismatched               | Set it in Vercel and redeploy |

---

## Where to change things

- **Plan limits** — `src/lib/billing.ts`. One function, called from wherever
  you gate a feature. Don't re-derive "am I pro?" anywhere else.
- **Protected routes** — `PROTECTED_PREFIXES` at the top of
  `src/middleware.ts`, plus the layout's `redirect()`. Both are intentional.
- **Sidebar links** — `NAV_ITEMS` in `src/components/dashboard/Sidebar.tsx`.
  One array drives desktop and mobile.
- **Price** — the `*_PRO_PRICE_ID` / `*_PRODUCT_ID` / `*_PLAN_ID` /
  `*_PRICE_ID` var for your provider, in `.env.local`. Nothing in the code
  hardcodes a number.
- **Payment provider** — `src/lib/payments/<provider>.ts`. Adding one means
  writing `canCheckout`, `process` and `createCheckout` against the same
  interface, plus a line in `src/lib/payments/index.ts`. The webhook route
  and the checkout action don't change.
- **What the nightly job checks** — `src/app/api/cron/nightly/route.ts`.
