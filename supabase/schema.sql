-- ============================================================
-- Generic SaaS schema
--
-- Paste this whole file into Supabase Studio -> SQL Editor -> Run.
-- Safe to re-run: everything is create-or-replace / drop-and-recreate.
--
-- Auth-agnostic by design: profiles.id is TEXT so it accommodates both
-- Supabase UUIDs and Clerk `user_` strings. User-scoping is enforced in
-- the Next.js API routes via the active auth provider, not in the database.
-- ============================================================

-- ---------- profiles -------------------------------------------------
-- One row per user. The single source of truth for identity and plan.

create table if not exists public.profiles (
  id          text primary key,
  email       text unique,
  full_name   text,
  avatar_url  text,
  plan        text not null default 'free' check (plan in ('free', 'pro', 'enterprise')),
  auth_status text not null default 'unpaid' check (auth_status in ('unpaid', 'paid_pending', 'verified')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists profiles_email_idx on public.profiles (email);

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

-- ---------- auto-create a profile on sign-up (Supabase only) ---------
-- Clerk users are provisioned via the API route instead, since Clerk does
-- not insert into auth.users.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id::text,
    new.email,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = excluded.full_name,
    avatar_url = excluded.avatar_url;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- row level security --------------------------------------

alter table public.profiles enable row level security;

-- Users can read/update their own row (Supabase auth).
-- Clerk users are scoped in the API route via the service role client.

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (auth.uid()::text = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (auth.uid()::text = id)
  with check (auth.uid()::text = id);

-- Column-level lockdown: users can only update their own non-sensitive columns.
-- The service role bypasses RLS and is not covered by these grants.

revoke insert, update, delete on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
grant update (email, full_name, avatar_url, updated_at) on table public.profiles to authenticated;
