# CareerPilot Portal

Private job-search workspace: passwordless sign-in, job board, transparent match scoring, and application tracking backed by Supabase.

## Current state

Static frontend (`index.html`, `app.js`, `match.js`, `style.css`) with no build step. Data, auth, Row Level Security and the `track_job` RPC live in Supabase and are not yet represented in this repository.

## Branch purpose

`billu/careerpilot-upgrade` is a review branch. `main` is unchanged until the owner reviews and merges.

## Upgrade direction

See `docs/upgrade-plan.md` and `docs/product-spec.md`.

## Security notes

- Never commit `.env`, service-role keys, database passwords or personal data.
- The Supabase publishable key in the frontend is not a secret; safety depends on RLS and RPC authorisation.
- Schema and policies must be added under `supabase/migrations/` before backend changes are made.
