# DEV-46 hand-off: v1 review, accessibility, browsers, Gate 3, release notes

Written by the dev chat on branch `review/dev-46-v1-hand-off` (off main df1a1d4). Version, tag, merge and deploy stay with the Dev Ops chat.

## 1. Troubleshooting line (for UI/UX, through planning)

Proposed place: a new README section `## Troubleshooting`, between "Privacy and Data Handling" and "Technology Stack" (or just before "Feedback"). Proposed text, one line:

> **An update does not appear.** Close all FlakeLens tabs and windows, then open FlakeLens again. The new version is installed in the background and starts on the next fresh open.

The app already offers a Reload button in the update toast; this line is for people who dismissed it or never saw it. Not added to the app UI (no copy key needed). If UI/UX wants it in the app too, the natural place is the Settings page under About, as a tooltip on the version line (new interim key `settings.about.updateHelp`).

## 2. NVDA screen reader checklist (needs a human; NOT done)

Use NVDA with Firefox or Chrome on Windows, dark and light theme, in this order. Note anything that is announced wrongly, twice, not at all, or in a confusing order.

1. Start: page title, the heading "Find your flaky tests", Browse files, Try sample data, "How do I get a report file?" (opens and reads).
2. Try sample data, then Tests: the heading, tab names with counts (Tests, Groups), the status filter buttons (pressed state), the search box name, the table: is each row read as one test with status, score and evidence in a sensible order? Is the status pill read as a word?
3. Open a test (Enter on a row): the side panel is announced; the Close link; the sections "What this means" and "Latest failure".
4. Open full view: the log region ("Log for ..."), line numbers should not be read; the search box; the "n of m" match count (live region); Copy line; evidence chips and "Quoted from the log" wording.
5. Groups: group names, cause chips ("likely"), the cause tip.
6. Export menu and Report: the menu opens and closes with Esc; Copy Markdown and Download .md announce their result (toast is a polite status); the sample-data line.
7. Settings: the theme and density groups (pressed state), the shortcuts switch (role switch, on or off), the Install row (button, then "Installed" pill).
8. Dialogs: Clear all data, Remove file, Leave sample, shortcuts sheet: focus moves in, is trapped, Esc closes, focus returns to the button that opened it.
9. Toasts: file removed with Undo (read once, politely, without stealing focus), "FlakeLens now works offline." (first visit), update toast with Reload.
10. Import: a file with a notice (for example a partial import): the banner is read as one status, with its lines.
11. Keyboard shortcuts: with NVDA browse mode on, single-key shortcuts must not fire while typing in a field; check the Settings switch turns them off.
12. Zoom 200 percent and a 375 px wide window: nothing is cut off, nothing needs sideways scrolling.

## 3. Keyboard-only walkthrough (done by the dev chat, Chromium)

A scripted Tab walk (not committed) over Start, Tests, Settings and Loaded data, 12 to 30 stops each:

- Order follows the visual order on every screen. No keyboard trap: the walk wraps from the last control back to the browser chrome and then the first control.
- Every stop shows a focus ring except the Tests search box, whose focus is shown by its border (measured as no outline or shadow; contrast was checked by axe, which passes). Minor: confirm the border change is at least 3:1 against the field (WCAG 2.4.11/1.4.11); not changed.
- "Skip to results" is the first stop after the document on Settings and Loaded data (fine); it is not offered on Start (nothing to skip to).
- The offline-ready toast's Dismiss button joins the tab order at the end of the page, after the content: correct for a toast that must not take focus.
- Existing e2e `keyboard.spec.ts` covers shortcuts, panel open and close, and Esc.

## 4. Axe coverage

Axe runs in both themes on: Start (and a failed file), Tests (sample, own data, columns open, export open, panel, empty filter, no search match, missing test, skipped banner, storage-off warning), Loaded data (commit label states), Full test page (log, search, no failures), Groups (no match, cause tip), Report (no data, preview, Markdown, empty view), Settings (and thresholds open), the Clear data, Remove file, Leave sample and shortcuts dialogs, and the undo toast. Added in DEV-46: the Settings install row (offered and installed), the offline-ready toast, and the update toast (in `e2e/pwa.spec.ts`).

Not scanned (gaps, all low risk): the Safari how-to line on Settings (needs a Safari user agent), the import progress state, the import banner with a "shortened" line (same component as the other banner lines), the Settings page at phone width.

