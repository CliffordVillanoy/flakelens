# DEV-44: Real-data check of the flaky detector (FlakeLens's own CI history)

**Status:** Waiting for data, LOCAL ONLY (owner decision 2026-11-28: no external dataset; FlakeLens's own CI reports from DEV-49 are the source; this check runs on the owner's machine first and nothing from it is added to the main repository). Do not start until enough runs exist (criterion 1).

**Goal:** Finish the flaky detector's definition of done (spec 11.1 item 5) with real data we already own: the scrubbed Playwright reports that CI uploads on every run (DEV-49), and publish the result honestly, even if modest.

**Objectives:**
- Collect and convert the CI reports into FlakeLens imports.
- Run the engine on them and publish what it finds, with the limits.

**Scope:** Backend (evaluation), local only.

**Local-only rule (owner, 2026-11-28):** the converter and evaluation scripts, the downloaded reports, the results and the write-up stay outside the main repository: no branch, no PR, no commit to `main`, no README link, no `docs/eval/` file. Work in a local scratch folder on the D: drive (for example `.cache/real-data/`, which is git-ignored, or a folder outside the repo) and send the numbers to the planning chat as a report. Whether anything is published later is the owner's decision.

**Acceptance Criteria:**
1. Data gate (planning decides when to start): at least 60 CI report artifacts (`e2e-report-*`) exist, from at least 3 weeks of runs. Below that, report "not enough data yet" with the count and stop; do not publish numbers from fewer runs. The artifacts expire after 90 days, so the owner downloads them into `.cache/ci-reports/` on the D: drive every few weeks (see `docs/ci-reports.md`).
2. Ground truth, stated honestly: the reports hold Playwright's own `flaky` status (a test that failed and then passed on retry in the same run) and `unexpected` failures. A test counts as truly flaky if Playwright marked it `flaky` in any run, or if the owner lists it as known flaky (for example the "corrupt stored row" test in `e2e/import.spec.ts`, and runs that overlapped on the preview port). Tests never marked flaky are treated as stable, so precision is a lower bound. If no test was ever flaky, say so: that is the result, not a failure.
3. Run the engine (all reports imported as one history, oldest first, commit shown) and report precision, recall and F1 at several history lengths (spec 17), the top false positives and false negatives with short reasons, and the baseline "any retry-based flaky mark" (here the baseline equals the ground truth, so say that the comparison is about detecting flakiness across runs and commits, not retries within one run).
4. Add a second, no-download check that does not need labels: how the app's ranking, groups and causes look on this real history (any grouped failure messages, any environment events such as the preview-port clashes). Describe what it shows; make no accuracy claim from it.
5. A local write-up (a Markdown file in the scratch folder, not in the repo) holds method, the number of runs and tests, the date range, ground truth rules, numbers and limits (one small Node and Playwright project, mostly green, our own tests, tests are deterministic by design, so a low flaky count is expected). Nothing is linked from the README; the README keeps saying the detector was measured on the flake lab only until the owner decides otherwise.
6. Do not change thresholds in `src/engine/config.ts`; record suggestions. Any change is its own ticket with the flake lab rerun.
7. Only the scrubbed artifacts are used; no raw data is committed (nothing is committed); no work data; no external downloads.

**Details:**
- Plan: `docs/superpowers/plans/2026-11-25-v1.md`. Needs first: DEV-49 (merged, PR #24) and DEV-43. Reports: GitHub Actions artifacts `e2e-report-<run>-<attempt>` (see `docs/ci-reports.md`).
- Why this source: the owner declined the Zenodo FTW dataset and Mozilla and FlakeFlagger were set aside (research in the dev chat, 2026-11-28). Findings kept for later: FlakeFlagger (Zenodo 4450723, CC BY 4.0, real Maven reports with labels) and Mozilla Treeherder (sheriff-classified intermittents, per-test passes must be reconstructed) are the post-v1 options if wider real-data evidence is wanted.
- Honest expectation: our own suite is small and deterministic, so there may be few or zero flaky tests. To get signal sooner, the owner may run the CI workflow manually on `main` and on PRs; e2e does not run on push to main.

**Skills/Plugins:** superpowers:executing-plans, superpowers:test-driven-development, superpowers:verification-before-completion.

**Limitations/Restrictions:**
- Version control (branches, pull requests, merges, tags, version numbers) and every CI/CD change belong to the Project Dev Ops chat. Work on the branch the Dev Ops chat names; commit only task files; no push, no merge.
- Visible text only from `src/ui/copy.ts`; list every new interim copy key in the report (the UI/UX chat confirms them later).
- No new network calls, accounts or secrets. A new dependency only as named in the ticket; report its name, version and licence.
- Every regex or loop over untrusted text is bounded or linear and has a timing test (plan, Global constraints).
- Plain commit messages, no Claude attribution.

**Definition of Done:**
- Tests written first and seen failing, then passing.
- `npx vitest run`, `npm run typecheck`, `npm run lint` and `npm run build` green; `npm run e2e` green when the app changes.
- Committed on the branch named by the Dev Ops chat; development report sent to the planning chat.
