# DEV-55: CI hardening from the security scan, and an error-text artifact

**Status:** Done (2026-11-29). Criteria 1 and 2 merged (PR #31, main df1a1d4; persist-credentials: false on 3 checkouts, npm ci --ignore-scripts in 4 places, ci-config tests guard both). Criterion 3 done: throwaway PR #32 (run 46245079093, head b304774, red on purpose), scrub, verify and upload succeeded; artifact e2e-report-73-1 read by the security chat: CLEAN (email became [email], runner and Windows paths became [path], Basic credentials and api_key values became [redacted]; verifier clean); PR closed unmerged and branch deleted; the artifact is left to expire.

**Goal:** Close the CI finding of the scan and exercise the CI scrub on a real failing artifact before the v1 release.

**Objectives:**
- Stop the checkout token from staying in `.git/config` during jobs.
- Produce one real artifact that contains error text and read it.

**Scope:** CI/CD (Dev Ops chat). Small.

**Acceptance Criteria:**
1. SC-5 (Low): `actions/checkout` keeps the job token in `.git/config` (persist-credentials default) while repo code runs (`npm run e2e`, tests, build). The token is read-only (`contents: read`) so the impact is small. Set `persist-credentials: false` on every `actions/checkout` in `.github/workflows/ci.yml` and `pages.yml` (and any other workflow), and add a check in `scripts/ci-config.test.ts` that fails when a checkout step lacks it. Jobs that need git credentials later (none known) must be called out first.
2. Optional, only if it works: `npm ci --ignore-scripts` in CI (only a `prepare` script exists, which CI does not need). The security chat tried `tsx` with it in a scratch install; the full build and the Playwright path are not verified: try it on the PR; if anything breaks, keep plain `npm ci` and say why.
3. Error-text artifact: the error-text path of the CI scrub has not run on a real artifact (artifact 56 had 74 passing tests). Open one throwaway same-repo PR (branch from main, not merged) with one deliberately failing test and one test that passes on retry, so the artifact holds error text. Check provenance with `gh run view` (headBranch, event, headSha), tell the security chat the run id, and have the owner download it for the security chat to read. Then close the PR and delete its branch. The failing test must not use a key-shaped literal. Do NOT merge it.
4. Report the PR number and the run ids to planning.

**Details:**
- Needs first: nothing. The `check` and `e2e` job names stay unchanged.
- The security chat re-checks the commit and reads the artifact.

**Limitations/Restrictions:**
- Version control and CI/CD belong to Dev Ops; the owner approves each push and merge in the Dev Ops chat.
- Plain commit messages, no Claude attribution. No key-shaped literals.

**Definition of Done:**
- PR with green `check` and `e2e` and the new test merged; the throwaway PR closed; the security chat read the error-text artifact.