## 5. Gate 3 checklist (spec section 18)

Gate 3 = v1 done-when (works fully offline, accessibility pass done) plus the real-data check.

| Item | Status |
|---|---|
| JUnit XML importer | Met (DEV-43), with import caps (DEV-54) |
| Failure fingerprinting, grouping, rule-based cause classifier | Met (DEV-38) |
| Run metadata | Met (DEV-39) |
| Correlation by browser, shard, OS, time | Met (DEV-40) |
| Test detail page, run timeline, log viewer | Met (DEV-41); search made linear (DEV-54) |
| Markdown, CSV, JSON export and report | Met (DEV-42) |
| PWA install and offline use | Met (DEV-45): offline load, sample and import tested; update flow tested with two builds |
| Works fully offline | Met on Chromium; not tested on real Safari or Firefox |
| Accessibility: axe every screen, both themes | Met on Chromium |
| Accessibility: keyboard-only walkthrough | Met (scripted, section 3) |
| Accessibility: screen reader pass (NVDA) | NOT done: needs the owner (checklist in section 2) |
| Real-data check of the flaky detector (spec 11.1) | NOT met: DEV-44 is held until CI has enough artifacts; the README now says detection was checked on the flake lab only |
| Firefox and WebKit | Not run yet (see the report: the browsers must be downloaded first) |
| Security scan | Closed: 0 Critical, High, Medium; SC-1 to SC-7 handled |
| Launch checklist: demo GIF, evaluation in README with limits, issue templates, security policy | Evaluation with limits: met; issue templates, policy, code of conduct, contributing: met (6f5f5de); demo GIF: not checked |

## 6. Spec changes needed (for planning and Dev Ops)

1. Section 7 (PWA): the worker is hand-written, not vite-plugin-pwa: precache of build files only, each checked by sha-256, cache name `flakelens-precache-<build hash>`, no clients.claim, skipWaiting only after the person clicks Reload, scope is the app folder.
2. Section 15 (offline behaviour): first visit is not controlled until a reload; Clear all data removes only the app's own non-precache caches (names starting `flakelens-`) and keeps the build precache; the app shares its origin with other projects on github.io, so every storage key is prefixed `flakelens`.
3. Section 9 and 9.1 (import): text caps (title 2,000, file 1,000, suite 500, project 200, message and stack 100,000 characters), cut at a token boundary, one notice `import.partial.textShortened`; a failure log is therefore at most about 200 KB per attempt (the 5 MB log case is now bounded at import).
4. Section 11.1 and 18: real-data check still open (DEV-44); update the gate status date.
5. Secret masking (DEV-51): list the documented limits (natural-language secrets, short Cookie values, letters-only strings, unknown-prefix keys under 24 characters).
6. CI: the e2e report is scrubbed by an allowlist and checked by a verifier (DEV-49, DEV-50, DEV-52); CodeQL default setup is on.
7. README roadmap and the copy doc sections 9 and 13 (new notice text, install tip, iOS line, retired hint keys).

## 7. Release notes draft (v1)

**FlakeLens v1: from a ranked list to the reason and the report**

New
- Import JUnit XML reports as well as Playwright JSON.
- Failures are grouped by their fingerprint, with a likely cause for each group (always "likely", with the quoted evidence from the log).
- A test page with the run timeline and a log viewer: search the whole log, jump to the evidence, copy a line. Large logs stay fast.
- Correlation by browser, shard and time, with a plain note when there is too little data to say anything.
- Export the tests as CSV or JSON, and a Markdown report you can paste into a ticket. Secrets in names and paths are masked.
- Label imported files with a commit, and remove single files with Undo.
- Install FlakeLens as an app and use it offline after the first visit. An update asks you before it reloads.
- Settings: theme, row density, single-key shortcuts, the ranking rules, and Install.

Safer
- Passwords, tokens and keys in imported text are masked in more shapes (Basic and Token credentials, AWS and Stripe style keys, private key markers).
- Imported names and messages are capped in length, with a notice when text was shortened.
- Everything FlakeLens stores in the browser is prefixed `flakelens`; Clear all data also removes the app's own caches.

Known limits
- Detection was checked on the flake lab only; a check on real CI history is still open.
- Secret masking is pattern based: it does not catch a secret written as a sentence.
- Each update downloads the whole app again (about 2 MB).
- Not yet tested on real Safari or Firefox; screen reader pass pending.
