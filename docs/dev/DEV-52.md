# DEV-52: verify-report fails over-long fields instead of cutting them

**Status:** Done locally (2026-11-29, branch `ci/dev-52-verify-long-fields` off origin/main b584131, worktree `flakelens-dev52`; dev chat reports 1388 unit, typecheck, lint, build green; e2e not rerun, CI scrub and verify steps exercise it; not pushed). New hash verify-report.ts 1858d53aeeb5ee06 (was 009f494ed878daf7); scrub-report.ts unchanged 1cfebf8680c97688. Security APPROVED 2026-11-29 (commit `8df7476`). Info follow-up, not blocking, rides the next change to verify-report.ts: for email, absolute-path, secret-like and forbidden-key problems the key path is still printed uncapped, and a key NAME that is itself an email would print into the public CI log (only possible after a scrub regression, because the scrub writes allowlisted key names only). Fix: apply short() to every key path, print the placeholder `<unknown key>` for a key not in ALLOWED_KEYS, same for the CLI line output, with a test using an email-shaped key.

**Goal:** The CI report verifier never leaves part of a field unscanned.

**Objectives:**
- Make `scripts/verify-report.ts` reject a string field longer than `TEXT_CAP` (50,000 characters) instead of cutting it at that length.

**Scope:** CI/CD script (small). Security chat requested it (2026-11-28, priority Low); the dev chat proposed it.

**Acceptance Criteria:**
1. `scripts/verify-report.ts` fails the report when any string field (any key path) is longer than `TEXT_CAP` (50,000). It reports the key path only and never prints the value.
2. Test: a report with a 50,001-character string fails at that key path; a 50,000-character clean string still passes; the failure output holds no part of the value (use a recognisable filler, not a key-shaped literal; build fake values at run time).
3. Existing verify and scrub tests unchanged and green. The scrub still never emits a field over about 2,000 characters, so a clean report never trips the new rule.
4. Report the new `verify-report.ts` hash (sha256 prefix, as before) to the planning chat; the security chat re-reads the diff.

**Details:**
- Current hashes (DEV-51): scrub-report.ts 1cfebf8680c97688, verify-report.ts 009f494ed878daf7.
- Why: a cut leaves the tail unscanned, so a secret past character 50,000 would pass the verifier. Failing closed is the same idea as DEV-50.
- Branch: the Dev Ops chat names it; the dev chat writes the code, Dev Ops owns the PR and CI.

**Limitations/Restrictions:**
- Version control and every CI/CD change belong to the Project Dev Ops chat; commit only task files; no push, no merge.
- No key-shaped literals in code, tests or docs (GitHub push protection).
- No new dependency. Plain commit messages, no Claude attribution.

**Definition of Done:**
- Tests first and seen failing, then passing; vitest, typecheck, lint and build green; PR with green check and e2e (scrub and verify steps green); the security chat re-reads the diff.
