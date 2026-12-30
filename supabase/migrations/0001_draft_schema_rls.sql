-- SUPERSEDED 30 Dec 2026 by docs/live-schema-2026-12-30.md — DO NOT APPLY.
-- CareerPilot Phase 1 DRAFT schema + RLS
-- DO NOT APPLY BLINDLY.
-- This draft is inferred from the frontend queries in app.js.
-- First export the live Supabase schema and compare table/column names and types.
-- Apply only after owner review, on a backup/staging project first.

create extension if not exists pgcrypto;

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid references public.companies(id) on delete set null,
  title text not null,
  location text,
  work_arrangement text,
  description text,
  url text,
  discovered_at timestamptz not null default now(),
  -- Phase 2 fields, added now so ingestion has a stable target.
  profile text check (profile in ('india','international')),
  source text,
  source_job_id text,
  posted_at timestamptz,
  expires_at timestamptz,
  salary_min numeric,
  salary_max numeric,
  currency text,
  experience_min numeric,
  experience_max numeric,
  city text,
  country text,
  skills text[] not null default '{}',
  dedupe_key text,
  recruiter_name text,
  recruiter_contact text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists jobs_dedupe_key_unique
  on public.jobs(dedupe_key) where dedupe_key is not null;
create index if not exists jobs_discovered_at_idx
  on public.jobs(discovered_at desc, id asc);
create index if not exists jobs_profile_idx
  on public.jobs(profile);

create table if not exists public.application_status (
  job_id uuid not null references public.jobs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'New'
    check (status in ('New','Saved','Applied','Interviewed','Rejected','Archived')),
  notes text not null default '' check (char_length(notes) <= 5000),
  applied_at timestamptz,
  follow_up_at timestamptz,
  interview_at timestamptz,
  resume_version text,
  next_action text,
  updated_at timestamptz not null default now(),
  primary key (job_id, user_id)
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.companies enable row level security;
alter table public.jobs enable row level security;
alter table public.application_status enable row level security;
alter table public.user_preferences enable row level security;

-- Private workspace model: signed-in owner can read jobs/companies.
-- No anonymous policies are created, so anon access is denied by default.
-- Writes to jobs/companies are intentionally not granted to authenticated users;
-- ingestion should use a server-side/service role path, never the browser.
drop policy if exists "authenticated read companies" on public.companies;
create policy "authenticated read companies"
  on public.companies for select to authenticated using (true);

drop policy if exists "authenticated read jobs" on public.jobs;
create policy "authenticated read jobs"
  on public.jobs for select to authenticated using (true);

drop policy if exists "own application status read" on public.application_status;
create policy "own application status read"
  on public.application_status for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "own preferences read" on public.user_preferences;
create policy "own preferences read"
  on public.user_preferences for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "own preferences write" on public.user_preferences;
create policy "own preferences write"
  on public.user_preferences for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "own preferences update" on public.user_preferences;
create policy "own preferences update"
  on public.user_preferences for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- track_job matches the frontend call: rpc/track_job {j, s, n, expected}
-- It verifies the caller, validates the stage, and uses expected updated_at
-- as an optimistic-concurrency stamp.
create or replace function public.track_job(
  j uuid,
  s text,
  n text,
  expected timestamptz default null
) returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  stamp timestamptz := now();
  existing timestamptz;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;
  if s not in ('New','Saved','Applied','Interviewed','Rejected','Archived') then
    raise exception 'invalid status';
  end if;
  if char_length(coalesce(n,'')) > 5000 then
    raise exception 'notes too long';
  end if;
  if not exists (select 1 from public.jobs where id = j) then
    raise exception 'job not found';
  end if;

  select updated_at into existing
  from public.application_status
  where job_id = j and user_id = uid;

  if existing is not null and expected is distinct from existing then
    raise exception 'stale update';
  end if;

  insert into public.application_status(job_id, user_id, status, notes, updated_at)
  values (j, uid, s, coalesce(n,''), stamp)
  on conflict (job_id, user_id)
  do update set status = excluded.status,
                notes = excluded.notes,
                updated_at = excluded.updated_at;

  return stamp;
end;
$$;

revoke all on function public.track_job(uuid,text,text,timestamptz) from public;
grant execute on function public.track_job(uuid,text,text,timestamptz) to authenticated;
