# Live Supabase schema snapshot — 30 Dec 2026

Project: CareerPilot-AI (ap-south-1). Read-only inspection; no keys/secrets viewed.

## Tables (public, RLS enabled on all)

- application_history: id, owner_id, job_id, status, notes, recorded_at
- application_status: job_id, owner_id, status, notes, updated_at
- companies: id, owner_id, normalized_name, display_name, created_at
- discovery_runs: id, owner_id, provider, run_attempt, commit_sha, started_at, completed_at, status, added, failed_sources, repository_identity, discovered, duplicates, sync_status
- duplicate_aliases: kind, owner_id, value, job_id
- import_batches: batch_id, owner_id, reported_at, received_at, added, duplicates, held, failed, status, discovered, failed_sources
- job_sources: id, owner_id, source_key, source_name, classification, enabled, last_checked_at
- jobs: id, owner_id, local_id, company_id, title, location, work_arrangement, description, req, posting_id, source_id, url, published_at, discovered_at, match_score, match_explanation, archived
- user_preferences: id, owner_id, preferences, updated_at

## RLS pattern

- Authenticated owner SELECT: `owner_id = auth.uid()`
- Writer role SELECT/INSERT/UPDATE: `owner_id = current_setting('app.writer_owner')::uuid`
- user_preferences: owner ALL
- import_batches has writer policies only, no authenticated owner SELECT
- 24 policies total

Interpretation: ingestion already exists outside this repo, writing through a restricted `writer` role. Discovery runs, import batches, duplicate aliases and job sources are already modelled.

## track_job

`public.track_job(j uuid, s text, n text, expected timestamptz) returns timestamptz`
SECURITY DEFINER, search_path=pg_catalog. Validates auth, job ownership, status in
new/interested/applied/interview/offer/rejected/archived/hidden, notes <= 5000,
optimistic concurrency on expected, upserts application_status, inserts application_history.

## Corrections to earlier draft

`0001_draft_schema_rls.sql` was inferred from the frontend and is superseded by this snapshot:
live tables use `owner_id` (not user_id), statuses are lowercase, and five ingestion tables already exist.
Do not apply 0001. Planned additions are in `0002_dual_profile_fields.sql` (draft, owner approval required).
