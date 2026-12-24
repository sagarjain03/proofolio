-- Phase 1: profiles (roles) and consents
-- Run once in the Supabase SQL editor.

-- =========================================================
-- profiles: one row per auth user, holds the role
-- =========================================================
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  role       text not null default 'candidate' check (role in ('candidate', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Users can only read their own profile.
create policy "profiles: read own"
  on public.profiles for select
  to authenticated
  using (id = (select auth.uid()));

-- No insert/update/delete policies: users cannot create or change profiles.
-- Extra safety: remove write grants too, so even a wrong policy later cannot allow it.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

-- Create a profile for every new user. Role is always 'candidate'.
-- Signup metadata (raw_user_meta_data) is ignored on purpose, so a role sent at signup has no effect.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role)
  values (new.id, 'candidate');
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill: users created before this script also get a candidate profile.
insert into public.profiles (id, role)
select id, 'candidate' from auth.users
on conflict (id) do nothing;

-- =========================================================
-- consents: a user can create and read only their own records
-- =========================================================
create table public.consents (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  consent_version text not null,
  given_at        timestamptz not null default now(),
  unique (user_id, consent_version)
);

create index idx_consents_user_id on public.consents (user_id);

alter table public.consents enable row level security;

create policy "consents: read own"
  on public.consents for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "consents: insert own"
  on public.consents for insert
  to authenticated
  with check (user_id = (select auth.uid()));

-- No update/delete policies or grants.
-- Insert is allowed only on user_id and consent_version, so given_at is always set by the server.
revoke all on public.consents from anon, authenticated;
grant select on public.consents to authenticated;
grant insert (user_id, consent_version) on public.consents to authenticated;
