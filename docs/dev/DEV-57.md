# DEV-57: Restore the router chunk split for Vite 8.4

**Status:** Merged (2026-12-01, PR #51 squashed, main 8cc31cc; vendor group, vite ^8.4.0, vite Dependabot ignore removed; Security approved head fe5c29f). Live check on flakelens.pages.dev and Security's main check pending. Earlier: Sent to the dev chat on the owner's go (2026-12-01). Optional; not a v1 blocker. Built locally in worktree `flakelens-dev57` on origin/main ac4027a, uncommitted, branch to be named by Dev Ops. Finding: there is no router package; the "router" chunk was an accidental shared chunk that rolldown inlines into `index` on 8.4. Fix: `build.rolldownOptions.output.codeSplitting.groups = [{ name: 'vendor', test: /node_modules/ }]`, vite ^8.4.0. Sizes: before (8.3.8) index 337, router 183, worker 103 kB; 8.4.0 no rule index 527; 8.4.0 + vendor rule index 87, vendor 388 (gzip 121), router 47, worker 103 kB. Budget 500 kB unchanged. AC 1 deviation (router 47 kB, not 183) accepted by planning. vitest 1508, typecheck, lint, build, e2e 84 green. Merged as #51 (8cc31cc), Security approved fe5c29f; branch `feat/dev-57-router-chunk` (Dev Ops). The Dependabot vite ignore rule and its ci-config test are removed in the same PR as the vite bump (Dev Ops asked the dev chat). Note: the 500 kB budget covers `index` only; `vendor` (388 kB) sits outside it by design, so the precache must list every chunk. Next: commit, Security lockfile read, Dev Ops PR, then Dev Ops removes the vite ignore from PR #47.

**Goal:** Keep the main bundle under the 500 kB budget on Vite 8.4 or later, so Dev Ops can remove the Dependabot ignore for the vite minor.

**Objectives:**
- Make the build split the router code into its own chunk again.
- Take vite 8.4.x without raising the bundle budget.

**Scope:** Build configuration (frontend tooling). No app behaviour change.

**Background (Dev Ops findings, 2026-12-01):**
- Vite 8.3.8: main `index` chunk about 335 kB plus a separate router chunk about 183 kB.
- Vite 8.4.0 (rolldown 1.3.4, up from 1.2.19): the router chunk is gone and `index` is about 527 kB. Total bytes are the same; only the split changed. `lucide-react` is not involved.
- `e2e/bundle.spec.ts` ("dist holds no test helpers...") fails because the main bundle is not under 500 kB. The 500 kB line is Vite's own chunk warning.
- PR #47 (main a748ea4) added a Dependabot ignore for the vite minor so the other bumps could merge (PR #48). That ignore is the thing this ticket removes.

**Acceptance Criteria:**
1. With vite at the latest 8.4.x (and the matching rolldown), `npm run build` produces a main chunk under 500 kB and a separate router chunk of about the same size as before (about 183 kB), by an explicit rule in `vite.config.ts` (a chunk grouping for the router package), not by a default.
2. `e2e/bundle.spec.ts` passes unchanged: the budget stays at 500 kB, no test helpers in `dist`.
3. The offline app still works: `scripts/pwa-build.ts` precaches every built file including the new chunk names, the SHA-256 check passes at install, the cache name still derives from the build files, and the PWA e2e tests pass (offline reload, update toast, two tabs).
4. No change in the bundle's content beyond chunk boundaries: no new dependency, no new network call. The CSP hash or header rules in `scripts/csp.ts` and `public/_headers` need no change (report if they do).
5. If vite 8.4.x cannot be made to split reliably, stop and report with the chunk sizes of every option tried. Do not raise the budget without the planning chat's approval.
6. Dependabot: after this merges, tell Dev Ops to remove the vite ignore rule added in PR #47 (Dev Ops makes that change, not the dev chat).

**Details:**
- Plan: nothing new; this is tooling follow-up to the Dependabot update (PRs #46 to #48).
- Check first in a fresh worktree: build on 8.3.8 and on 8.4.x, list the chunks, and compare which modules land in the router chunk. Then add the smallest chunk rule that restores it.
- Security chat: review the lockfile diff if the PR changes it (it should only move vite and rolldown).

**Skills/Plugins:** superpowers:executing-plans, superpowers:verification-before-completion.

**Limitations/Restrictions:**
- Version control (branches, pull requests, merges, tags, version numbers) and every CI/CD change belong to the Project Dev Ops chat. Work on the branch the Dev Ops chat names; commit only task files; no push, no merge.
- Each worktree runs its own `npm ci --ignore-scripts`; no junctions to another worktree's `node_modules`.
- Visible text only from `src/ui/copy.ts`; this ticket adds no copy.
- No new network calls, accounts or secrets. No new dependency; a vite or rolldown version change only as named here.
- Plain commit messages, no Claude attribution.

**Definition of Done:**
- `npx vitest run`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run e2e` green.
- Chunk sizes before and after in the report.
- Committed on the branch named by the Dev Ops chat; development report sent to the planning chat.
