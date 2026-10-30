-- ============================================================
-- Schema smoke test
--
-- Runs supabase/schema.sql against a plain PostgreSQL 16 database
-- and then checks the behaviours the application depends on.
-- It is not a substitute for running the schema in Supabase: the
-- point is to prove the file still applies cleanly, that the
-- sign-up trigger writes both rows, and that the billing tables
-- enforce the constraints the webhook code relies on.
--
-- Usage: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/smoke.sql
-- ============================================================

\set ON_ERROR_STOP on

-- ---------- Supabase stubs ---------------------------------------
-- Supabase ships the auth schema, the auth.uid() function and the
-- anon/authenticated roles. Plain PostgreSQL ships none of them, and
-- the schema references all three.
create schema if not exists auth;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
  end if;
end
$$;

create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

create table if not exists auth.users (
  id          uuid primary key default gen_random_uuid(),
  email       text,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);

-- ---------- the schema under test -------------------------------
\ir schema.sql

-- ---------- assertions -------------------------------------------
do $$
declare
  new_user_id uuid;
  other_user_id uuid;
  run_id text := gen_random_uuid()::text;
  ada_email text := 'ada-' || run_id || '@example.com';
  profile_count integer;
  outbox_count integer;
  sub_user uuid;
  duplicate_ok boolean := false;
begin
  -- 1. Sign-up creates a profile and queues the welcome email.
  insert into auth.users (email, raw_user_meta_data)
  values (ada_email, jsonb_build_object('full_name', 'Ada Lovelace'))
  returning id into new_user_id;

  -- A second account proves row scoping rather than just "a row exists".
  insert into auth.users (email, raw_user_meta_data)
  values ('bob-' || run_id || '@example.com', jsonb_build_object('full_name', 'Bob'))
  returning id into other_user_id;

  select count(*) into profile_count
  from public.profiles
  where id = new_user_id and email = ada_email;

  if profile_count <> 1 then
    raise exception 'sign-up did not create a profile row';
  end if;

  select count(*) into outbox_count
  from public.email_outbox
  where to_email = ada_email and template = 'welcome';

  if outbox_count <> 1 then
    raise exception 'sign-up did not queue a welcome email';
  end if;

  -- 2. The outbox is invisible to the client roles. Two outcomes count as
  -- passing: no SELECT grant (permission denied) or RLS filtering every row.
  -- Returning any row is the failure.
  outbox_count := -1;
  begin
    set local role authenticated;
    select count(*) into outbox_count from public.email_outbox;
    reset role;
  exception when insufficient_privilege then
    outbox_count := 0;
    reset role;
  end;

  if outbox_count <> 0 then
    raise exception 'email_outbox is readable without the service role (saw %)', outbox_count;
  end if;

  -- 3. profiles is readable by its owner and nobody else.
  perform set_config('request.jwt.claim.sub', new_user_id::text, true);
  set local role authenticated;

  select count(*) into profile_count from public.profiles where id = new_user_id;
  if profile_count <> 1 then
    reset role;
    raise exception 'profiles RLS hid the signed-in user own row';
  end if;

  select count(*) into profile_count from public.profiles where id <> new_user_id;
  reset role;

  if profile_count <> 0 then
    raise exception 'profiles RLS exposed other users rows (saw %)', profile_count;
  end if;

  -- 4. webhook_events rejects a replayed event id.
  insert into public.webhook_events (provider, event_id, event_type)
  values ('stripe', 'evt_smoke_' || run_id, 'invoice.paid');

  begin
    insert into public.webhook_events (provider, event_id, event_type)
    values ('stripe', 'evt_smoke_' || run_id, 'invoice.paid');
  exception when unique_violation then
    duplicate_ok := true;
  end;

  if not duplicate_ok then
    raise exception 'webhook_events accepted a duplicate event id';
  end if;

  -- 5. One subscription row per user, which is what the upsert targets.
  select id into sub_user from public.profiles where id = new_user_id;

  insert into public.subscriptions (user_id, provider, provider_subscription_id, status, plan, price_id)
  values (sub_user, 'stripe', 'sub_smoke_' || run_id, 'active', 'pro', 'price_smoke');

  begin
    insert into public.subscriptions (user_id, provider, provider_subscription_id, status, plan, price_id)
    values (sub_user, 'stripe', 'sub_smoke_' || run_id || '_b', 'active', 'pro', 'price_smoke');
    raise exception 'subscriptions allowed a second row for one user';
  exception when unique_violation then
    null;
  end;

  -- 6. The status and plan checks are real constraints.
  begin
    insert into public.subscriptions (user_id, status, plan)
    values (sub_user, 'made_up_status', 'pro');
    raise exception 'subscriptions accepted an unknown status';
  exception when check_violation then
    null;
  end;

  -- 7. A redelivered invoice overwrites its own payment row.
  insert into public.payments (user_id, provider, provider_payment_id, amount_cents, status)
  values (sub_user, 'stripe', 'in_smoke_' || run_id, 1900, 'succeeded')
  on conflict (provider_payment_id) do update
    set amount_cents = excluded.amount_cents;

  insert into public.payments (user_id, provider, provider_payment_id, amount_cents, status)
  values (sub_user, 'stripe', 'in_smoke_' || run_id, 2500, 'succeeded')
  on conflict (provider_payment_id) do update
    set amount_cents = excluded.amount_cents;

  if (select amount_cents from public.payments where provider_payment_id = 'in_smoke_' || run_id) <> 2500 then
    raise exception 'payments upsert did not update the existing row';
  end if;

  if (select count(*) from public.payments where provider_payment_id = 'in_smoke_' || run_id) <> 1 then
    raise exception 'payments upsert created a duplicate row';
  end if;

  -- 8. plan values are constrained to the three the app knows about.
  begin
    update public.profiles set plan = 'platinum' where id = new_user_id;
    raise exception 'profiles accepted an unknown plan';
  exception when check_violation then
    null;
  end;

  -- Keep the second user id referenced so the unused-variable lint stays quiet
  -- if assertions above are ever reordered.
  if other_user_id is null then
    raise exception 'second sign-up did not create a user';
  end if;

  raise notice 'schema smoke test passed';
end
$$;
