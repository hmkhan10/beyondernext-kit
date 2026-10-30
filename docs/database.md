# Database

Everything lives in one idempotent file: `supabase/schema.sql`. It is safe to
re-run on an existing project, which is the property CI depends on.

## Tables

| Table | Who writes it | Purpose |
| --- | --- | --- |
| `profiles` | auth trigger, user via RLS, webhooks | One row per account: email, name, avatar, plan |
| `subscriptions` | webhooks only | One row per user: provider ids, status, plan, period end |
| `payments` | webhooks only | One row per invoice: amount, currency, status |
| `webhook_events` | webhook only | Every processed event, unique per provider and event id |
| `email_outbox` | auth trigger, webhooks | Queued mail with attempts and last error |

`profiles` is the only table with row level security policies. The four
billing and email tables have RLS enabled with **no policies at all**, so the
`anon` and `authenticated` roles cannot touch them in any direction. They are
written with `SUPABASE_SERVICE_ROLE_KEY` from server routes and webhooks only.

That split is deliberate. Billing state is derived from signed provider
events; letting a client write it would be a plan upgrade by curl.

## Sign-up path

`auth.users` insert fires `handle_new_user()`, which in one transaction:

1. upserts `profiles`
2. queues a `welcome` row in `email_outbox`

Both writes happen in the database rather than in a client callback, so a
closed tab cannot skip them.

## Applying the schema

Supabase SQL Editor -> New query -> paste the whole file -> Run. Then
regenerate the types, see [Database types](#database-types).

The same file can be applied locally against a plain PostgreSQL instance, which
is what `supabase/smoke.sql` does in CI.

## Database types

`src/lib/supabase/types.ts` is checked in and must match the schema.

```bash
npm run db:types         # regenerate from a live project
npm run db:types:diff    # regenerate and fail if the file changed
npm run db:types:check   # compare the two files, no Supabase CLI needed
```

`db:types` needs the Supabase CLI and `YOUR_PROJECT_ID` filled in, so it cannot
run everywhere. `db:types:check` runs `scripts/check-db-types.mjs`, which parses
both files and fails when a table or column exists on only one side. That is
the drift that breaks builds at the worst moment: a column added to
`schema.sql`, the type still missing it, and a query that fails only in
production.

```bash
$ npm run db:types:check
Database types match the schema: 5 tables, 43 columns.
```

Regenerate with `db:types` after any schema change, then confirm with
`db:types:check`.

## Common errors

| Error | Cause and fix |
| --- | --- |
| `PGRST205: Could not find the table 'public.subscriptions'` | Schema not applied, or applied before this version of the kit. Re-run `supabase/schema.sql` |
| `42703: column ... does not exist` | Database behind the code. Re-run the file, it is idempotent |
| `no unique or exclusion constraint matching the ON CONFLICT` | A unique index is missing. The file creates `profiles_email_idx` and `subscriptions_provider_id_idx` |
| `violates check constraint for column "plan"` | `plan` accepts `free`, `pro`, `enterprise`. Extend the check in `schema.sql` if you added a plan |
| `permission denied for table email_outbox` | Expected outside the service role. It means RLS is working |
| `db:types:check` fails | `schema.sql` and `types.ts` disagree. Regenerate the types |

## Schema layout

```
supabase/
├── schema.sql    the database, in dependency order, safe to re-run
└── smoke.sql     assertions run against a fresh PostgreSQL in CI
```

Order matters in `schema.sql`: `email_outbox` is declared before the auth
trigger that inserts into it, and the billing tables come after `profiles`
because they reference it. Keeping that order means the file applies to an
empty database in one pass.
