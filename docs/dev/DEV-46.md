# DEV-46: v1 review and release hand-off

**Status:** Merged (2026-11-30, PR #36 squashed, main f435795; head c7928a6 = a0e1316 + 1 docs commit; check, e2e, CodeQL green; scrub, verify, upload success; owner approved in the Dev Ops chat). Open: NVDA pass (owner), live Cloudflare pass and second-deploy update test with multi-tab check (Dev Ops). Earlier status: Part 2 done locally (2026-11-29): branch `review/dev-46-v1-hand-off` rebased on main d7b5a11, 11 commits, head bb7ca0d, not pushed; dev chat reports vitest 1491, typecheck, lint, build, e2e 83 green; I-1, I-2, I-3, M-1, M-2, M-5, M-6 fixed test-first; M-3, M-4, M-7 deferred or accepted; security re-check pending; the NVDA pass (owner), the live two-deploy update check (Dev Ops) and the real-data check (DEV-44) are open. Earlier status: (sent to dev chat 2026-11-29 on the owner's go; main df1a1d4; the security scan (criterion 2) is done: 0 Critical, High, Medium, SC-1 to SC-7 closed; the NVDA pass (criterion 3) needs the owner; the Cloudflare move DEV-56 runs in parallel with Dev Ops)

**Goal:** An independent review of the whole v1 change set and a clear hand-off to the Dev Ops chat for versioning and release.

**Objectives:**
- Review, fix serious findings, check accessibility and browsers, and prepare release notes.

**Scope:** Fix or refinement (review).

**Acceptance Criteria:**
1. One whole-change review by a fresh reviewer on the most capable model, using the plan's Review Focus (5 items) with one line of evidence each, plus checks for security, privacy, data integrity (a v0 stored row still loads), accessibility, copy and the engine boundary.
2. One complete security scan by the security chat once all v1 feature tickets are merged (owner decision 2026-11-29: finish the development tickets first, then one scan over the finished feature set). It covers DEV-38 groups, DEV-39 metadata, DEV-40 correlation, DEV-41 full page and log viewer, DEV-42 exports and report, DEV-43 JUnit (delta), DEV-45 PWA (service worker, cache, offline, update flow), DEV-52 and the CI scripts. Its flags become dev tickets (Critical and Important fixed with tests that failed first; Low fixed or accepted with a ruling). When the scan is closed, the security chat publishes `docs/security/review-2026-11-22.md` with its status table in one push (owner decision), via the Dev Ops chat on the owner's yes.
3. Accessibility: axe on every new screen and dialog in both themes, a keyboard-only walkthrough, and one screen reader pass (NVDA on Windows) with notes.
4. Browsers: the e2e smoke flow runs on Chromium, Firefox and WebKit (install the extra browsers under the D: drive cache); list differences; check downloads, dialogs and IndexedDB behaviour for Safari risks.
5. Gate 3 checklist (spec 18): v1 done-when (works offline, accessibility pass done) and the real-data check published; list anything not met.
6. Critical and Important findings are fixed with tests that failed first; Minor findings are listed as deferred.
7. Troubleshooting line (security chat, 2026-11-29): add one line to the README or help (copy through UI/UX): if an update does not appear, close all FlakeLens tabs and reopen. Also verify on the live site that a real update across two deploys works (Dev Ops confirms on the next main deploy).
8. Release notes draft and the list of spec changes needed, handed to the Dev Ops chat. Version number, tag, merge and deploy are the Dev Ops chat's call.

**Details:**
- Plan: `docs/superpowers/plans/2026-11-25-v1.md`. Needs first: DEV-28 to DEV-45.
- Same process as DEV-07 and DEV-19: one fix pass, rulings and deferred minors reported to the planning chat.
- Not covered by earlier tests: Firefox and Safari.

**Skills/Plugins:** superpowers:executing-plans, superpowers:test-driven-development, superpowers:verification-before-completion, superpowers:requesting-code-review, security-review.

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

**Known items from the dev chat (2026-11-29), to review and fix or rule in DEV-46:**
1. `src/ui/screens/Report.test.tsx`: 6 tests fail intermittently in a full `vitest run` under load (seen 3 times), pass alone and on rerun. Not diagnosed (timeout, first transform or async clipboard race). Fix the race without retries; CI retries (1) now hide such flakes, so check the job summary for flaky tests.
2. e2e: the locator in `e2e/a11y.spec.ts` matched the PWA toast text and was fixed; check other loose `role=status` locators for collisions with the offline-ready toast.
3. PWA: first visit is not controlled by the worker until a reload (no clients.claim, by design), so the "ready offline" toast can appear a moment before it is true; decide wording or timing with UI/UX. Not tested on real iOS Safari, Firefox, WebKit; the install prompt is covered only by event tests.
4. PWA precache is 41 files, 1.95 MB per build, re-downloaded on every update; fine now, note it for the release notes.
5. The e2e "corrupt stored row" flake in `e2e/import.spec.ts` (not from a recent ticket, undiagnosed).
6. Masking limits (DEV-51) are accepted and documented; DEV-52 and the Info note on uncapped key paths.
7. DEV-44 (real-data check) is held until CI has enough artifacts, including failing or retried runs; the README must say plainly that detection was checked on the flake lab only until then.
8. CodeQL (owner enabled default setup 2026-11-29; languages javascript-typescript and actions, weekly plus on push and PR): open alert #1, js/identity-replacement, `src/engine/cause/classify.cut.test.ts` line 25: the test replaces the text with itself (a no-op in a test, no security impact). Fix: delete the `.replace(...)` call (the assertion is unchanged) in the DEV-46 fix pass, or dismiss the alert as "used in tests". Not a launch blocker. CodeQL is listed as an added control in the security review's status table.

**Part 1 result, independent review (2026-11-29, fresh subagent on Opus, read-only, branch f5fe41e; the dev chat re-verifies each finding while fixing):**
- Review Focus 1 to 4 hold (XML limits, bounded input cuts, hostile metadata, correlation gating). Focus 5 does NOT fully hold: offline works; an update works for ONE open tab only.
- IMPORTANT I-1: after a deploy, tabs that did not click Reload keep old JS while the worker deletes the old precache, so their lazy chunks and the parser worker 404 and the page goes blank (no error boundary); the e2e misses it because the test build only changes the index chunk. Fix: every tab reloads or shows a sticky Reload on controllerchange; an error boundary and a vite:preloadError handler offering Reload; test with a changed lazy chunk.
- IMPORTANT I-2: removing a file during a long import brings it back in memory when the import ends, and Undo no-ops; label edits during an import are lost. Fix: fold the import result onto the current dataset, or disable Remove and label edits while importing.
- IMPORTANT I-3: Clear all data within the 10 s Undo window leaves the Undo toast alive; pressing Undo restores the file after the clear. Fix: clearAll drops pending undo toasts and an epoch counter makes restoreRemoved refuse.
- MINOR M-1 dynamic imports without catch (part of I-1); M-2 not-imported CSV/JSON text lacks redactSecrets in loaded.ts; M-3 log match counting uses raw text but marking uses masked text (search the displayed text, memoise); M-4 keep one live region mounted in Toasts; M-5 drop a useless e2e timeout line; M-6 dead code; M-7 frame-ancestors cannot be set by a meta tag (accepted: Cloudflare headers, DEV-56).
- Clean: secret masking, markdown and CSV injection, worker scope and hash check, privacy, v0 and corrupt rows, engine boundary, copy, reduced motion. Not checked by the reviewer: browsers, axe, screen reader, Safari, Firefox, a 200 MB drop.
- Fix pass order (planning, test-first, one commit each): I-3, M-2, I-2, then I-1 and M-1 after the Cloudflare worker fix (branch fix/dev-56-redirected-index) is merged, because both touch the worker; M-3, M-4, M-5, M-6; M-7 accepted. The security chat re-checks I-1 (worker and update flow), I-3 (privacy) and M-2.
