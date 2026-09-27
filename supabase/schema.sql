-- ============================================================
-- Beyondernext — base schema
--
-- Paste this whole file into Supabase Studio -> SQL Editor -> Run.
-- Safe to re-run: everything is create-or-replace / drop-and-recreate.
-- ============================================================

-- ---------- profiles -------------------------------------------------
-- One row per auth user. Holds the plan so that "is this person pro?" is a
-- single indexed lookup instead of a round trip to Stripe on every request.
-- ---------------------------------------------------------------

create table if not exists public.profiles (
  id                    uuid primary key references auth.users (id) on delete cascade,
  email                 text,
  plan                  text not null default 'free' check (plan in ('free', 'pro')),

  -- Provider-agnostic billing columns. Every adapter under
  -- src/lib/payments/ writes here; the entitlement check never has to know
  -- which processor billed them. Add a provider and add it to this list.
  billing_provider      text check (
    billing_provider in (
      'stripe', 'lemonsqueezy', 'whop', 'polar', 'dodopay', 'paypal', 'paddle'
    )
  ),
  billing_customer_id   text,
  billing_subscription_id text,
  billing_price_id      text,
  billing_status        text,
  billing_period_end    timestamptz,

  -- GitHub access. The username comes from the required custom field on the
  -- checkout form; the webhook (or the Edit box on the onboarding page)
  -- writes it here, then the server asks GitHub for a collaborator invite.
  -- 'granted' is the only value that means the invite actually landed —
  -- never infer it from the username being non-null.
  github_username       text,
  github_access         text not null default 'none'
                          check (github_access in ('none', 'pending', 'granted', 'failed')),
  github_access_at      timestamptz,

  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- Webhooks look the row up by customer id. Email is the Lemon Squeezy fallback.
create index if not exists profiles_billing_customer_id_idx
  on public.profiles (billing_customer_id);
create index if not exists profiles_email_idx
  on public.profiles (email);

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

-- ---------- auto-create a profile on sign-up ------------------------
-- security definer: the trigger runs as the function owner, not as the
-- newly-inserted anon user (who has no permissions yet).
-- --------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;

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

-- No INSERT/DELETE policy on purpose: the trigger creates rows, and nothing
-- in a normal app lets a user invent a profile for someone else's id.

-- ---------- column-level lockdown -----------------------------------
-- RLS decides WHICH row you can touch. Column grants decide WHAT you can
-- change in it. Without this, anyone could run
--   update profiles set plan = 'pro' where id = auth.uid()
-- against their own row (which the policy happily allows) and get a
-- free upgrade. Revoke everything, then hand back only what users edit.
-- --------------------------------------------------------------------

revoke insert, update, delete on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (email, github_username, updated_at) on table public.profiles to authenticated;

-- github_username is in that list on purpose: the onboarding page lets people
-- fix a typo from checkout. github_access is NOT, and must never be — it is
-- the server's record of whether GitHub actually issued the invite, so it is
-- written only by the service role.

-- The service role (used by webhooks) bypasses RLS and is not covered by
-- these grants, so webhook writes keep working.

-- ---------- migration: GitHub access --------------------------------
-- `create table if not exists` above does nothing on a database that
-- already has `profiles`, so an existing install needs these explicitly.
-- Safe to re-run.
-- --------------------------------------------------------------------

alter table public.profiles add column if not exists github_username  text;
alter table public.profiles add column if not exists github_access    text not null default 'none';
alter table public.profiles add column if not exists github_access_at timestamptz;

alter table public.profiles
  drop constraint if exists profiles_github_access_check;
alter table public.profiles
  add constraint profiles_github_access_check
  check (github_access in ('none', 'pending', 'granted', 'failed'));

-- ---------- pending grants -------------------------------------------
-- The webhook found a paid event for an email with no profiles row: the
-- buyer checked out before ever creating an account. Instead of dropping
-- the payment (or failing the webhook and starting a retry storm), the
-- normalised update is parked here and claimed the moment that email
-- signs up — see src/lib/pending-grants.ts.
--
-- Service-role only. No policies at all means anon and authenticated
-- can neither read nor write it, so nobody can claim someone else's
-- purchase by guessing an address.
-- --------------------------------------------------------------------

create table if not exists public.pending_grants (
  id              uuid primary key default gen_random_uuid(),
  email           text not null,           -- stored lowercased
  github_username text,                    -- null until checkout collects one
  provider        text not null,
  plan            text not null default 'pro' check (plan in ('free', 'pro')),
  status          text,
  price_id        text,
  period_end      timestamptz,             -- null on a lifetime plan; set for subscriptions
  customer_id     text,
  subscription_id text,
  created_at      timestamptz not null default now()
);

create unique index if not exists pending_grants_email_key
  on public.pending_grants (email);

alter table public.pending_grants enable row level security;
