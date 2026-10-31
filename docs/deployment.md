# Deployment

## Before you deploy

- [ ] `supabase/schema.sql` applied to the production Supabase project
- [ ] `npm run db:types:check` passes
- [ ] Every variable in `.env.example` filled or explicitly left blank
- [ ] Upstash set, otherwise rate limits are per instance
- [ ] Stripe webhook registered against the production URL
- [ ] Any other provider you accept has its webhook registered and its signing
      secret set. Unset providers answer `503`, which is the intended closed state.
- [ ] Resend sending domain verified

## Vercel

1. Import the repository.
2. Set the root directory to this folder if the project sits inside a
   workspace, or to the repository root if it does not.
3. Copy every variable from `.env.example` into Project Settings -> Environment
   Variables. Set them for Production, Preview and Development.
4. Add `CRON_SECRET` and `vercel.json` is already in the repository, so the
   email cron registers on the next deploy.
5. Deploy.

Check the logs for the red setup banner text. If it appears, an environment
variable is missing or still a placeholder, and the app refuses to pretend
otherwise.

## Environment variables

See `.env.example` for the full annotated list. The three groups:

| Group | Required | Notes |
| --- | --- | --- |
| Supabase | yes | Server fails with a setup message without them |
| Stripe | for billing | The Billing page hides its buttons until both key and price are set |
| Other providers | optional | Polar, DodoPay, Lemon Squeezy, Paddle and PayPal each close their route until configured |
| Resend and `CRON_SECRET` | for email | Without them the outbox fills and nothing is sent |

## Cron

`vercel.json` registers one job:

```json
{ "path": "/api/cron/emails", "schedule": "0 9 * * *" }
```

Vercel invokes it with `Authorization: Bearer $CRON_SECRET`. Set that variable
on the project or every run is rejected: a wrong header gives a `401`, an unset
variable gives a `503` because the route refuses to run without one. Both show
up in the function logs.

The queue is also drained right after the actions that produce mail, so the
daily cron is a backstop for failures rather than the only delivery path.

## Post-deploy checklist

1. Visit `/` and confirm the setup banner is absent.
2. Sign up a test account. Expect the welcome email within a few seconds of
   opening the dashboard.
3. Complete a test-mode checkout. Expect `subscriptions`, `payments` and a
   receipt row in `email_outbox`:

```sql
select status, plan, current_period_end from public.subscriptions;
select amount_cents, status, description from public.payments order by created_at desc limit 5;
select template, status, last_error from public.email_outbox order by created_at desc limit 5;
```

4. Send the same webhook event twice and confirm `webhook_events` has one row
   for it.
5. Open the customer portal from `/billing` and cancel. Confirm
   `profiles.plan` returns to `free` after the subscription event arrives.

## Rollbacks

Supabase has no down migrations in this kit. `schema.sql` only ever creates or
replaces, so rolling back code to a revision that expects an older table means
re-running that revision's `schema.sql`. Since the file is additive and
idempotent, an older revision is a subset: tables added later stay, and nothing
the older code reads disappears.

## What is not configured here

Preview deployments get their own URL but share the production environment
variables unless you scope them, which means a preview hits your production
Stripe in test mode only if the keys differ. Keep test keys in Preview and live
keys in Production, which is also what Vercel expects.
