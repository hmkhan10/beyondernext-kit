# Verification

What runs on every push, and how to run the same checks locally.

## Commands

```bash
npm run lint              # eslint over the whole app
npm run typecheck         # tsc --noEmit, strict mode
npm run db:types:check    # schema.sql against types.ts
npm run build             # next build
npm run check             # all four, in that order
```

`npm run check` is what CI runs and what to run before committing.

## CI

`.github/workflows/ci.yml` runs two jobs.

**quality** installs dependencies, then lints, typechecks, compares the
database types against the schema, and builds. The build runs with no
`.env.local`, which also proves a fresh clone compiles: the environment
preflight renders a banner rather than throwing.

**schema** starts a `postgres:16-alpine` container and runs
`supabase/smoke.sql` against it.

## The schema smoke test

`supabase/smoke.sql` creates the Supabase surfaces plain PostgreSQL lacks
(`auth` schema, `auth.uid()`, the `anon` and `authenticated` roles, an
`auth.users` table), applies `schema.sql`, then asserts:

1. A sign-up writes a `profiles` row and queues a `welcome` email.
2. `email_outbox` returns nothing to the `authenticated` role, whether the
   denial comes from a missing grant or from RLS.
3. `profiles` RLS returns the signed-in user's own row and hides everyone
   else's.
4. `webhook_events` rejects a replayed `event_id`.
5. `subscriptions` allows one row per user, which the webhook upsert relies on.
6. `subscriptions.status` and `profiles.plan` reject values the code cannot
   handle.
7. A redelivered invoice updates its own `payments` row instead of adding one.

It is safe to run twice against the same database.

Run it locally against any PostgreSQL:

```bash
createdb kit
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/smoke.sql
```

Expected last line:

```
NOTICE:  schema smoke test passed
```

## Drift check

`npm run db:types:check` runs `scripts/check-db-types.mjs`, which parses
`supabase/schema.sql` and `src/lib/supabase/types.ts` and fails on any table or
column present on only one side. It needs no Supabase CLI and no network, so it
runs everywhere, including CI.

`npm run db:types:diff` is the stricter companion: it regenerates the types
from a live project and fails if the file changes. Use it when the CLI and a
project id are available.

## Checking a change by hand

| Change | Check |
| --- | --- |
| New table or column | Apply `schema.sql`, run `db:types`, confirm `db:types:check` |
| New API route | Confirm it authenticates, then call it signed out and expect `401` |
| Webhook change | `stripe listen`, send a test event twice, check one `webhook_events` row |
| Email change | Check `email_outbox.status` and `last_error` after a drain |
| UI change | `npm run build` and load the route, both light and dark tokens |

## What is not covered

There is no browser test suite and no component test suite. The CI gates are
static analysis, a type check, a production build and SQL assertions, which is
what catches the failure modes this kit actually has: type drift, schema drift,
a broken build and a schema that no longer applies. Feature level coverage
belongs to the application built on top, since only that application knows what
its features are.
