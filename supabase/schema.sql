-- ============================================================
-- SaaS Starter Database Schema
--
-- Paste this whole file into Supabase Studio -> SQL Editor -> Run.
-- Safe to re-run: everything is create-or-replace / drop-and-recreate.
-- ============================================================

-- ---------- profiles -------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text,
  avatar_url  text,
  plan        text not null default 'free' check (plan in ('free', 'pro', 'enterprise')),
  data_stack  text check (data_stack in ('nextjs', 'tanstack')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- UNIQUE, because the payment webhooks upsert profiles with ON CONFLICT (email).
-- A plain index here makes every upsert fail with:
--   "there is no unique or exclusion constraint matching the ON CONFLICT specification"
drop index if exists profiles_email_idx;
create unique index if not exists profiles_email_idx on public.profiles (email);

-- Buyers pick their client data layer on the landing page and the choice is
-- recorded here, so the claim flow can hand back the matching setup command.
-- 'nextjs' means SWR, 'tanstack' means TanStack Query, null means they never
-- chose and get whatever the clone ships with.
alter table public.profiles add column if not exists data_stack text
  check (data_stack in ('nextjs', 'tanstack'));

-- ---------- updated_at ----------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------- transactional email -----------------------------------------
-- Emails are queued here and drained by /api/cron/emails. Writing to the
-- outbox is part of the same request that decides the mail must be sent, so a
-- provider outage cannot lose a receipt or a welcome mail. The table is
-- declared before the auth trigger below because that trigger queues the
-- welcome message.
create table if not exists public.email_outbox (
  id         uuid primary key default gen_random_uuid(),
  to_email   text not null,
  template   text not null,
  payload    jsonb not null default '{}'::jsonb,
  status     text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'failed')),
  attempts   integer not null default 0,
  last_error text,
  sent_at    timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists email_outbox_pending_idx
  on public.email_outbox (status, created_at)
  where status in ('queued', 'sending');

alter table public.email_outbox enable row level security;

-- ---------- auto-create a profile on sign-up -------------------------
-- The auth trigger fires on sign-up, so the welcome mail is queued from here
-- rather than from a client callback that can be closed or blocked before it
-- runs. Both writes happen in the same transaction as the user insert.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = excluded.full_name,
    avatar_url = excluded.avatar_url;

  if new.email is not null then
    insert into public.email_outbox (to_email, template, payload)
    values (
      new.email,
      'welcome',
      jsonb_build_object(
        'name', coalesce(new.raw_user_meta_data->>'full_name', ''),
        'user_id', new.id::text
      )
    );
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- row level security --------------------------------------

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

revoke insert, update, delete on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (email, full_name, avatar_url, updated_at) on table public.profiles to authenticated;

-- ---------- billing -----------------------------------------------------
-- Everything below is service-role only. No policies are defined, so the
-- anon and authenticated roles have no access at all: billing state is read
-- and written by webhooks and by server routes holding SUPABASE_SERVICE_ROLE_KEY.

create table if not exists public.subscriptions (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  uuid not null unique references public.profiles (id) on delete cascade,
  provider                 text not null default 'stripe',
  provider_customer_id     text,
  provider_subscription_id text,
  status                   text not null default 'inactive'
    check (status in ('active', 'trialing', 'past_due', 'canceled', 'incomplete',
                      'incomplete_expired', 'unpaid', 'paused', 'inactive')),
  plan                     text not null default 'free' check (plan in ('free', 'pro', 'enterprise')),
  price_id                 text,
  current_period_end       timestamptz,
  cancel_at_period_end     boolean not null default false,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

-- Stripe subscription ids are the lookup key for subscription.updated events.
create unique index if not exists subscriptions_provider_id_idx
  on public.subscriptions (provider, provider_subscription_id)
  where provider_subscription_id is not null;

create table if not exists public.payments (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid references public.profiles (id) on delete set null,
  provider           text not null default 'stripe',
  provider_payment_id text unique,
  amount_cents       integer,
  currency           text not null default 'usd',
  status             text not null default 'succeeded',
  description        text,
  created_at         timestamptz not null default now()
);

create index if not exists payments_user_id_idx on public.payments (user_id, created_at desc);

-- Every processed event gets one row. The unique index is what makes the
-- webhook replay-safe: Stripe retries until it gets a 2xx, and a duplicate
-- insert fails instead of double charging or double granting.
create table if not exists public.webhook_events (
  id          uuid primary key default gen_random_uuid(),
  provider    text not null,
  event_id    text not null,
  event_type  text,
  payload     jsonb,
  processed_at timestamptz not null default now(),
  unique (provider, event_id)
);

-- ---------- row level security for the billing tables -------------------

alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.webhook_events enable row level security;
alter table public.email_outbox enable row level security;

drop trigger if exists subscriptions_set_updated_at on public.subscriptions;
create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();
