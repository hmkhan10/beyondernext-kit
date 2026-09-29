# FastFly

Production-ready Next.js boilerplate with dual auth (Supabase + Clerk), payment webhooks, and a protected dashboard already connected.

## Getting Started

### 1. Clone and install

```bash
git clone https://github.com/hmkhan10/beyondernext.git
cd beyondernext
npm install
```

### 2. Configure environment

```bash
cp apps/kit/.env.example apps/kit/.env.local
```

Fill in the required variables:

- `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase Dashboard → Settings → API
- `SUPABASE_SERVICE_ROLE_KEY` — Same page, marked "secret"
- `AUTH_PROVIDER` — `supabase` or `clerk`
- `PAYMENT_PROVIDER` — `stripe`, `whop`, or `lemonsqueezy`

### 3. Set up the database

1. Create a Supabase project at https://supabase.com/dashboard
2. Open SQL Editor → New query
3. Paste the entire contents of `supabase/schema.sql`
4. Run

### 4. Run locally

```bash
npm run dev
```

Open http://localhost:3000.

## Project Structure

```
apps/kit/src/
├── app/
│   ├── api/
│   │   └── webhooks/payment/    generic payment webhook
│   ├── dashboard/               protected dashboard routes
│   ├── settings/                user settings
│   ├── layout.tsx               fonts, metadata, JSON-LD
│   └── globals.css              design tokens
├── components/
│   ├── ui/                      shadcn/ui primitives
│   └── seo/                     JSON-LD structured data
├── lib/
│   ├── auth/get-user.ts         unified auth helper
│   ├── supabase/                server, client, service-role, types
│   ├── clerk.ts                 Clerk middleware
│   ├── seo.ts                   metadata helper
│   └── billing.ts               plan/entitlement logic
├── middleware.ts                dual-auth route protection
└── supabase/schema.sql          database schema with RLS
```

## Auth

Set `AUTH_PROVIDER` in `.env.local`:

- `supabase` — uses Supabase Auth with cookie-based sessions
- `clerk` — uses Clerk with `clerkMiddleware`

Both providers write to the same `profiles` table. The unified `getUser()` helper in `src/lib/auth/get-user.ts` returns a consistent shape regardless of provider.

## Payments

One webhook endpoint handles all providers:

```
POST /api/webhooks/payment
```

The handler verifies the signature, extracts the customer email, and updates the user's plan to `pro` via the service-role client. It is idempotent — duplicate events are no-ops.

## Deployment

1. Push to GitHub
2. Import into Vercel (root directory: `apps/kit`)
3. Copy `.env.local` values into Vercel Environment Variables
4. Register the webhook URL in your payment provider dashboard
