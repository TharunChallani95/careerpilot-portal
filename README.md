# CareerPilot Portal

Private job-search workspace: email-and-password or magic-link sign-in, job board, transparent match scoring, and application tracking backed by Supabase.

## Current state

Static frontend (`index.html`, `app.js`, `match.js`, `style.css`) with no build step. Data, auth, Row Level Security and the `track_job` RPC live in Supabase and are not yet represented in this repository.

## Portal UI

Search by title, company, location or skills. Use the location menu to narrow results by market, remote work or possible sponsorship. All jobs is the default. Shortlist combines bookmarks and Saved. Applications groups Applied and Interviewed. History groups Rejected and Archived. Sort by match or date. Clear filters keeps the selected sort. Insights and export contains summary counts and CSV download.

Use the star to bookmark a job on this browser. Open Details and tracking for scoring evidence, description, follow-up prompts, stage and notes. The board no longer shows a résumé checklist. Existing saved notes and shortlist IDs are preserved.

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

## Job refresh status

The signed-in board shows the last successful refresh and latest discovery time among loaded jobs in local time. Failed refreshes retain the previous timestamps. This is separate from discovery run history.

## Listing review

The default board sets aside low-fit jobs, likely duplicates and unverified listings aged 90 days or more. Show more restores them. Search, explicit filters, saved stages, private notes and stars preserve access. No listing is deleted. Age uses published_at when present and discovered_at otherwise.

Best match gives a 12-point ordering bonus to relevant international jobs with a positive sponsorship statement. The visible score stays on a 100-point scale. Salary checks use annual INR only and apply the existing ₹40L ceiling rule in India. Experience ranges are compared with 11 years. Notice periods have no penalty. Unknown pay and ambiguous experience are left for review.

Insights and export → Check employer boards performs read-only requests to Greenhouse, Lever and Ashby. The browser sends employer board slugs to the provider with no credentials or referrer. It never requests an arbitrary listing URL. Responses are bounded and checked against original URLs. Missing results are not proof of closure. Empty, malformed, blocked or incomplete feeds and unsupported domains remain unverified. Results stay in memory until refresh or sign-out.

Likely duplicates share a stable URL or employer requisition, or agree on normalized employer, title, location and a substantial description across sites. Different requisitions are preserved. Similar titles alone do not trigger suppression.

### Application availability

Signed-in loads and visible tabs at 08:00 and 20:00 IST recheck supported boards. Returning to a tab after a missed interval also checks. Use Insights and export → Check employer boards to retry. Checked shows the local time of a successful board read.

Open requires an explicit positive employer statement. Listed means the URL appears on the board. Unverified includes missing URLs and failed checks. Closed requires explicit closure. Expired uses elapsed ISO deadlines and Closing soon marks the final 72 hours before the cutoff. Date-only values allow the last time zone to finish the day. Confirm the actual local cutoff and application form on the original site. Untracked closed and expired roles move under Show more.

Newest first includes low-ranked and duplicate results. Closed or expired untracked roles stay under Show more. Missing descriptions and alert summaries are labelled on cards. Alert-only information retains the incomplete-description scoring cap.
