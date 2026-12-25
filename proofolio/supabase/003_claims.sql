-- Phase 2, step 3: candidate name on resumes, and the Claim Agent's results
-- Run once in the Supabase SQL editor, after 002_resumes.sql.

-- Name as on the resume. Used only to remove the name before resume text is sent to AI.
-- Nullable: resumes uploaded before this step have no name until re-uploaded.
alter table public.resumes
  add column candidate_name text
  check (char_length(candidate_name) between 2 and 100);

-- =========================================================
-- resume_claims: skills and features found in a candidate's resume
-- Only the backend writes here (secret key). Candidates can only read their own row.
-- =========================================================
create table public.resume_claims (
  user_id           uuid primary key references auth.users (id) on delete cascade,
  skills            jsonb not null default '[]'::jsonb,
  features          jsonb not null default '[]'::jsonb,
  provider          text not null,
  model             text not null,
  truncated         boolean not null default false, -- resume text was cut before sending to AI
  resume_updated_at timestamptz not null,            -- which resume version these claims came from
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

alter table public.resume_claims enable row level security;

create policy "resume_claims: read own"
  on public.resume_claims for select
  to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.resume_claims from anon, authenticated;
grant select on public.resume_claims to authenticated;
grant all on public.resume_claims to service_role;
