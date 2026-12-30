-- DRAFT — do not apply without owner approval and backup.
-- Adds dual-profile fields to the live jobs/application_status tables.
-- Existing RLS policies continue to apply to new columns.

alter table public.jobs
  add column if not exists profile text check (profile in ('india','international')),
  add column if not exists salary_min numeric,
  add column if not exists salary_max numeric,
  add column if not exists currency text,
  add column if not exists experience_min numeric,
  add column if not exists experience_max numeric,
  add column if not exists city text,
  add column if not exists country text,
  add column if not exists skills text[] not null default '{}',
  add column if not exists expires_at timestamptz,
  add column if not exists recruiter_name text,
  add column if not exists recruiter_contact text;

create index if not exists jobs_owner_profile_idx
  on public.jobs(owner_id, profile, discovered_at desc);

alter table public.application_status
  add column if not exists applied_at timestamptz,
  add column if not exists follow_up_at timestamptz,
  add column if not exists interview_at timestamptz,
  add column if not exists resume_version text,
  add column if not exists next_action text;
