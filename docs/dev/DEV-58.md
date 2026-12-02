# DEV-58: Retire GitHub Pages (DEV-56 step 5)

**Status:** Sent to Dev Ops on the owner's go (2026-12-02). DO NOT RUN BEFORE 2026-12-30 (the bridge month started 2026-11-30). On or after that date it still needs the owner's explicit yes in the Dev Ops chat and Security's review of the change.

**Goal:** Turn off the old GitHub Pages address after the one-month redirect bridge, so only https://flakelens.pages.dev/ serves FlakeLens. This closes DEV-56.

**Objectives:**
- Remove the redirect stub and the Pages workflow.
- Disable GitHub Pages in the repository settings.
- Update the docs that name the old address.

**Scope:** CI/CD and hosting (Dev Ops). Docs by the planning chat through Dev Ops.

**Acceptance Criteria:**
1. Gate: today is 2026-12-30 or later, and the owner says yes in the Dev Ops chat. Before that date, do nothing and report "not yet".
2. Pre-check, report the result to planning: the old address still serves only the redirect stub (meta refresh to flakelens.pages.dev and the replacement `sw.js`); the new address is healthy (200, headers, worker controls the page, offline reload works); Pages workflow runs are green. If the new address is unhealthy, stop.
3. One PR, `check` and `e2e` green, no bypass unless the owner allows it for a docs-only PR: delete `.github/workflows/pages.yml` and the `redirect-stub/` folder with its tests and any config that lists them; keep `public/_headers`, `public/404.html` and the Cloudflare build untouched. Security reviews the diff before merge.
4. After the merge, with the owner's yes: disable GitHub Pages in the repository settings (Settings, Pages, unpublish). The old address then returns 404. Record the result.
5. Verify after: https://cliffordvillanoy.github.io/flakelens/ returns 404 (or GitHub's Pages-off page); https://flakelens.pages.dev/ unchanged; no workflow fails because of the removal; CodeQL and Dependabot unaffected; `git ls-remote` shows only `main` and the `v1.0.0` tag.
6. Docs follow in one docs PR (planning writes the text, Dev Ops commits): README and SECURITY drop "old address retiring" wording; SPEC 19.2 security row says the old address is retired; DEV-56 and DEV-24 set to Done; `docs/security/review-2026-11-22.md` S-1 and S-8 marked fully closed (Security writes that row).
7. No change to the app code, the version number or the `v1.0.0` tag.
8. Security additions (2026-12-02):
   - The PR may delete only `.github/workflows/pages.yml`, `redirect-stub/` and the tests or config entries that name them. `ci.yml`, `public/_headers`, `public/404.html` and the Cloudflare build files stay byte-identical (Security checks the diff).
   - Before the merge: confirm the `protect-main` ruleset requires only `check` and `e2e` (no Pages check), and grep the tests (for example `ci-config.test.ts`) for `pages.yml` and `redirect-stub` so `check` does not fail on a missing file.
   - After Pages is off: also delete the `github-pages` environment (Settings, Environments) so no deployment rule or old deployment history stays; fetch both `https://cliffordvillanoy.github.io/flakelens/` and `.../flakelens/sw.js`: both 404.
   - Keep the path `/flakelens/` on the old address unused by any other project: a returning visitor's old worker can stay installed on that origin and serve an old cached app under that path. Other pages of the owner on that domain are not affected.
   - Check that no place still links the old address: the repository About website field, the v1.0.0 release notes (they link only the new address), README and SECURITY (step 6).

**Details:**
- Plan: DEV-56 step 5. Rollback: revert the PR and re-enable Pages (the old address returns as a stub only after `pages.yml` runs again).
- Known effect, accepted: a returning visitor whose browser never visited during the bridge month keeps the old app's cached worker on the old origin until they clear site data; they can always open the new address. Visitors who did visit got the replacement worker, which unregistered itself and moved them to the new address.
- If the owner wants a longer bridge, the date moves; this ticket waits.
- Security chat review: yes (CI workflow and hosting change). Security marks S-1 and S-8 fully closed after step 4 is verified.

**Skills/Plugins:** superpowers:verification-before-completion.

**Limitations/Restrictions:**
- Version control (branches, pull requests, merges, tags, version numbers) and every CI/CD change belong to the Project Dev Ops chat. Every push, merge, deletion and settings change needs the owner's yes in the Dev Ops chat.
- No Claude attribution in commits or pull requests.
- No new network calls, accounts or secrets. No change to Cloudflare settings: no secrets, tokens or deploy hooks there.

**Definition of Done:**
- Pages workflow and redirect stub removed on `main`, GitHub Pages disabled, old address 404, new address unchanged, report with the checks above sent to the planning chat and the security chat.
