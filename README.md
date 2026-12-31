# CareerPilot Portal

Private job-search workspace: email-and-password or magic-link sign-in, job board, transparent match scoring, and application tracking backed by Supabase.

## Current state

Static frontend (`index.html`, `app.js`, `match.js`, `style.css`) with no build step. Data, auth, Row Level Security and the `track_job` RPC live in Supabase and are not yet represented in this repository.

## Branch purpose

`billu/password-login` is a review branch. `main` is unchanged until the owner reviews and merges.

## Upgrade direction

See `docs/upgrade-plan.md` and `docs/product-spec.md`.

## Authentication

Sign in with email and password (Supabase `signInWithPassword`) or with a magic link. If you forget your password, choose **Forgot password?** to email yourself a recovery link; opening it (`type=recovery`) shows a set-new-password form, and after updating you sign in with the new password. Magic links keep `create_user: false`, so only already-registered emails can sign in; a password must first be set for the existing Supabase user. Sessions persist across visits with `autoRefreshToken`, `persistSession` and `detectSessionInUrl` enabled, and the app signs out after 30 days without activity.

## Security notes

- Never commit `.env`, service-role keys, database passwords or personal data.
- The Supabase publishable key in the frontend is not a secret; safety depends on RLS and RPC authorisation.
- Schema and policies must be added under `supabase/migrations/` before backend changes are made.
