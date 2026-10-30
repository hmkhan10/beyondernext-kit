# Kit documentation

Guides for the parts of the kit that need more explanation than a comment can carry.

| Guide | What it covers |
| --- | --- |
| [Billing](billing.md) | Stripe products, prices, webhook, checkout, customer portal |
| [Email](email.md) | Outbox table, Resend, cron drain, adding a template |
| [Database](database.md) | Tables, RLS model, regenerating types, drift checks |
| [Deployment](deployment.md) | Vercel setup, environment variables, cron, first deploy checklist |
| [Verification](verification.md) | The checks that run in CI and how to run them locally |

## Reading order for a new project

1. Follow the [README](../README.md) to get the app running.
2. [Database](database.md), because everything else writes to it.
3. [Billing](billing.md) when you are ready to take money.
4. [Email](email.md), which billing already depends on for receipts.
5. [Deployment](deployment.md) before you put it in front of customers.

## Where the code lives

```
src/lib/billing/plans.ts        plan catalogue and price id mapping
src/lib/billing/stripe.ts       lazy Stripe client and config checks
src/lib/billing/sync.ts         Stripe objects written into local tables
src/lib/email/templates.ts      welcome, receipt, payment_failed
src/lib/email/index.ts          queueEmail() and drainOutbox()
src/lib/auth/route-guard.ts     authentication helpers for API routes
scripts/check-db-types.mjs      schema versus types drift check
supabase/schema.sql             the whole database, idempotent
supabase/smoke.sql              schema assertions used by CI
```
