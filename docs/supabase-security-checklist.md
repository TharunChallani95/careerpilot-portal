# Supabase security checklist — Phase 1

Do not apply `supabase/migrations/0001_draft_schema_rls.sql` until the live schema is exported and compared.

## Export first (no secrets in chat/repo)

From Supabase dashboard or CLI, export schema only:
- tables and columns
- foreign keys and indexes
- RLS enabled/disabled per table
- every policy
- `track_job` function definition
- grants on tables/functions

Never share service-role key, database password or JWT secret.

## Verify

- [ ] RLS enabled on `jobs`, `companies`, `application_status`, `user_preferences`
- [ ] Anonymous role cannot select jobs, notes or preferences
- [ ] Authenticated user can read jobs/companies
- [ ] Authenticated user cannot insert/update/delete jobs from browser
- [ ] User A cannot read/update User B application status or preferences
- [ ] `track_job` rejects unauthenticated calls
- [ ] `track_job` rejects invalid status and notes over 5000 chars
- [ ] `track_job` rejects stale `expected` stamp
- [ ] `security definer` function has locked `search_path`
- [ ] Auth sign-ups disabled if this remains a private workspace
- [ ] Redirect URLs limited to the deployed portal origin
- [ ] Backups/export tested

## Test queries to run in SQL editor

```sql
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;
```
