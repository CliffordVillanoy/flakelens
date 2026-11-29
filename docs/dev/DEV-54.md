# DEV-54: Security scan fixes: log search freeze, import text caps, JSON commits masking

**Status:** Done locally (2026-11-29, branch `fix/dev-54-security-scan-fixes` off origin/main 6992644, worktree `flakelens-dev54`, 5 commits 72df83d SC-1, 663e4fd SC-2, 34d4c70 SC-6 tests, 081282e e2e adaptation, 755509e final plural wording of import.partial.textShortened (security approved up to 081282e; 755509e is text only); dev chat reports vitest 1468, typecheck, lint, build, e2e 78 green; not pushed). SC-1: one linear sweep, 500 marks per line, the current hit always marked. SC-2: caps in src/engine/import/caps.ts (title 2,000, file 1,000, suite 500, project 200, text 100,000), applied before hashing; new notice import.partial.textShortened (interim copy "{count} very long names or messages were shortened to keep the app fast.", 13 words). SC-6: no code change needed, the JSON export's commits is a count, not text; tests pin it. Consequence: a failure log is now at most about 200 KB, so the e2e 5 MB log test became a 1,000-line log; the 5 MB window and timing stays covered by the LogViewer unit test. Security APPROVED SC-1, SC-2 and SC-6 closed at 081282e; the delta 755509e is for the security chat to confirm as text-only.

**Goal:** Close the Low and Info findings of the full v1 security scan that need code, so a hostile or huge input cannot freeze or slow the app.

**Objectives:**
- Make the log viewer's search marking linear.
- Cap imported text lengths in both importers.
- Pass the JSON export's `commits` through the masking helper like the other text fields.

**Scope:** Frontend (log viewer) and backend (importers) and the export. One ticket, one branch, three commits.

**Acceptance Criteria:**
1. SC-1 (Low): `segments()` in `src/ui/components/LogViewer.tsx` has a quadratic mark loop (for every cut it filters all marks); with a dense search such as the single letter "a" on an EXPANDED long line the tab freezes (2,000 chars 20 ms, 10,000 chars 94 ms, 20,000 chars 1.9 s, about 4x per doubling; a 50,000-char line takes 12 s or more per render). Build the segments in ONE linear sweep over the sorted marks and cap the marks per displayed line (for example 500). Test first: a 50,000-char line with the query "a" renders in under 100 ms (unit timing test on the segment builder), plus a test that results are identical to the old behaviour on small inputs (including overlapping evidence highlights and match highlights).
2. SC-2 (Low): no length cap on imported test title, file, suite titles, project, failure message or stack (only the 50 MB file cap). A 20 MB title imports in 15 ms but each CSV export then takes 0.9 s and each Markdown report 1.1 s. Cap at import in BOTH `playwright.ts` and `junit.ts`: title 2,000, file 1,000, each suite title 500, project 200, message and stack 100,000 characters each, cut with the existing safe-cut helper (`cutAtBoundary`, so a token straddling the cut does not leave a prefix; mask-then-cut order is unchanged for display). One notice when text was shortened (new notice code, listed in `stored.ts`; interim copy key listed in the report for UI/UX). `stored.ts` shape needs no change. Tests first: a 20 MB title imports capped with the notice in both importers; exports stay fast (under 100 ms for the capped data); the existing fixtures import unchanged.
3. SC-6 (Info): `exportData.ts` writes `commits` in the JSON export without `redactSecrets`; pass it through the same `text()` helper as the other fields. Test with a fake token built at run time (no key-shaped literal in source or docs).
4. No regression in masking, the 150-row log windowing, the 5 MB log timing tests or the JUnit and Playwright fixtures. Rule 8 and the word budgets unaffected (the notice text is a toast or banner: respect the banner budget of 20 words).

**Details:**
- Source: security chat full scan of origin/main 6992644 (2026-11-29): 0 Critical, 0 High, 0 Medium, 7 findings. SC-3, SC-4 and SC-7 are owner GitHub settings; SC-5 is DEV-55 (Dev Ops).
- The security chat re-checks each fix (commit hash or PR) before the review document is published.

**Skills/Plugins:** superpowers:test-driven-development, superpowers:verification-before-completion, security-review.

**Limitations/Restrictions:**
- Version control, PRs, merges and CI/CD belong to the Project Dev Ops chat; work on the branch it names; no push, no merge.
- Visible text only from `src/ui/copy.ts`; list new interim keys for UI/UX.
- No new dependency, no network. No key-shaped literals in code, tests or docs (GitHub push protection): build fake keys at run time.
- Every regex or loop over untrusted text bounded or linear with a timing test.
- Plain commit messages, no Claude attribution.

**Definition of Done:**
- Tests first and seen failing, then passing; vitest, typecheck, lint, build and e2e green; commit hashes reported to planning, who forwards them to the security chat.
