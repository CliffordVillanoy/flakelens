# DEV-56: Move hosting to Cloudflare Pages (proposal)

**Status:** Approved to start per the security chat's report that the owner said "go ahead with the Cloudflare move" in the security chat on 2026-11-29 (not yet said in the planning chat; planning asked the owner to confirm in one line). This supersedes the earlier "stay on GitHub Pages until there is a budget" decision, because Cloudflare Pages is free. Conditions: each code step is its own PR with green `check` and `e2e`, the security chat reviews the diff before merge, and the owner says yes at each merge in the Dev Ops chat. Open questions 2 to 4 below still need the owner's answers before PR A.

**Goal:** Real response headers (frame guard, nosniff, referrer policy, a real CSP header) and an exact-host origin, which closes S-1 and S-8 from the security review.

**Objectives:**
- Serve the same static build from Cloudflare Pages with a `_headers` file.
- Keep returning visitors on the old address from being stranded.

**Scope:** CI/CD and hosting (Dev Ops chat), with the security chat reviewing the headers.

**Plan (Dev Ops, 2026-11-29; summary):**
1. `public/_headers` (copied to dist): the current CSP plus `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy: no-referrer`, Permissions-Policy (clipboard-write must stay allowed: the Copy buttons need it), HSTS max-age one year without preload, COOP and CORP same-origin; `Cache-Control: no-cache` on `/sw.js`, `/index.html` and the manifest; immutable one year only on `/assets/*` (hashed names); fonts, sample and brand files keep the default (unhashed names). Optional report-only CSP with `style-src 'self'` to test S-5 safely.
2. One shared CSP constant (`scripts/csp.ts`) used by `vite.config.ts` and a headers test; live check with `curl -I` on `/`, `/sw.js`, `/manifest.webmanifest`, an asset, a font and the sample manifest, plus a browser pass (console, install, offline, Copy, a second-deploy update).
3. Cutover in separate PRs, each with the owner's yes, green checks and security review: PR A headers, then verify live; PR B README and docs links to the new address plus a smoke e2e at base `/`; PR C turns GitHub Pages into a redirect stub plus a replacement `sw.js` at the old address that skips waiting, deletes `flakelens-*` caches, unregisters and sends open pages to the new URL (otherwise returning visitors keep the old cached app); keep the stub for weeks; then the owner disables GitHub Pages and Dev Ops removes `pages.yml`; SPEC, DESIGN, DEV-24 and the review doc last. Data at the old origin does not carry over (users re-import). Rollback per step: revert the PR, or roll back in the Cloudflare dashboard.
4. Security register: S-8 closes (pages.dev is on the Public Suffix List, so the origin is an exact host), S-1 is fixed by header, DEV-24 becomes optional, and a new boundary appears (the Cloudflare account and Git integration). Owner rules: no secrets, tokens or deploy hooks in Cloudflare; install command `npm ci --ignore-scripts`; two-factor on the account.

**Open questions for the owner:** (1) Do we move at all (the earlier decision was to stay on GitHub Pages until there is a budget; Cloudflare Pages is free)? (2) Move before the 1.0.0 release (the release then has its final address) or after it? (3) The address (`flakelens.pages.dev` or another name; a custom domain costs money)? (4) Accept that existing users must re-import their files at the new address?

**Security review changes to the plan (security chat, 2026-11-29; all eight apply):**
1. `Cross-Origin-Resource-Policy: cross-origin` on `/brand/*` only (the rest keep same-origin).
2. Permissions-Policy also sets `clipboard-read=()` (clipboard-write stays allowed for the Copy buttons).
3. Exactly one `Cache-Control` per path, verified live with `curl -I`.
4. A `public/404.html` (the host's not-found page: static, no user data, no external requests).
5. A `/_headers` check: a test that the file exists in `dist/` and its rules match the shared CSP constant and the expected paths.
6. The Cloudflare build sets `NPM_CONFIG_IGNORE_SCRIPTS=true` as a NON-secret build variable (no secret variables, tokens or deploy hooks in Cloudflare; previews and build comments off; the GitHub app limited to the flakelens repository).
7. Old-address stub: the activate order (delete `flakelens-*` caches, then unregister, then send open pages to the new address) and the caveat that browsers check a changed worker script only about once a day, so some visitors reach the stub late.
8. Stub lifetime: one month, then the owner disables GitHub Pages.

**Register effect once verified live:** S-8 and S-1 close, DEV-24's frame guard becomes optional, and a new boundary B7 (Cloudflare account and Git integration) is recorded.

**Owner decision, recorded 2026-11-29 (told to the Dev Ops chat; relayed by Dev Ops):** only the Cloudflare link (`https://flakelens.pages.dev/`) is showcased, and "for this project we will just showcase this as is since we do not have an enterprise level budget". So the known limits of the Cloudflare setup are ACCEPTED as they are: a third-party account in the supply chain; builds on push to main without waiting for CI; old links rely on the redirect stub only; no data migration (the owner re-imports files); not hosted on GitHub itself; the free-tier build limit. Not done by decision: no custom domain, no paid add-ons, no deploy token from a GitHub Action, no export or import feature for the move. GitHub settings (collaborators-only PR creation, automatic deletion of head branches) are owner clicks for security reasons.

**Progress (main d7b5a11, Dev Ops report 2026-11-29):** PR A merged (#34, squash d7b5a11: public/_headers, public/404.html, scripts/csp.ts shared constant, scripts/headers.test.ts; the pwa build leaves _headers and 404.html out of the precache; run 46259123756 green; the owner said "keep PR A"). Live headers verified with curl -I by Dev Ops and the security chat (CSP with frame-ancestors 'none', nosniff, no-referrer, permissions policy, HSTS, COOP; one Cache-Control per path; /index.html is a 308 to /). S-1 is fixed; S-8 closes at PR B. DEFECT FOUND LIVE: the DEV-45 worker stored a redirected index.html (Cloudflare's 308), so returning visitors get ERR_FAILED online and offline (verified with headless Chromium). Fix on branch `fix/dev-56-redirected-index` (3 commits off d7b5a11: 3b5943e store plain non-redirected copies, 7a3630e drop content-encoding and content-length, 82af7a8 redirect-host e2e; security approved the code at 7a3630e; worker tests 14, pwa e2e 5/5), not pushed, waits for the owner's yes in the Dev Ops chat. DO NOT showcase the Cloudflare link until the fix is merged, deployed and re-checked live. The update test (second deploy updates the worker) follows the fix. PR B (README and docs links, waits for the fix) and PR C (redirect stub and replacement worker on the old address, kept one month, security reviews first) are not started; step 5 (disable GitHub Pages, remove pages.yml) is not approved. The build variable NPM_CONFIG_IGNORE_SCRIPTS=true is not confirmed by the owner. Open owner answers in the Dev Ops chat: the yes to push the worker fix, and whether the Cloudflare build variable `NPM_CONFIG_IGNORE_SCRIPTS=true` was added.

**Limitations/Restrictions:**
- Version control, CI/CD and hosting accounts are the owner's and the Dev Ops chat's; the owner creates the Cloudflare account and approves every step. No secrets or tokens are placed in Cloudflare or the repo. Plain commit messages, no Claude attribution.
