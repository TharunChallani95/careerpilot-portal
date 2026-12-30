# Upgrade plan

## Phase 0 — product decision
Choose India-first, International-first, or dual profile. Recommended: dual.

## Phase 1 — reproducible, safe backend
- Export current Supabase schema
- Add migrations for tables, indexes, RLS and `track_job`
- Verify anonymous denial and per-user isolation
- Document setup and deployment

## Phase 2 — data model and scoring
- Add salary/experience/source/date/dedupe fields
- Implement profile-based scoring with explanations
- Add tests using real checked roles

## Phase 3 — ingestion
- Manual add-job form
- JSON/CSV import with validation and preview
- Dedupe by canonical URL and company/title/location fingerprint
- Source adapters only where terms/APIs allow

## Phase 4 — application system
- Applied/follow-up/interview dates, recruiter, resume version
- Needs-attention view and export/backup
- Optional high-match and follow-up notifications

## Phase 5 — quality and scale
- Unit/integration tests
- Server-side search/filter/pagination at scale
- Error reporting, backups, accessibility and mobile polish
