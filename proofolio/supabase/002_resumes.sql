-- Phase 2, step 1: resumes table and private storage bucket
-- Run once in the Supabase SQL editor, after 001_phase1_setup.sql.

-- =========================================================
-- resumes: one current resume per candidate
-- Only the backend writes here (with the secret key). Candidates can only read their own row.
-- =========================================================
create table public.resumes (
  user_id        uuid primary key references auth.users (id) on delete cascade,
  file_path      text not null,
  file_name      text not null,
  size_bytes     integer not null check (size_bytes > 0),
  page_count     integer not null check (page_count > 0),
  extracted_text text not null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

alter table public.resumes enable row level security;

create policy "resumes: read own"
  on public.resumes for select
  to authenticated
  using (user_id = (select auth.uid()));

-- No insert/update/delete for users. The backend uses the secret key (service_role), which bypasses RLS.
revoke all on public.resumes from anon, authenticated;
grant select on public.resumes to authenticated;
grant all on public.resumes to service_role;

-- =========================================================
-- Storage: private bucket for resume PDFs (path: <user_id>/resume.pdf)
-- No storage policies: users cannot read or write files directly. Only the backend can.
-- =========================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes', 'resumes', false, 5242880, array['application/pdf'])
on conflict (id) do nothing;
