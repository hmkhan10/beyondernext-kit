# Billing

Stripe is the shipped integration. The schema keeps a `provider` column on
`subscriptions`, `payments` and `webhook_events` so a second provider can be
added later without a migration, but the code paths in this guide are Stripe.

## What is wired

| Piece | Location |
| --- | --- |
| Plan catalogue | `src/lib/billing/plans.ts` |
| Lazy Stripe client | `src/lib/billing/stripe.ts` |
| Stripe object to database writes | `src/lib/billing/sync.ts` |
| Checkout session creation | `src/app/api/billing/checkout/route.ts` |
| Customer portal session | `src/app/api/billing/portal/route.ts` |
| Webhook | `src/app/api/webhooks/payment/route.ts` |
| Billing page | `src/app/(dashboard)/billing/page.tsx` |
| Upgrade and manage buttons | `src/components/billing/billing-action.tsx` |

## One-time setup

### 1. Create the product and prices

Stripe dashboard -> Products -> New product. Add two recurring prices, for
example `$19/mo` and `$99/mo`. Copy each price id, they start with `price_`.

### 2. Fill in the environment

```bash
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_PRICE_PRO=price_...
STRIPE_PRICE_ENTERPRISE=price_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

`stripeEnabled()` requires `STRIPE_SECRET_KEY`, and `billingConfigured()` also
requires `STRIPE_PRICE_PRO`. The Billing page checks both and shows a plain
"Billing is not configured yet" note instead of buttons when either is missing,
so a half-configured project never shows a button that fails on click.

### 3. Point a webhook at the route

Stripe dashboard -> Developers -> Webhooks -> Add endpoint:

```
URL         https://your-domain.com/api/webhooks/payment
Events      checkout.session.completed
            customer.subscription.created
            customer.subscription.updated
            customer.subscription.deleted
            invoice.paid
            invoice.payment_failed
```

Copy the signing secret into `STRIPE_WEBHOOK_SECRET`.

Local development, which forwards events to a running dev server:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/payment
```

## What each event does

| Event | Effect |
| --- | --- |
| `checkout.session.completed` | Retrieves the subscription, upserts `subscriptions`, sets `profiles.plan` |
| `customer.subscription.created` | Same upsert path, used for subscriptions created outside checkout |
| `customer.subscription.updated` | Re-reads status and price, so a plan change or cancellation lands |
| `customer.subscription.deleted` | Status becomes `canceled`, which maps `plan` back to `free` |
| `invoice.paid` | Writes a `payments` row and queues a receipt email |
| `invoice.payment_failed` | Writes a `payments` row and queues a `payment_failed` email |
| anything else | Logged and ignored, still recorded in `webhook_events` |

## The rules the webhook follows

**Signature first.** A `stripe-signature` header is verified with
`stripe.webhooks.constructEvent`, which is the SDK's own check. Nothing is
parsed before it passes. A request with no signature header at all gets `401`.

**Claim before processing.** Every accepted event is inserted into
`webhook_events`, which has a unique index on `(provider, event_id)`. Stripe
retries until it receives a 2xx, so a replay must be a no-op rather than a
second plan grant. The insert returning no row means the event was already
handled and the route answers `200` immediately.

**Release on failure.** If processing throws, the claim row is deleted and the
route answers `500`. Stripe then retries a job that was never applied, instead
of being told a failed event was already processed. This is why the pipeline
does not swallow errors.

**Plan comes from the price.** `planIdForPriceId()` maps the Stripe price id
back to a plan id, and it beats `metadata.plan` because metadata is copied
whenever a checkout is duplicated. A price that matches nothing keeps the
current plan rather than downgrading someone whose configuration is incomplete.

**`past_due` keeps access.** Stripe is still retrying the card. Removing access
on the first bounce converts a recoverable charge into a support ticket. Only
`active`, `trialing` and `past_due` carry a paid plan, everything else resolves
to `free`.

## Identity resolution

An event has to be tied to a local user before anything is written. Sources are
tried in this order, first match wins:

1. Stripe subscription id against `subscriptions.provider_subscription_id`
2. `metadata.user_id`, stamped by the checkout route on the session and the
   subscription
3. `client_reference_id`, also set by the checkout route
4. Customer id against `subscriptions.provider_customer_id`
5. Email against `profiles.email`

If none match the event is logged with its subscription id and the route
answers `200`. It is not retried, because a test-mode event with no local user
would otherwise retry until it expired.

## Adding a plan

1. Add the price in Stripe.
2. Add an entry to `PLANS` in `src/lib/billing/plans.ts` with its
   `stripePriceEnv` name.
3. Add the matching variable to `.env.example`.
4. Add the value to `CHECK (plan in (...))` in `supabase/schema.sql` and rerun
   it, then add the value to `profiles.plan` and `subscriptions.plan` in
   `src/lib/supabase/types.ts`. `npm run db:types:check` fails until the schema
   and the types agree.
5. Extend `isPlanId()` consumers as needed. It is derived from `PLANS`, so the
   type narrows automatically.

## Adding another provider

The tables already carry `provider`. The work is one more branch in
`POST /api/webhooks/payment` that verifies that provider's signature and maps
its objects through `syncSubscription`, `recordInvoicePayment` and
`queueEmail`. Keep provider verification in its own block: the generic HMAC
path in that route exists for providers that sign with a plain `x-signature`,
and it must not be reachable when a Stripe signature is present.

## Testing without spending money

Test mode keys, a `stripe listen` forward, and the Stripe CLI's built-in test
events. `checkout.session.completed` in test mode writes real rows to your
local database, which is the point: the whole path gets exercised before a
card is ever charged.

## Not included

Admin role management, per-seat pricing, usage-based billing, tax calculation
via Stripe Tax, and proration logic. The Stripe customer portal handles card
changes, invoice downloads and cancellation, which covers what a small team
needs on day one.
