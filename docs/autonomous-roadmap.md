# Autonomous roadmap (Billu)

Owner input minimised. Work happens on billu/careerpilot-upgrade.
Main is never changed without Tharun's explicit approval. No paid services,
no auto-applying, no recruiter messages, no secrets in Git.

## Done — Sprint 1 (30 Dec 2026)
- Dual-profile classification: India queue vs International queue.
- DevOps/GenAI titles score highest, then automation, then QA.
- India salary parsing; stated ceiling below ₹40L capped at 40 and flagged.
- Flags: below-grade experience vs 11 years, notice-period risk (2 months),
  contract, shift/weekend, mandatory tools not used, salary undisclosed.
- Portal: profile filter, India region, dashboard counts in job counter.
- Tests: tests/match.test.js (5 cases, node).

## Done — Sprint 2 (30 Dec 2026)
- Discovery health panel from discovery_runs (last run, status, added,
  discovered, duplicates, failed-source count), graceful if unavailable.
- Dashboard: new in 24h, applied/interview counts. Archived jobs excluded.

## Done — Sprint 3 (30 Dec 2026)
- Needs-attention list without schema change: applied 7d+, interview 3d+,
  saved 5d+, strong new match waiting 3d+ (good match 7d+). Filter checkbox,
  dashboard count, attention-first sort, warning on card, recomputed on save.
- Tests extended to 11 cases (attention rules, invalid dates, closed stages).

## Next, in priority order
1. Verify discovery automation evidence (Actions runs) — needs read access
   to private careerpilot-discovery or Tharun pasting run status.
2. Apply migration 0002 after backup check and Tharun approval; then
   salary/experience/source filters and stored follow-up dates.
3. Tier-A employer feed expansion in discovery repo (needs his approval —
   discovery repo is read-only until then).
4. Score calibration against application outcomes.

## Guardrails
- ₹0 operating cost; stop safely near free-tier limits.
- Permitted sources only; no CAPTCHA/auth bypass; no scraping against terms.
- Sponsorship only from quoted employer wording.
- Never fabricate skills/experience; unknown stays unknown.

## Status 30 Dec 2026 evening
Sprints 1-4 merged to main. Sprints 5-8 on branch awaiting Tharun review/merge together.
Next: source expansion in discovery repo, migration 0002 approval, email alerts design.
