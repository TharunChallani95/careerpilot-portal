# Changelog

## Unreleased (feat/password-recovery)

- Password recovery: **Forgot password?** emails a recovery link; opening it (`type=recovery` / `PASSWORD_RECOVERY`) shows a set-new-password form that updates the password via Supabase `updateUser`, then returns to sign-in.
- Email-and-password sign-in alongside magic links, with persistent auto-refreshing sessions and 30-day inactivity sign-out. Auth tests added.

## Previously unreleased (billu/careerpilot-upgrade)
- Dual India/International queues with DevOps+GenAI-led scoring.
- ₹40L floor flag/cap, experience/notice/contract/shift/tool-risk flags.
- Profile filter and dashboard counts. Match tests added.
- Discovery health panel, new-24h/applied counts, archived excluded.
- Needs-attention follow-up list (filter, count, sort, card warning).
- Salary, freshness and hide-risk filters.
- Company filter and export visible jobs to CSV.
- Filters remembered between visits, with reset button.
- Role-family filter: DevOps, GenAI, DevOps+GenAI, Automation/SDET, QA/QE.
- Top visible matches strip.
- Source registry and roadmap status docs.
- Pipeline/family analytics strip and pending-plan/email/resume docs.
- Possible-duplicate count and migration 0002 review pack.
- Source count and last-checked summary from job_sources.

## Portal health

Added job refresh status and fixed an undefined search bar during board startup. Synthetic mobile checks covered load, failure, recovery and sign-out.

## Role matching and mobility

Screen manual-only and unrelated quality titles separately from mixed automation roles. Require an explicit sponsorship offer for the visa filter.

## Simplified job board

Replaced preset rows and the advanced panel with a single search row. Removed the per-card résumé checklist. Kept job tracking, shortlist, follow-up actions, CSV export and discovery insights. Fixed primary button contrast.

## Job quality

Added reversible listing cleanup, employer board checks, cross-site duplicate detection and sponsorship priority. Updated pay and experience matching. Removed notice-period scoring.

- Show application status, deadlines and employer check times. Recheck on load and twice daily while visible. Preserve tracked listings.

- Consolidate the job menu into four views. Preserve stages, notes and browser bookmarks.

- Show secondary matches in Newest first and label missing or partial descriptions.

- Flag malformed job alerts before scoring and distinguish saved listing summaries from missing descriptions. Original listing links remain available for review.
