# Phase 1 notes

Decision recorded 30 Dec 2026: dual profile — India + International.

Phase 1 goal: make the backend reproducible and safe before changing scoring or ingestion.

Added on this branch:
- Draft schema + RLS + `track_job` migration inferred from frontend queries
- Security checklist and schema-export instructions
- Phase 2 job/tracking fields included in the draft schema so ingestion has a stable target

Not done yet:
- Live schema has not been exported or compared
- Migration has not been applied to Supabase
- No frontend behaviour changed
- No jobs imported

Next owner action: export live schema (structure only, no secrets) and share it for comparison.

Update: live schema inspected read-only 30 Dec 2026. Ingestion tables and writer-role RLS already exist; draft 0001 superseded, planned additions in 0002.
