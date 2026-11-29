# DEV-53: Version number and v1 release

**Status:** To do (owner decision 2026-11-29: planning picks the approach; owned by the Dev Ops chat; the release step waits for DEV-46)

**Goal:** The app and its exports show a real version, and v1 is released with a tag and notes.

**Objectives:**
- Replace `0.0.0` with a real pre-release version now.
- Release v1 as 1.0.0 once the v1 review passes.

**Scope:** Release management (Dev Ops chat). Planning's recommendation below; Dev Ops may adjust the mechanics.

**Acceptance Criteria:**
1. Now (small PR, separate from feature work): set `package.json` (and the lockfile's root version) to `0.9.0`, so the report footer and the JSON export show a pre-release number instead of 0.0.0. Check where the version is read (the report footer, the JSON `version` field, any About text) and that the tests do not pin 0.0.0. Docs: README and `docs/dev/README.md` unchanged except the status.
2. Rule: SemVer. 0.9.x for fixes before release; 1.0.0 is the v1 release. The version is changed only by the Dev Ops chat, in its own PR, never inside a feature ticket.
3. Release (after DEV-46 passes and the owner approves): PR that sets `1.0.0`; after merge, tag `v1.0.0` on that main commit and create a GitHub Release with short notes written from `docs/dev/README.md` (what v1 does, known limits: best-effort masking, rankings not calibrated, causes are likely not certain, real-data check status). No attribution lines.
4. The live site shows 1.0.0 after the Pages deploy (check the report footer on the sample data) and the release page links the live site.
5. After the release, branch protection stays as is; the tag is not deleted or moved.

**Details:**
- Dev Ops raised this on 2026-11-29: `package.json` is 0.0.0 on main, the report footer prints it. Plan from the v1 plan: 0.1.0 early, 1.0.0 at release; planning recommends 0.9.0 instead because v1 is feature-complete (DEV-28 to DEV-51 merged) and only the review, PWA and polish remain.
- Needs first: criterion 1 nothing; criteria 3 to 5 need DEV-45 and DEV-46.

**Limitations/Restrictions:**
- Version control, tags, releases and every CI/CD change belong to the Project Dev Ops chat; the owner approves each push and merge.
- No new dependency. Plain commit messages, no Claude attribution.

**Definition of Done:**
- Criterion 1 merged with green check and e2e; criteria 3 to 5 done at release, with the release page link reported to planning.
