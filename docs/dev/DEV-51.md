# DEV-51: Close the three secret-masking gaps (security review of DEV-36 and DEV-37)

**Status:** Done locally (2026-11-28, commits `c519f45` and `d2319e9` (scrub cleanText cut fixed; scrub-report.ts hash now 1cfebf8680c97688, verify-report.ts unchanged 009f494ed878daf7) on `feat/dev-51-secret-masking` from origin/main a7bc1b7, worktree `flakelens-dev51`; dev chat reports 1386 unit + 74 e2e, typecheck, lint, build clean; not pushed or merged). M-1 Basic/Token masked like Bearer (bare only if credential-shaped); M-2 one exported KNOWN_TOKENS list in normalize.ts used by the app, scrub-report.ts and verify-report.ts; M-3 cutAtBoundary() in quote(), normalizeMessage and redactSecrets; 15 timing tests under 100 ms. The residual in the scrub cleanText pre-slice is fixed in d2319e9. Security chat re-check after the merge.

**Goal:** `redactSecrets` masks the common credential shapes the security review found unmasked, and no quoted evidence shows a piece of a secret.

**Objectives:**
- Fix three gaps found by the security chat (2026-11-28) in `src/engine/group/normalize.ts` and the evidence quote.

**Scope:** Backend (engine) + the CI scrub script.

**Acceptance Criteria:**
1. M-1, HTTP Basic: `redactSecrets("Authorization: Basic dXNlcjpwYXNz")` must not leave the base64 credential. Today the word "Basic" is taken as the value and the credential (under 24 chars) stays. Add `Basic` and `Token` next to `Bearer`, for example `/(?:Basic|Bearer|Token)[ 	]{1,10}[A-Za-z0-9._~+/=-]{1,2000}/gi` on the same line. Keep line breaks (the earlier "Bearer swallowed line breaks" bug must not return). Tests with and without a following line.
2. M-2, known token shapes: mask `AKIA` and `ASIA` followed by 16 uppercase letters or digits (AWS key id, 20 characters), `sk_live_`, `sk_test_`, `pk_` and `rk_` Stripe-style keys followed by 16 or more letters or digits, and the `-----BEGIN ... PRIVATE KEY-----` marker line. Bounded quantifiers only. Tests: an AWS-style id (the prefix `AKIA` plus 16 uppercase letters) and a Stripe-style key (the prefix `sk_live_` plus 24 letters) masked; the tests build these fake values at run time by joining the prefix and the filler, so no key-shaped literal is stored in any source or doc file (GitHub push protection blocks such literals); still masked: `ghp_`, `ghs_`, `github_pat_`, JWT, `sk-ant`, `npm_`, `xoxb-`, `AIza`. Mirror the AWS pattern in `scripts/scrub-report.ts` (same gap there) with a test.
3. M-3, evidence cut before masking: `quote()` in `src/engine/cause/classify.ts` cuts evidence at 300 characters before masking, so a token straddling character 300 leaves a prefix (under 24 characters) that the mask skips (reproduced: 5 characters of a 40-character token showed in the Groups evidence). Fix: if the cut lands inside a run of token characters, move the cut back to the start of that run, or mask the full line before cutting (as `log.ts` `cutLine` already does). Test with a token that straddles the cut at several offsets. Check every other place that cuts text before display or export (Groups template, exports, the panel) and report the result.
4. Every new regex is bounded or linear and has a timing test (50,000-character hostile input in under 100 ms), added to the existing ReDoS tests.
5. Honest limits documented (no code): natural-language secrets ("password is hunter2"), Cookie and Set-Cookie values under 24 characters, and long letters-only strings are best effort. Search the app copy and the docs (privacy text, Start, README, SECURITY.md) for any claim like "secrets never appear"; the accurate wording is "common secrets are masked". Report what you find; UI/UX decides any copy change (planning relays).
6. All existing tests, the lab and the fake-token tests (`FAKE-TOKEN-NOT-A-SECRET-000000`) still pass; the exports, the report and the log viewer tests still show no raw secret.
7. CI scrub, bare tokens in the kept commit subject and branch (Dev Ops finding on DEV-50, LOW, not blocking): in the `runs:false` path of `scripts/scrub-report.ts` used for the commit subject and branch, bare tokens are no longer masked (`ghp_` plus 36 characters in a subject, or a branch like `feature/sk-ant-api03-...`, would be published; `password=...` is still masked). Add one small bounded known-prefix list shared by `scrub-report.ts` and `verify-report.ts` and applied in that path: `ghp_`, `ghs_`, `gho_`, `github_pat_`, `sk-`, `xox[abp]-`, `npm_`, `AKIA` or `ASIA` plus 16 characters, `[spr]k_(live|test)_`, `AIza`, `eyJ` (JWT). Do not change the DEV-50 files before DEV-50 merges (the security chat reviewed those hashes); this item is applied after. The same list covers the AWS mirror in criterion 2. Tests for each prefix in a subject and in a branch name; verify fails on any of them.

**Details:**
- Source: security chat review of DEV-36/37 on origin/main 01fe386 (ReDoS clean, sinks masked, three gaps above). The security chat re-checks the branch after the merge.
- Needs first: DEV-50 merged (same file `normalize.ts` may be touched there).
- Files: `src/engine/group/normalize.ts`, `src/engine/cause/classify.ts`, `scripts/scrub-report.ts` and their tests.

**Skills/Plugins:** superpowers:test-driven-development, superpowers:verification-before-completion, security-review.

**Limitations/Restrictions:**
- Version control (branches, pull requests, merges, tags, version numbers) and every CI/CD change belong to the Project Dev Ops chat. Work on the branch the Dev Ops chat names; commit only task files; no push, no merge.
- Visible text only from `src/ui/copy.ts`; no new copy expected.
- No new network calls, accounts, secrets or dependencies.
- Plain commit messages, no Claude attribution.

**Definition of Done:**
- Tests written first and seen failing, then passing.
- `npx vitest run`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run e2e` green.
- Committed on the branch named by the Dev Ops chat; development report sent to the planning chat; the security chat re-checks.
