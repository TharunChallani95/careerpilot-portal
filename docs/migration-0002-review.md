# Migration 0002 review pack

File: supabase/migrations/0002_dual_profile_fields.sql (draft, not applied)
Adds profile/salary/experience/skills/recruiter/follow-up fields.
Before applying: backup/export, check live schema drift, apply in Supabase SQL
editor, verify RLS still owner-only, update portal queries, test sign-in/board.
Rollback: drop added columns/index if needed; no existing data is rewritten.
Needs Tharun approval. Do not apply 0001 (superseded).
