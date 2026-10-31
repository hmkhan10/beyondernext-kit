# Billing

Stripe is the default integration and the only one with checkout and portal
buttons wired into the Billing page. Polar, Dodo Payments, Lemon Squeezy, Paddle
and PayPal are accepted through the adapter layer in
`src/lib/billing/providers/`: they verify their own signatures and write the
same `subscriptions`, `payments` and `profiles.plan` rows as Stripe. The schema
carries a `provider` column on `subscriptions`, `payments` and
`webhook_events`, so several providers can run side by side without a
migration.

## What is wired

| Piece | Location |
| --- | --- |
| Plan catalogue | `src/lib/billing/plans.ts` |
| Lazy Stripe client | `src/lib/billing/stripe.ts` |
| Stripe object to database writes | `src/lib/billing/sync.ts` |
| Checkout session creation | `src/app/api/billing/checkout/route.ts` |
| Customer portal session | `src/app/api/billing/portal/route.ts` |
| Stripe webhook | `src/app/api/webhooks/payment/route.ts` |
| Provider adapters | `src/lib/billing/providers/` |
| Shared provider write path | `src/lib/billing/provider-webhook.ts` |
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

## Polar, Dodo, Lemon Squeezy, Paddle and PayPal

Each provider has a route under `app/api/webhooks/<provider>` and an adapter in
`src/lib/billing/providers/`. The route is a binding; verification and parsing
live in the adapter, and every adapter returns the same `NormalizedEvent`.

| Provider | Route | Verification |
| --- | --- | --- |
| Polar | `/api/webhooks/polar` | Standard Webhooks headers, with the legacy Polar key accepted |
| Dodo Payments | `/api/webhooks/dodopay` | Standard Webhooks headers |
| Lemon Squeezy | `/api/webhooks/lemonsqueezy` | `X-Signature`, hex HMAC-SHA256 of the body |
| Paddle | `/api/webhooks/paddle` | `Paddle-Signature` as `ts=;h1=`, digest covers `ts:body` |
| PayPal | `/api/webhooks/paypal` | Server-side `verify-webhook-signature` call with an OAuth token |

What the adapters guarantee:

- **Closed by default.** A route answers `503` until its secret is set. PayPal
  also needs its client id, client secret and webhook id.
- **Signature before parse.** The raw body is verified first. A bad signature is
  `401` and nothing is parsed or written.
- **Same replay protection.** Events are claimed in `webhook_events` under the
  provider name, so a retried delivery is a `200` no-op.
- **Same write path.** `provider-webhook.ts` resolves the user, writes the
  payment row, upserts the subscription and updates `profiles.plan`.

## Identity for the adapters

Stripe gets the user id from checkout metadata. The adapters try, in order:

1. The provider subscription id against `subscriptions.provider_subscription_id`
2. The customer id against `subscriptions.provider_customer_id`
3. A user id the provider echoed back: `metadata.user_id`,
   `custom_data.user_id`, `custom_id`, or `meta.custom_data.user_id`
4. The buyer email against `profiles.email`

Paddle sends no email in the notification. To grant a plan there, put
`custom_data.user_id` (or `custom_data.email`) on the transaction at checkout.
An event that matches nothing is recorded and skipped, never guessed.

## Plan mapping per provider

`planIdForProviderPrice()` in `src/lib/billing/plans.ts` maps the purchased
item to a plan using env: `POLAR_PRODUCT_*`, `DODO_PRODUCT_*`,
`LEMONSQUEEZY_VARIANT_*`, `PADDLE_PRICE_*`, `PAYPAL_PLAN_*`. A status-only event
carries no price, so it keeps the current plan while the subscription is still
entitled. Only `active`, `trialing` and `past_due` carry a paid plan.

## Adding a provider

1. Add one file to `src/lib/billing/providers/` that returns an `Adapter`.
2. Add it to `PROVIDER_ADAPTERS` in `providers/index.ts` and to `ProviderId`.
3. Add `app/api/webhooks/<name>/route.ts` calling
   `handleProviderWebhook('<name>', request)`.
4. Add the signing secret and product id variables to `.env.example` and to
   `PROVIDER_PRICE_ENV`.
5. Add the route to the README table.

The write path does not change, and the schema already accepts the row.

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
