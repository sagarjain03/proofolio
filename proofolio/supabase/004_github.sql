-- Phase 2, step 4: GitHub connect (read only)
-- Run once in the Supabase SQL editor, after 003_claims.sql.

-- =========================================================
-- github_connections: the GitHub account a candidate proved they own (via OAuth)
-- No tokens are stored. Only the backend writes; candidates read their own row.
-- =========================================================
create table public.github_connections (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  github_user_id bigint not null unique, -- one GitHub account per candidate
  github_login   text not null,
  connected_at   timestamptz not null default now()
);

alter table public.github_connections enable row level security;

create policy "github_connections: read own"
  on public.github_connections for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.github_connections from anon, authenticated;
grant select on public.github_connections to authenticated;
grant all on public.github_connections to service_role;

-- =========================================================
-- oauth_states: one-time OAuth state values, bound to the user who started the flow
-- Only a SHA-256 hash is stored. Backend only: no policies, no grants for users.
-- =========================================================
create table public.oauth_states (
  state_hash text primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  provider   text not null default 'github',
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index idx_oauth_states_user_id on public.oauth_states (user_id);

alter table public.oauth_states enable row level security;

revoke all on public.oauth_states from anon, authenticated;
grant all on public.oauth_states to service_role;
