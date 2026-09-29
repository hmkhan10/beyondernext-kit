# Your App

Production-ready Next.js SaaS starter with auth, payments, and a dashboard already connected.

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
```

Fill in the required variables:

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase Dashboard -> Settings -> API
- `SUPABASE_SERVICE_ROLE_KEY`: Same page, marked "secret"
- `AUTH_PROVIDER`: `supabase` or `clerk`
- `PAYMENT_WEBHOOK_SECRET`: Your payment provider's webhook signing secret (`/api/webhooks/payment`)
- `WHOP_WEBHOOK_SECRET`: Your Whop webhook signing secret (`/api/webhooks/whop`)

### 3. Set up the database

1. Create a Supabase project at https://supabase.com/dashboard
2. Open SQL Editor -> New query
3. Paste the entire contents of `supabase/schema.sql`
4. Run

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
│   ├── (dashboard)/               protected dashboard and settings routes
│   ├── api/
│   │   ├── dashboard/stats/       dashboard summary endpoint
│   │   └── webhooks/              payment and membership webhooks
│   ├── faq/                       FAQ page with FAQPage JSON-LD
│   ├── page.tsx                   landing page
│   ├── layout.tsx                 fonts, metadata, JSON-LD
│   └── globals.css                design tokens
├── components/
│   ├── auth/                      OAuth buttons
│   ├── dashboard/                 dashboard stats panel
│   ├── settings/                  profile settings form
│   ├── ui/                        shadcn/ui primitives
│   ├── design/                    pre-styled sections (DashboardShell, PricingCard, EmptyState)
│   └── seo/                       JSON-LD structured data, FAQ component
├── lib/
│   ├── auth/get-user.ts           unified auth helper
│   ├── supabase/                  client, server, admin, types
│   ├── hooks/                     SWR data hooks
│   └── seo.ts                     metadata helper
├── middleware.ts                  dual-auth route protection
└── supabase/schema.sql            database schema with RLS
```

## Auth

Set `AUTH_PROVIDER` in `.env.local`:

- `supabase`: Uses Supabase Auth with cookie-based sessions
- `clerk`: Uses Clerk with `clerkMiddleware`

Both providers write to the same `profiles` table. The unified `getUser()` helper in `src/lib/auth/get-user.ts` returns a consistent shape regardless of provider.

## Payments

Two webhook endpoints:

```
POST /api/webhooks/payment    any provider that signs its payloads
POST /api/webhooks/whop       Whop membership events
```

Both handlers verify the signature, extract the customer email, and set the user's plan to `pro` via the admin client. The generic handler only processes standard checkout and membership events and ignores anything else. Both are idempotent: duplicate events are no-ops.

## Deployment

1. Push to GitHub
2. Import into Vercel (root directory: project root)
3. Copy `.env.local` values into Vercel Environment Variables
4. Register the webhook URL in your payment provider dashboard
