# HANDOFF ARCHIVE

## 2026-11-25 — Codex — from 94a4480

## Current status (2026-11-24)

- **Stage 0 done** (Claude). The repository is scaffolded: licences, `.gitignore`, `.gitattributes`, README, and the docs in `docs/`. The Stage 1 assignment is `docs/STAGE1_SPEC.md`. The facts behind it are in `docs/STAGE1_INVENTORY.md` (UI strings, localStorage, views, external requests, how `data.js` is used). There is no app code yet.

- **Decisions:** D1–D13 (owner). **P1–P7 are proposals awaiting the owner** (`docs/DECISIONS.md` §B). Stage 1 is specified under them, and the owner confirms or changes them by the Stage 1 gate at the latest. P4 (0 required approvals) affects the branch protection steps below.

**Codex — Stage 1 (Foundation):** implement `docs/STAGE1_SPEC.md` completely, on the branch `stage1-foundation`, and open a pull request to `main` without merging it. Report as described in the spec's §9, then stop. Before you start, the owner pushes Stage 0 (step A0).

Next: Codex — Stage 1

Text removed from `docs/HANDOFF.md` is moved here **verbatim**, in the same commit as the removal. Each block sits under a heading with the date, the author and the commit it was taken from. Nothing is reworded. The newest block goes at the bottom.

*(No entries yet.)*

## 2026-11-25 — Claude — from 4d57c88

From "Current status (2026-11-25)":

- **Stage 1 done locally** (Codex, 2026-11-25). Branch `stage1-foundation` is pushed at `f0ccd61`. Vite builds the overview at `/` and the exact app-v2 UI at `/app/`; the pinned data/baseline importer, module split, 115-key Japanese i18n layer, unit tests, P1–P8 browser parity suite and SHA-pinned GitHub Actions workflow are implemented. The optional `windows-latest` CI job was not added because this PC is the Windows validation.

- **Pull request / CI:** `git push -u origin stage1-foundation` succeeded. `gh auth status` reports that GitHub CLI is not logged in, so Codex could not open the pull request. The owner must open `stage1-foundation` → `main`; no CI run URL exists until that pull request is opened because CI runs on pull requests and pushes to `main` only.

- **Decisions:** D1–D13 (owner), and owner-confirmed P1–P7 (`docs/DECISIONS.md` §B). P4 (0 required approvals) affects the branch protection steps below. Claude records the confirmed proposals as decisions at the Stage 1 gate.

## NEXT ASSIGNMENT

**Claude — Stage 1 gate (part 1A):** after the owner opens the pushed `stage1-foundation` branch as a pull request to `main`, review the implementation and run `docs/GATES.md` part 1A. Record the owner's confirmed P1–P7 as decisions at the gate. Do not merge.

Next: Claude — Stage 1 gate (part 1A)

## 2026-11-25 — Codex — from 54b10c8

From "Current status (2026-11-25)":

- **Stage 1 gate 1A: FAIL, first attempt** (Claude, 2026-11-25, commit `4d57c88`; details in `docs/GATES.md`). The app itself checks out: parity 28/28 on this PC, pixel-exact screenshots, no console errors, data hashes, i18n, CI config and secrets. The failure is five test-coverage gaps, F1–F5 under "NEXT ASSIGNMENT" below. Codex fixes only those, then Claude re-runs 1A. A second FAIL goes to the owner.

- **Verification on this PC:** `npm run check:data` passed; `npm run test:unit` passed (7 files, 16 tests, 3.56 s in the final run); `npm run build` passed (17 modules, 129 ms); `npm run test:browser` passed (28 tests, 10.3 min, run serially with one worker); therefore `npm test` passed. Afterward, `npm run import:data` imported 17 files from `59156e119bb4ec1652ac573e9cf821c0d064e9dc` and produced no data diff. `npx playwright install chromium` installed Chromium 159.0.8154.6 (Playwright build v1255). All browsers and test servers were closed.

## NEXT ASSIGNMENT

**Codex — Stage 1 gate 1A fixes (F1–F5).** Work on `stage1-foundation` (PR #1) and commit with the prefix `[Codex] Stage 1 fix:`.

- Fix **only** these five items.
- They are test and CI changes. **Do not change app code or pages** (`src/`, `app/index.html`, `index.html`, `vite/`). If a fix seems to need such a change, stop and write why here.
- Evidence for every item is in `docs/GATES.md`, "Stage 1 gate, part 1A, attempt 1".

**F1. A `{{` test on the built HTML that runs in CI and cannot be skipped.**
- `tests/unit/build.test.js` checks only `dist/app/index.html` and skips when `dist/` is missing.
- `test:unit` runs before `build` in `npm test` and `ci.yml`, so in CI this file is always skipped. Locally it can read an old `dist/`.
- Change it so that:
  - every `.html` file under `dist/` (at least `dist/index.html` and `dist/app/index.html`) is checked for `{{`, and a failure names the file;
  - the build checks (`{{`, the `data.js` hash, the 11 licences, the secret scan) run **after** `npm run build` and **fail** if `dist/` is missing. For example: add a script `test:build` = `vitest run tests/unit/build.test.js`, remove the `skipIf`, leave the file out of `test:unit`, and run `npm run test:build` right after `npm run build` in both `npm test` and `.github/workflows/ci.yml`;
  - before committing, you prove it fails: put `{{x}}` into a built `dist/index.html` by hand (do not commit it), run the check, and paste the failing line into this file. Then rebuild.

**F2. Exempt only aborted font-host requests from the console-error check (STAGE1_SPEC §6.4).**
- `tests/browser/lib/parity.js` and `tests/browser/gate.spec.js` ignore *every* console error that contains "Failed to load resource". A same-origin 404 would pass unnoticed.
- Ignore a console error only when it is "Failed to load resource" **and** `message.location().url` is on `fonts.googleapis.com` or `fonts.gstatic.com` **and** that request was aborted by the route. Count every other console error.

**F3. P4: add the `null` type and the safe `kb_custom` case.**
- STAGE1_SPEC §6.5 P4 lists `null`, but no key is seeded with `null`.
- Add a second P4 scenario ("P4-null") with the initial view of all five tabs as checkpoints. Seed:
  - `null` in each of these 11 keys, where app v2 shows 0 errors (measured at the gate): `kb_mute`, `kb_auto`, `kb_target`, `kb_newtoday`, `kb_ruletest`, `kb_ex_open`, `kb_ffcard`, `kb_read`, `kb_unknown`, `kb_glyphquiz`, `kb_glyph`;
  - `kb_custom` = the invalid JSON text `not-json`, which app v2 also handles.
- Leave out `kb_srs` = `null`, `kb_rules` = `null` and non-array `kb_custom`. App v2 throws on these (Open notes 7 and 9).

**F4. Reset from a filled state.**
- The P1 walk now runs as nine tests that each start from fresh storage. As a result, P1-58/59 reset storage that is almost empty.
- Keep those checkpoints, and add a scenario ("P1-reset-filled"):
  - seed the P3 returning-learner storage;
  - do one card review, one glyph quiz answer, one false-friend card rating and one 読解 "わからない" mark;
  - click `#reset` twice;
  - checkpoint the cards view (storage included), then nav to the other four tabs with one checkpoint each.

**F5. Complete `tests/browser/gate.spec.js` as STAGE1_SPEC §6.6 asks.**
- Add readable assertions on the **new app alone** (DOM and localStorage only):
  - (a) `kb_rules` is unchanged by the rule table test (the P1-09…13 actions);
  - (b) the number of glyph quiz inputs equals the baseline's (read that count from the baseline page);
  - (c) right after the click that opens the glyph list and the false-friend list, at most 30 rows/tiles exist (counted in the same `evaluate` as the click);
  - (d) one assertion for each distinct label in the "Harness origin" column of §6.5. Examples: the tone-stripped vi answer is judged right; Space flips the card; Enter judges a rule cell; reopening empties the inputs but keeps the colour; `paozi examples 2`; 20 per round; a miss returns to the end; the queue shrinks on OK; `kb_unknown` has the mark; `kb_read` has p0; the left passage gets ✓; a tab switch marks the passage read; 還 both readings are right and its usage opens; 行 is wrong; the 偽の友達 badge opens the tile focused; mute is stored; the tile toggle replaces in place; Enter closes the tile; About opens, closes and closes on Esc.
- A test may cover several labels. Name each label in the assertion message.

**After the fixes:**
- Run `npm ci`, then `npm test` (check:data → unit → build → test:build → browser, one after another).
- Record in this file:
  - the pass/fail counts;
  - the `test:browser` duration;
  - the F1 proof line.
- Push `stage1-foundation`. Do not merge. Add a CHANGELOG entry.
- The owner then reports the CI result on PR #1 under "Owner answers".

Next: Codex — Stage 1 gate 1A fixes (F1–F5)

## 2026-11-25 — Claude — from f58879b

From "Current status (2026-11-25)":

- **F1–F5 fixes completed** (Codex, 2026-11-25): tests, npm scripts and CI only. The required `npm ci` and sequential `npm test` passed: 20 unit tests, 2 build checks, 36 browser tests (17.3 min). Full evidence and the intentional F1 failure are below. The last gate result is still attempt 1 FAIL; next is Claude — Stage 1 gate 1A, attempt 2. CI for this fix commit awaits the owner's report on PR #1.

## Codex — F1–F5 fix evidence (2026-11-25)

- **Starting point:** clean `stage1-foundation` at `54b10c8a8268aab858200b2b7f4bfe19b0063607` (Claude's gate commit), confirmed before editing. The supplied workspace was the older `kanji-bridge`; the work was done in the sibling `kanjibridge-app`. The older repository was not modified.
- **Scope:** tests, `package.json` scripts, `.github/workflows/ci.yml`, and these handoff/changelog records only. No changes to `src/`, `app/index.html`, `index.html`, `vite/`, the imported baseline/data, dependencies or the lockfile.
- **F1:** `test:unit` excludes `build.test.js`; `test:build` runs immediately after `build` in both `npm test` and CI. Both build tests fail if `dist/` is missing (no skip). The recursive HTML check requires both entry pages, checks every `.html` file, and names the failing file. The pinned data hash, 11 licence files and whole-build secret scan remain checked.
- **F2:** parity and gate checks use the same console classifier. A resource error is exempt only for an exact URL recorded as aborted by the route on one of the two font hosts; exempt errors are recorded separately with their URLs. Five unit cases cover both allowed hosts, same-origin 404s, un-aborted/different font URLs, other hosts, other messages and missing locations. Every other console error is counted. Baseline fixture reads also block non-local requests; parity contexts close in `finally` even if error assertions fail.
- **F3:** `P4-null` seeds all 11 specified safe keys with JSON `null`, plus raw `not-json` in `kb_custom`, and checkpoints all five views. The retained v2 bugs in Open notes 7 and 9 remain excluded.
- **F4:** `P1-reset-filled` shares the exact P3 returning-learner seed, saves a card review, a glyph quiz answer, a false-friend rating and a reading unknown mark, clicks reset twice, then checkpoints cards and all other views including storage. P1-58/59 remain. Each long list settles before leaving; after the saved glyph answer, list mode releases the off-screen quiz inputs before reset.
- **F5:** seven readable gate tests name the Harness-origin labels and assert through the new app's DOM/localStorage. They cover rule storage isolation, quiz-input count read from the baseline page, same-evaluate initial chunk limits, all card/rule/false-friend/reading/glyph states, level counts, queue order and round lengths, usage links and focus, mute, in-place tile replacement, About and reset. The baseline quiz page is closed immediately after reading its count; glyph answers and filters are separate tests to stay within the existing timeout.

**F1 negative proof:** after a build, appended `{{x}}` by hand to the ignored `dist/index.html`, then ran `npm run test:build`. Exit **1**; **1 failed, 1 passed**. Exact failing line:

```text
AssertionError: dist\index.html: unfilled {{ placeholder: expected true to be false // Object.is equality
```

Then `npm run build` removed the marker and `npm run test:build` passed **2/2**. The injected file is not committed.

**Verification after the fixes (one heavy job at a time):**

- `npm ci`: PASS, 38 packages installed, 39 audited, 0 vulnerabilities.
- `npm test` runs `check:data → test:unit → build → test:build → test:browser` sequentially.
- `check:data`: PASS; imported data and baseline match the manifest.
- `test:unit`: **7 files, 20 passed, 0 failed, 0 skipped**, 5.47 s.
- `build`: PASS, 17 modules, 142 ms; only the existing classic `data.js` bundling notice.
- `test:build`: **1 file, 2 passed, 0 failed, 0 skipped**, 498 ms.
- `test:browser`: **36 passed, 0 failed, 0 skipped**, **17.3 min**, one worker. Includes the baseline harness, seven expanded gate tests, all existing parity checkpoints, `P4-null`, `P1-reset-filled` (1.2 min in this final run), and site/assets. Console/page-error and request checks passed. Therefore the full `npm test` exited **0**.
- Exploratory browser run: 7 passed, 1 failed (6.3 min). The new filled-reset setup navigated away during chunk rendering, leaving unequal partial hidden DOMs. Settling between actions fixed the setup; its focused rerun passed (1/1, 2.7 min). The final scenario additionally returns to glyph list mode after saving the answer to reduce browser load. No app change was needed.
- **Cleanup:** all test browsers and servers closed. After the suite, 0 `chrome-headless-shell` processes and 0 listeners on ports 4173, 4174 or 5173. Environment: Node v24.19.0, npm 11.17.0, Playwright 1.65.1 on Windows.
- **Delivery:** `stage1-foundation` only (PR #1), no merge; protected app/data/dependency paths still match `54b10c8`. Commit prefix `[Codex] Stage 1 fix:`. The owner reports the pushed commit's CI result under Owner answers.
- **CI for this fix commit:** pending the owner's report on PR #1. No CI request was made; external network use is limited to npm and the requested git push (the existing Playwright installation was reused).

## NEXT ASSIGNMENT

**Claude — Stage 1 gate 1A, attempt 2.** Review `stage1-foundation` (PR #1), re-check F1–F5 against the first-attempt findings in `docs/GATES.md` and the evidence above, and run the gate's required checks. The owner supplies the new CI result under "Owner answers". Record the gate result in `docs/GATES.md`; a second FAIL goes to the owner. The existing owner steps and gate 1B remain in force.

Next: Claude — Stage 1 gate 1A, attempt 2

## 2026-11-25 — Claude — from a39dcfd

From "Owner answers":

*(The pages.dev URLs and any notes from steps A and B go here.)*

## 2026-11-25 — Claude — from b54d8f0

From "Current status (2026-11-25)":

- **Stage 1 gate 1A, attempt 2: PASS pending CI** (Claude, 2026-11-25, commit `f58879b`; details in `docs/GATES.md`).
  - No app code changed since attempt 1. F1–F5 were each verified with Claude's own proofs: the `{{x}}` and missing-`dist/` failures, and a real-Chromium probe that shows a same-origin 404 is now counted.
  - `npm ci`, then `npm test` on this PC: exit 0. Unit 20/20, build checks 2/2, browser **36/36 in 13.8 min**, every screenshot pixel-exact.
  - **The only open item is CI on `f58879b`.** At the gate it was still running (owner's report) and no result came in. Green → the gate is PASS. Red → the gate is a second FAIL, decided by the owner (NEXT ASSIGNMENT below).

From "Current status (2026-11-25)" (replaced by an updated bullet):

- **Pull request / CI:** the owner opened PR #1 (`stage1-foundation` → `main`). GitHub Actions passed on it (1/1 checks, 2026-11-25, owner's report). GitHub CLI is not logged in on this PC, so agents cannot open pull requests or read CI runs. After each push, the owner reports the CI result (and, if possible, the run URL) under "Owner answers".

From "Open notes (for later stages)":

11. Stage 1 gate 1B (Claude): check that the Cloudflare build output directory is `dist` and that no deployed page (`/`, `/app/`) contains `{{`. A raw `{{app.title}}` appears only if the source HTML is served unbuilt (gate 1A, extra check 1).

From "NEXT ASSIGNMENT":

**Owner — confirm CI on `f58879b`, then steps A and B. After that: Claude — Stage 1 gate 1B.**

Gate 1A, attempt 2 is **PASS pending CI** (`docs/GATES.md`). Everything Claude can check on this PC passed. The only missing evidence is the GitHub Actions run on `f58879b`.

1. Open PR #1 → **Checks**, and look at `build-and-test` for commit `f58879b`. Write the result and the run URL under "Owner answers" above.
2. **If it is green:** gate 1A is **PASS**, and no further review is needed. Then do:
   - **step A** (connect Cloudflare Pages);
   - **step B** (protect `main`; the check `build-and-test` now exists).

   Paste the `stage1-foundation` preview URL and the production URL under "Owner answers". Then start **Claude — Stage 1 gate 1B** (`docs/STAGE1_SPEC.md` §11 items 11–13, plus Open note 11).
3. **If it is red:** gate 1A is a **second FAIL**. By the rule in `docs/GATES.md`, Claude does not write another fix list for Codex, and the owner decides. Save the failing step's log (or the `playwright-report` artifact) and bring it to a Claude session. The likely options are:
   - **(a) A CI-only problem** (Linux install, timing, or the 30-minute job limit; this PC's run took 13.8 min of browser tests). The owner lets Codex fix it under a narrow brief written from the log.
   - **(b) A real parity difference that appears only on Linux.** Claude analyses the report first, then the owner decides (a) or a spec change.
   - **(c) Merge anyway on local evidence.** Not recommended: step B makes a green `build-and-test` a merge requirement.

Next: Owner — confirm CI on f58879b (green → steps A and B, then Claude gate 1B; red → owner decides)

## 2026-11-26 — Claude — from fa4bc35

Heading "Current status (2026-11-25)" (renamed "Current status (2026-11-26)").

From "Current status (2026-11-25)" (replaced by updated lines):

- **Stage 1 gate 1B: items 11–12 PASS, item 13 after the merge** (Claude, 2026-11-25, commit `b54d8f0`; details in `docs/GATES.md`).
  - Item 13 (production from `main`) can only be checked after the merge (NEXT ASSIGNMENT).

## 2026-11-26 — Claude — from a696df0

From "Current status (2026-11-26)" (replaced by updated bullets":

- **Git:** identity `Hanje Unesaki <311183901+hanjejeme2023-oss@users.noreply.github.com>` (D9); check `git config user.email` before committing. `origin` = github.com/hanjejeme2023-oss/kanjibridge-app. Stage 0 was committed and **not pushed**: the owner pushes `main` (step A0 below).
- **Decisions:** D1–D20 (owner). D14–D20 are the confirmed proposals P1–P7, recorded at gate 1A. D17 (was P4: 0 required approvals) affects the branch protection steps below. No proposal is open.

From "Rules in force":

- Stage 1 changes nothing that a learner can see or do. A suspected app v2 bug is kept and written under "Open notes".

From "Owner steps after Codex Stage 1 passes the gate" (the whole section; steps A0, A and B are done":

## Owner steps after Codex Stage 1 passes the gate

**Do these after Codex Stage 1 passes the gate (part 1A in `docs/GATES.md`). Not before.** Only step A0 is needed earlier. Labels in the Cloudflare and GitHub dashboards change from time to time. If a label differs, look for the nearest match, and tell Claude what you saw.

### A0. Push Stage 0 (any time before Codex starts)

1. In a terminal in `kanjibridge-app`: `git push -u origin main`.
2. Open github.com/hanjejeme2023-oss/kanjibridge-app and check that `PROMPT.md`, `docs/` and `public/app/DATA-LICENSE.md` are there.

### A. Connect the repository to Cloudflare Pages (after Codex Stage 1 passes the gate)

1. Sign in at **dash.cloudflare.com** (2FA on).
2. Left menu: **Compute (Workers) → Workers & Pages** (older dashboards: **Workers & Pages**). Click **Create application**.
3. Choose the **Pages** tab (or the link "Looking to deploy Pages? Get started"). Then click **Import an existing Git repository** (older label: "Connect to Git").
4. Click **Connect GitHub**. In the GitHub window: install "Cloudflare Workers and Pages" on the account **hanjejeme2023-oss**, choose **Only select repositories → kanjibridge-app**, then click **Install & Authorize**.
5. Back in Cloudflare, select **kanjibridge-app** and click **Begin setup**.
6. **Project name:** `kanjibridge-app`, which gives `kanjibridge-app.pages.dev`. If the name is taken, choose a similar one and tell Claude.
7. **Production branch:** `main`.
8. **Build settings** (`docs/STAGE1_SPEC.md` §8):
   - Framework preset **None**;
   - Build command **`npm run build`**;
   - Build output directory **`dist`**;
   - Root directory left empty.
9. **Environment variables (advanced):** add `NODE_VERSION` = `24.19.0`. Add nothing else. Never add a key or password here.
10. Click **Save and Deploy**. Wait for the first build to finish. Its log should end with a success message.
11. Open the project → **Settings → Builds** (older label: Builds & deployments) → **Branch control**. Check that the production branch is `main` and that **Preview branches = All non-production branches**. Also check that **Build comments** on pull requests are on (they are by default).
12. Open the project → **Deployments**. Copy the preview URL of the `stage1-foundation` branch (or the pull request's comment link) and the production URL `https://kanjibridge-app.pages.dev`. Paste both into this file under "Owner answers", or give them to Claude.
13. Optional: in the project → **Settings → General**, check that **Access policy** for previews is off. The repository is public, so public previews reveal nothing new.

### B. Protect `main` on GitHub (after Codex Stage 1 passes the gate, and after CI has run at least once)

1. Open github.com/hanjejeme2023-oss/kanjibridge-app → **Settings** (2FA on).
2. Left menu: **Rules → Rulesets** → **New ruleset → New branch ruleset**.
3. **Ruleset name:** `protect-main`. **Enforcement status:** **Active**.
4. **Bypass list:** leave it **empty**. Even the owner goes through a pull request.
5. **Target branches:** **Add target → Include default branch** (`main`).
6. Tick these **Branch rules**:
   - **Restrict deletions**;
   - **Block force pushes**;
   - **Require a pull request before merging**, with **Required approvals = 0** (proposal P4: GitHub does not let the author of a pull request approve it, and every pull request here comes from the owner's account. The owner's approval is the merge itself). Also tick **Require conversation resolution before merging**;
   - **Require status checks to pass**, with **Require branches to be up to date before merging** ticked. Then **Add checks**, type `build-and-test` and pick the GitHub Actions check. It appears only after the workflow has run once on a pull request.
7. Click **Create**.
8. **Settings → Actions → General:**
   - **Fork pull request workflows from outside collaborators** = **Require approval for all external contributors**;
   - **Workflow permissions** = **Read repository contents and packages permissions**;
   - leave **Allow GitHub Actions to create and approve pull requests** unticked.
   
   Click **Save** for each section.
9. **Settings → Collaborators:** check that nobody else has write access. Only the owner merges.
10. Test it: on the Stage 1 pull request, the **Merge** button should stay blocked until `build-and-test` is green.

After A and B: Claude runs gate part 1B (`docs/STAGE1_SPEC.md` §11, items 11–13) on the preview URL. Then the owner merges the Stage 1 pull request.

From "NEXT ASSIGNMENT":

## NEXT ASSIGNMENT

**Owner — merge PR #1 and look at production. Then: Claude — Stage 1 gate 1B item 13 and the Stage 2 specification.**

Gate 1B items 11–12 passed on the preview (`docs/GATES.md`). Nothing blocks the merge.

1. **Optional, before merging:** open `<home>\kb-gate1b-shots\` and look at the screenshots side by side (`preview-<view>.png` and `published-<view>.png`; STAGE1_SPEC §11 item 12 asks the owner to look). Also, if you like, check steps A11 (Build comments) and A13 (preview Access policy) in Cloudflare. Neither one blocks the merge.
2. On PR #1, wait until `build-and-test` is **green on the last commit** (this gate's docs commit). The ruleset blocks the merge until then.
3. Check that every conversation on PR #1 is **resolved** (the ruleset requires it).
4. Click **Merge pull request** (a normal merge commit is fine; Squash is not needed). Do not delete anything else.
5. Wait for the production deployment in Cloudflare (project `kanjibridge-app` → Deployments, branch `main`). Then open `https://kanjibridge-app.pages.dev/app/` and check that the app looks the same as the preview. Write the result (and the deployment status) under "Owner answers".
6. **Claude — next session (start of Stage 2):** run the gate 1B item 11 checks on `https://kanjibridge-app.pages.dev` (`/`, `/app/`, the `/app` redirect, the `data.js` hash, the four attribution files, no `{{`) and record them in `docs/GATES.md` as item 13. Then write the Stage 2 specification (`docs/STAGE2_SPEC.md`) from PROMPT §5 and the Open notes for Stage 2 (6 and 10).

If the production build fails, do not change any setting: copy the build log from Cloudflare → Deployments and bring it to the Claude session.

Next: Owner — wait for green CI, merge PR #1, check https://kanjibridge-app.pages.dev/app/; then Claude — gate 1B item 13 and the Stage 2 spec

## 2026-11-26 — Claude — from 332c074

From "Current status (2026-11-26)", the end of the bullet "Stage 2 specification written":

  
  Codex starts after the owner's answers (NEXT ASSIGNMENT).

From "Current status (2026-11-26)":

- **Decisions:** D1–D21 (owner). D14–D20 are the confirmed proposals P1–P7, recorded at gate 1A. D21 (2026-11-26) takes the domain out of Stage 2. D17 (was P4: 0 required approvals) is what the ruleset uses. **Proposals P8–P13 (Stage 2) are open** (`docs/DECISIONS.md` §B).

From "Rules in force":

- Stage 2: the only visible changes allowed are the list in proposal P13 (`docs/STAGE2_SPEC.md` §5.5), once the owner confirms it. In Japanese, the app stays pixel-identical to app v2 apart from those items (the parity suite). A suspected app v2 bug is still kept and written under "Open notes".

From "NEXT ASSIGNMENT":

## NEXT ASSIGNMENT

**Owner — answer proposals P8–P13 and review the Stage 2 wording. Then: Codex — Stage 2 on the branch `stage2-languages`.**

Stage 1 is complete (gate PASS, `docs/GATES.md`). The Stage 2 specification is ready: `docs/STAGE2_SPEC.md`, with the strings draft `docs/STAGE2_STRINGS.md`.

1. **Owner:** answer **P8–P13** in `docs/DECISIONS.md` §B. Each has options (a)/(b) and Claude's recommendation; "P8 a, P9 a, …" is enough. Write the answers under "Owner answers" (or give them to Claude).
2. **Owner:** review `docs/STAGE2_STRINGS.md`:
   - §1 (terms, style) first;
   - then the **ja** and **ko** columns of §3 (and **en** if you like);
   - rows marked ★ need a decision: app name, view names, short labels, rating words, the Korean Windows menu names, and the new privacy sentence.
   
   Edit a cell directly, or write "Owner: …" in its memo. Then write "strings approved" (with any exceptions) under "Owner answers".
3. **Claude** (only if the answers change the spec or the strings): a short session that records P8–P13 as D-numbers and updates `docs/STAGE2_SPEC.md` and `docs/STAGE2_STRINGS.md`. If every answer is (a) and the strings are approved as they are, Codex may start directly, and Claude records the D-numbers at the gate.
4. **Codex — Stage 2** on the branch `stage2-languages` (already on GitHub; pull it first), following `docs/STAGE2_SPEC.md`:
   - step 1 first (the module split, no visible change, no test change);
   - push after each step;
   - report in this file (`docs/STAGE2_SPEC.md` §13);
   - stop with "Next: Claude — Stage 2 gate (part 2A)".
   
   Codex cannot open pull requests. The owner opens the pull request `stage2-languages` → `main` when Codex hands over, so that CI runs. Every push already gives a Cloudflare preview at `https://stage2-languages.kanjibridge-app.pages.dev`.

Next: Owner — answer P8–P13 and review docs/STAGE2_STRINGS.md (ja, ko, and en); then Codex — Stage 2 (branch stage2-languages)

## 2026-11-26 — Codex — from 6aa2a2d (next-assignment line)

Next: Codex — Stage 2 (branch stage2-languages, docs/STAGE2_SPEC.md; step 1 first: the Open note 10 module split, no visible change)

## 2026-11-26 — Codex — from 94cac44 (resolved clarification assignment)

Next: Claude — clarify Stage 2 Open notes 14–15 before Codex implementation


## 2026-11-26 — Codex — from 3cc6808

Next: Codex — Stage 2 step 2 (i18n core; Notes 14–15 answered)


## 2026-11-26 — Codex — from 7e81d50

Next: Codex — Stage 2 step 3 (app changes)


## 2026-11-26 — Codex — from 9bb7ea9

Next: Claude — clarify Stage 2 Open note 16 (N5 tag scope)


## 2026-11-27 — Codex — from 9aaad07

Next: Claude — clarify Stage 2 Open note 17 (N3 hover state)


## 2026-11-27 — Codex — from a35ff89

Next: Claude — clarify Stage 2 Open note 18 (N3 mobile nav scroll)


## 2026-11-28 — Codex — from cc532c9

Next: Claude — clarify Stage 2 Open note 19 (mobile nav visibility)

## 2026-11-28 — Codex — from c7741c7

Next: Claude — clarify Stage 2 Open note 20 (footer Reset displacement)

## 2026-11-28 — Codex — from the uncommitted Note-20 continuation draft based on c7741c7

Next: Codex — finish Stage 2 steps 3–5

## 2026-11-30 — Codex — from aab8ff8

Next: Claude — clarify Stage 2 Open notes 21–22 (inherited nav clipping and Korean footer)

## 2026-11-30 — Codex — from the uncommitted Notes-21–22 continuation draft based on aab8ff8

Next: Codex — finish Stage 2 steps 3–5

## 2026-11-30 — Codex — from e2535a9

Next: Claude — clarify Stage 2 Open note 23 (Japanese desktop nav after count changes)

## 2026-11-30 — Codex — from e2535a9, superseded by Note 23

- Responsive native selects share options, the exact approved marker/placeholder, one change handler and the current value. The initiating select receives focus without scrolling; language switches preserve the active learning state and progress. Hidden cached UI labels are refreshed without starting rounds or writing progress.
  - `#lang,#lang-footer`: §5.1's prescribed quiet select styling.

  - `#lang-footer`: hidden on wide screens, `font-size:12px;height:1.6em;padding:0 10px;align-self:center` fits the original footer line, preserving its height.

  - `@media(max-width:760px)`: `#lang` hides and `#lang-footer` displays, as approved in Note 19. The existing `.foot-links` gap remains 16px.

- **Note 19 (owner/architect, 2026-11-27):** extend N3 to remove `#lang-footer` from the body clone, hide both responsive selects during computed-style/pixel capture, skip both selects and descendants in computed styles, and restore their original inline styles afterwards. The strict selected-nav guard runs before this normalisation, with exactly one responsive switch displayed.

- **Note 18 (approved 2026-11-27):** guard full selected-nav visibility with the switch visible; save the new nav offset, hide the switch, align the new nav to the baseline for capture, then restore the switch and saved offset. Log differing original offsets for each capture/retry. This isolates the approved switch-width effect; all comparisons and tolerances remain unchanged.

- **Note 17 (approved 2026-11-27):** after N3 hides the new switch, move both pointers to `(0, 0)` before every capture and screenshot retry. Guard identical non-interactive element kinds at that point. This prevents the approved header-width change from producing different hover states. No click, focus/scroll adjustment, compared-field change or tolerance change is made.

## 2026-11-30 — Codex — from a4d7e52, superseded by Note 24

- **Note 23 (owner/architect, 2026-11-30):** N3 hides and removes only the footer switch. The header-specific offset alignment and pointer setup of Notes 17–19 are superseded. Compare the Japanese header's geometry and nav offset directly against app v2, and retain the Note 21 visibility guard with the footer switch visible.

- **Notes 21–22 (approved 2026-11-30):** `NAV_VISIBILITY_OVERFLOW_PX = 1` is shared by the parity pre-capture guard and i18n nav checks; this changes only the visibility guard, not screenshot or snapshot equality. Footer checks retain the stricter Japanese rectangle comparisons; en/ko permit at most two rows, require header/main stability, no horizontal overflow, both 16px gaps and unchanged Reset dimensions. The Korean two-row case is approved: `test-results/stage2-note21/ko-390-footer-visible.png` (baseline without switch: `ko-390-footer-without-switch.png`).

Next: Claude — clarify Stage 2 Open note 24 (mobile nav after the Glyphs count grows)

## 2026-11-30 — Codex — from 7225483

Next: Claude — clarify Stage 2 Open note 26 (N3 and focused Reset path)

## 2026-11-30 — Codex — from a3eaa96, archived at the Stage 2 handoff

## Current status (2026-11-26)

- **Stage 2 step 4 complete (Codex, 2026-11-30).** Generate `/`, `/ja/` and `/ko/` from one template and locale discovery. All pages have top language links, canonical/alternate URLs, sources and privacy, and work with JavaScript disabled. Removed the temporary unused-key exemption.
  - `npm test` passed: pinned data, 34 units (4.02s), build (169ms, zero warnings), 4 build checks (445ms), **88 browser tests (22.4 min)** with one worker. Built app JS: 64,060 bytes. Full log: `playwright/.cache/stage2-step4-full.log`.
  - `npm run shots:overview` passed **15 tests (2.1 min)** with network enabled for the app fonts. Inspected all 15 images. Dimensions: 1280×800 each. Sizes in bytes:

| Language | Cards | Rules | False friends | Reading | Glyphs |
|---|---:|---:|---:|---:|---:|
| en | 65090 | 71138 | 103599 | 83299 | 73678 |
| ja | 64847 | 68993 | 101090 | 84684 | 72710 |
| ko | 61002 | 65822 | 98145 | 78816 | 69242 |

- A local Vite dev probe passed for `/`, `/ja/`, `/ko/` and `/app/`. The focused production overview and assets tests also passed (4 tests, 5.9s). Browsers and servers closed.

- **Stage 2 step 3 complete (Codex, 2026-11-30).** The app has one footer language switch at all widths, localized logo links and en/ko content notices. Notes 23–26 record the final layout and parity contracts.
  - `npm test` passed: pinned data, 34 unit tests in 7 files (4.37s), build (178ms, zero warnings), 2 build checks (323ms), and all **85 browser tests (25.1 min)** with one worker. The focused P1-53..59 retry also passed (25.5s). en/ko count-change logs reproduced the clipping measurements in Note 25. Full log: `playwright/.cache/stage2-step3/full.log`. Browsers and servers closed.

- **2026-11-30 — Note 24 implemented locally. Paused on Note 26 (N3 and focused Reset path).** Recorded the owner's decision and added inherited app-v2 bug Note 25 with screenshots. The 1px guard checks nav clicks. Count changes preserve the original scroll behavior.
  - `npm test`: pinned data PASS, **34 units PASS** (7 files, 4.04s), build PASS (132ms, zero warnings), **2 build checks PASS** (322ms). Browser **84 PASS / 1 FAIL (26.1min)** with one worker and the existing timeouts. All 49 i18n tests passed. The 390px Glyphs tests logged right clipping of 8.1875px in en and 8.875px in ko after returning to All. The desktop layout, P1-48 and all P6 mobile checkpoints passed.
  - The sole full-run failure was P1-56 screenshot hover on two different tiles after closing About. Reused Note 17's identical pointer move and guard for the P1-56 capture and retries. The diff screenshot and reason are under Test-harness additions. A focused rerun of P1-53..59 passed P1-56 and P1-57, then failed P1-58 on Reset's positional focus selector. One focused test failed at 19.8s. The trace shows that exactly the focus path's final index differs. This needs the Note 26 decision before another full run.
  - No idle window was identified before the run. Browsers and test servers closed. Step 3 code and tests remain local and uncommitted. Steps 4–5 remain unstarted. This commit contains documentation only.

- **2026-11-30 — Note 23 implemented locally. Paused on the inherited mobile nav conflict in Note 24.** The only language switch is now in the footer, and the header template matches the prior markup and whitespace apart from the logo link and i18n markers. N3 applies only to the footer switch. The Japanese header geometry and nav offset are compared directly with app v2. No header alignment or pointer input remains.
  - `npm run build` passed in 187 ms with zero warnings. The first focused browser run reached **6 passes and 1 failure in 4.4 min** before stopping on the 390px Japanese Glyphs sequence (15 remaining). Both viewport layout tests, footer-switch availability and all three desktop Glyphs sequences passed. No longer-text desktop nav overflow was observed.
  - A diagnostic Playwright run measured the mobile sequence in all languages and compared Japanese app v2 with the draft. **3 diagnostic tests passed (2.7 min)**. Both Japanese pages use the same nav geometry and scroll offsets and reproduce the same 8.8125px clipping when the count grows again. English and Korean reproduced it with 8.1875px and 8.875px clipping. Screenshots and per-level measurements are in `test-results/stage2-note24/`.
  - The second focused browser run passed **13 tests in 4.0 min**. These cover the six footer geometry combinations, the original desktop P1-41 through P1-48 parity test, and all mobile P6 checkpoints including About. Japanese footer height stays 59.1875px at 1280px and 90.375px at 390px, with both 16px gaps. At 1280px, the Japanese All glyphs nav has a 509px client width and scroll offset 0, matching app v2. Nothing in the desktop nav is clipped.
  - No additional full `npm test` run was started because the focused run reproduced the unresolved guard conflict. The step 3 code remains local and uncommitted. Steps 4–5 remain unstarted. The checkpoint contains documentation only. One browser worker per run. Browsers and servers closed.

- **2026-11-30 — Notes 21–22 implemented locally; stopped on Note 23 (Japanese desktop nav after count changes).** Recorded both architect answers with the requested attribution. Added a shared named 1 CSS px nav-visibility limit, retained Japanese footer geometry equality, and applied the approved en/ko two-row conditions. Added only an en/ko mute-label rule to prevent vertical wrapping. Original Japanese styles, app behavior, strings, parity snapshots/pixels and timeouts remain unchanged.
  - Machine check: about 769 MiB free before the run; no clearly idle Settings window was open. The browser was on a homework page and other windows were chats. Asked about freeing memory; the owner explicitly said **continue with available memory**. One heavy job and one Playwright worker throughout; no user work was closed.
  - `npm test`: pinned data PASS; **34 unit tests PASS** / 7 files (6.56 s); build PASS (190 ms, zero build warnings); **2 build checks PASS** (412 ms). Browser reached **52 completed passes / 2 failures**, then was interrupted for the reproducible Japanese layout conflict; 22 of 76 tests did not complete. Elapsed browser time approximately **23 minutes**; no final completed-suite duration. This is **not a pass**.
  - All 40 i18n tests passed, including 22 state-preservation/round-trip cases, both viewport layout tests, responsive switch synchronization, and the ja/en/ko footer checks. All measured switch-to-Reset gaps were 16px; footer heights were 90.375px. Japanese kept its exact existing footer geometry; Korean used its approved second row.
  - Browser failures: `P1-35..40` hit the unchanged 180-second timeout (no parity mismatch reported before closure); `P1-48` failed the visibility guard with **7.578125px** right clipping in Japanese at 1280px. This is beyond Note 21's 1px limit, unlike the earlier inherited rounding.
  - Diagnostic `npx playwright test -c playwright/.cache/note23.config.js`: **1 PASS, 1.7 min** (test 1.6 min). Normal nav/filter clicks, without checkpoint normalisation, reproduce the same 7.578125px overflow; baseline has none. Screenshots inspected: `test-results/stage2-note23/ja-1280-glyph-v2.png` and `ja-1280-glyph-new.png`; measurements in `metrics.json`.
  - Supplemental `npx playwright test -c playwright/.cache/note23.config.js --grep 'translated phone'`: **1 PASS, 10.3 s** (test 5.1 s). Inspected `test-results/stage2-note23/en-390-cards.png` and `ko-390-cards.png`: mute stays on one line; approved footer layout fits. Both diagnostics had zero page/console errors and closed their browsers/servers. Temporary scripts removed; screenshots/metrics remain ignored locally.
  - **No step-3 implementation commit.** All code/tests remain local pending Note 23 and a passing full `npm test`; steps 4–5 remain unstarted. This is a documentation-only checkpoint. Steps 1–2 remain `3cc6808` and `7e81d50`.

- **2026-11-28 — step 3 resumed after Note 20; stopped on two strict layout conflicts (Notes 21–22).** Recorded the architect's answer with the requested attribution and added the 390px footer geometry/gap tests in ja/en/ko. Closed the idle Settings window before the full run; about 1.16 GiB of physical RAM was free. The owner offered to free more memory during the run.
  - `npm test`: pinned data PASS; **34 unit tests PASS** in 7 files (5.86 s); build PASS (204 ms, zero build warnings); **2 build checks PASS** (451 ms). Browser run: **47 completed passes / 2 failures**, then interrupted after the two reproducible layout failures; 27 of the 76 planned tests did not complete. Elapsed browser time was approximately 14 minutes; interruption produced no final Playwright duration. This is **not** a passing full run. Existing timeouts/tolerances are unchanged.
  - All 22 desktop/phone language-switch state/round-trip cases, resolution cases, reload/keyboard tests, desktop layout test and responsive-switch synchronization passed. Japanese and English Note-20 footer checks passed: 99px Reset displacement, unchanged 90.375px footer height, exact 16px gap. Korean footer failed because it gains a row; the 390px nav layout test failed on Japanese Reading's inherited fractional clipping.
  - Diagnostic: `npx playwright test -c playwright/.cache/note21.config.js`: **1 diagnostic PASS**, 37.3 s (test 32.5 s), zero page/console errors. This measured baseline/current geometry without changing production assertions. Same JA nav clipping on both pages: Reading 0.1875px, Glyphs 0.8125px. Korean footer: 59.1875px without the switch versus 90.375px with it; About and Reset move down 31.1875px. The switch-to-Reset gap remains 16px.
  - Screenshots and metrics are in `test-results/stage2-note21/`: `ja-390-read-v2.png`, `ja-390-read-new.png`, and `<ja|en|ko>-390-footer-<visible|without-switch>.png`, plus `metrics.json`. Inspected the Korean before/after and Japanese Reading images. Temporary diagnostic scripts removed; browsers and test servers closed. Images/metrics remain ignored local evidence.
  - The Korean phone screenshot also shows the translated mute label wrapping vertically; an en/ko-only layout review/fix remains to be done under §5.4 after the blocking decisions. No original style or string has been changed to address it.
  - **Step 3 remains uncommitted.** No implementation commit or step-3 completion claim; steps 4–5 have not started. Steps 1–2 remain `3cc6808` and `7e81d50` (full browser suites passed in 16.6 and 17.1 min). This checkpoint commits documentation only.

- **2026-11-28 — stopped at the owner's Japanese-phone movement condition: Open note 20.** Recorded Note 19 with the requested answer date and wording. Implemented option C locally: header switch above 760px, footer switch at/below 760px, both synchronized through the same handler. Added the requested tests and N3 extension. No original stylesheet or catalog value changed.
  - Footer insertion is immediately after About and before Reset, with no added text-node whitespace; the existing `.foot-links` flex gap of 16px separates items. The footer control reuses the header control style, with `font-size:12px;height:1.6em;padding:0 10px;align-self:center` to fit the existing footer line. New selectors all start with `#lang`.
  - `npm run test:unit`: **34 PASS**, 7 files (5.66 s). `npm run build`: **PASS**, 170 ms, zero warnings. No full `npm test` run was started after the visual stop condition was observed.
  - Visible Japanese phone comparison at 390×844: baseline and new header, main, footer, storage note and About rectangles are identical. Footer height is unchanged at 90.375px, with the existing two rows and no extra wrapping. Reset's x coordinate moves from 147.640625 to 246.640625: **+99px**, making room for the required inserted switch and existing gap. Reset's y, width and height stay identical. This is movement of an existing item, so the owner's explicit stop condition is triggered; no exception has been assumed.
  - Diagnostic command: `npx playwright test -c playwright/.cache/note19.config.js`; 1 diagnostic test completed (9.0 s; test 3.8 s), with zero page/console errors. Screenshots: `test-results/stage2-layout/ja-390-footer-v2.png` and `test-results/stage2-layout/ja-390-footer-new.png`; measurements: `test-results/stage2-layout/note19-metrics.json`. The images were inspected. Temporary diagnostic scripts were removed; screenshots/measurements remain ignored locally. Browsers and servers closed.
  - Step 3 remains local and uncommitted, including its newly added responsive-switch and nav-visibility tests, which still need to run after clarification. Steps 1–2 remain `3cc6808` and `7e81d50`; steps 4–5 remain unstarted. This commit is documentation only.

- **2026-11-27 — stopped on the added Note-18 guard: Open note 19.** Recorded the architect's Note-18 approval below and in "Test-harness additions". Implemented the exact alignment/save/restore flow and original-offset logging in the local draft, with the visibility guard before any N3 mutation. The guard exposes a real mobile-layout problem and has not been relaxed.
  - Focused command: `npx playwright test tests/browser/parity.spec.js --grep 'P6 mobile (cards|rules) initial' --max-failures=1`. Result: **1 FAIL, 1 not run**; the initial Cards scenario failed in 3.8 s. At 390×844 with the switch visible, nav bounds are `left=119.46875, right=218` (width `98.53125`), selected Cards bounds `left=119.46875, right=224.09375` (width `104.625`). The button exceeds the box by `6.09375` px even at `scrollLeft=0`. Vertical bounds match. The failure happens before hiding the switch or changing nav scroll.
  - This is independent of the prior timeout and cannot be solved by scroll alignment: the selected button is wider than its visible container. No new app layout change, weaker guard, tolerance or additional normalisation has been made. A permitted mobile layout adjustment is required from the architect under the owner's conflict rule.
  - Machine check: about 814 MB of RAM was free before the focused run. Closed the idle Windows Settings window gracefully as requested. Other open windows contained browser/chat work and were left intact. No full `npm test` was started after the guard failure. Browsers and test servers closed after the focused run.
  - Steps 1–2 remain committed (`3cc6808`, `7e81d50`). Step 3, including Notes 17–18's approved helper code, remains local and uncommitted. The latest completed full test attempt remains 57 browser passes / 4 failures in 25.7 min, as recorded below. Steps 4–5 remain unstarted. This commit is documentation only.

- **2026-11-27 — stopped for specification clarification: Open note 18.** Note 17 is answered below and implemented in the local draft. Its neutral-pointer guard passed at every capture and retry. The remaining mobile failure requires a horizontal-scroll normalisation on the new page, which is outside the approved identical-input rule and explicitly affects scroll state. No such normalisation has been added to the production helper.
  - **Full `npm test` result:** pinned data PASS; 34 unit tests PASS (4.18 s); build PASS (156 ms, zero warnings); 2 build checks PASS (336 ms); browser **57 PASS / 4 FAIL, 25.7 min**, workers 1. All 25 language tests passed. Failures: `P1-49..50` hit the unchanged 180-second timeout; `P6-rules`, `P6-ff`, `P6-read` differed only in header screenshot pixels. Their body, CSS, computed styles and all other snapshot fields matched. The pointer guard never failed.
  - The timeout occurred with about 745 MB free out of 8 GB. An inspection found only the current test's Playwright processes, no leftover browser processes. Asked the owner optionally to free idle-app memory; did not close user applications or alter limits. The full run completed despite a transient tool connection timeout.
  - **Mobile scroll diagnostic:** `npx playwright test -c playwright/.cache/scroll.config.js` passed 3/3 (39.7 s) after aligning only the new nav's `scrollLeft` with the baseline, for diagnosis only. After N3, baseline/new offsets were Rules `21/113`, FF `181/230`, Reading `280/311` px; widths were equal at 198 px, and both window scroll positions were `[0,0]`. With matching nav offsets, each complete DOM/style/state/pixel checkpoint passed without any tolerance or property exclusion. The ignored temporary diagnostic scripts were removed after use; browsers and test servers closed.
  - **Checkpoint safety:** step 1 remains `3cc6808`, step 2 `7e81d50`. All step-3 code, including the approved Note-17 helper setup, stays local and uncommitted because the full step checkpoint has not passed. Steps 4–5 remain unstarted. This clarification commit changes documentation only.

- **Resumed 2026-11-27:** Note 17 is answered below; applying its approved test-input setup and guard, then completing step 3.

- **Stage 2 stopped for specification clarification (Codex, 2026-11-26): Open note 17.** Note 16 is answered below exactly as relayed; its comparison is already implemented. The remaining failure is hover displacement caused by N3 hiding the switch, not a logo-tag discrepancy. The owner requires a stop for unclear/conflicting specifications; no unlisted pointer adjustment or colour exclusion has been added to the production parity helper.
  - Steps 1–2 remain complete and pushed (`3cc6808`, `7e81d50`); step 3 remains uncommitted locally, and steps 4–5 have not started. This commit contains documentation only. No half-finished implementation is committed.
  - Latest full `npm test` attempt: pinned data PASS; 34 unit tests PASS (3.81 s); build PASS (112 ms, zero warnings); 2 build checks PASS (317 ms). All 25 new i18n browser tests passed, including both layout widths, all state switches, scroll, reload and keyboard. Existing gate tests and cards/rules/FF/reading parity passed. The run was interrupted after three glyph/global computed-style failures (`P1-35`, `P1-49`, `P1-51`); it has no completed `test:browser` duration. Step 3 has not passed its required full checkpoint.
  - Earlier in this resumption: stopped the first browser run to escape the remaining `cards.play_sep` HTML separator; stopped a subsequent run on N6 rule detection failures. Corrected N6's detection in the draft helper: Chromium exposes an empty `cssRules` list on ordinary CSSStyleRule objects; only CSSMediaRule is treated as a grouping rule. The allowed selectors, baseline rules and all other assertions remain strict.
  - Restored `unicode-bidi:isolate` on `a.logo` in draft `i18n.css`, with a comment, to match the original DIV's user-agent default. This property remains compared; **N5 still ignores only cursor**. Desktop cards and phone cards parity then passed (2 tests, 18.1 s).
  - Temporary diagnostic (`npx playwright test -c playwright/.cache/hover.config.js`): 1 PASS (37.5 s; test 33.3 s). Before N3, both pages hover Glyphs and Reading is `rgb(123, 128, 138)`. After hiding the new switch, baseline still hovers Glyphs, but new page hovers Reading, whose colour becomes `rgb(22, 24, 29)`. Moving both pointers to `(0, 0)` restores equal hover state; the complete glyph checkpoint then passes DOM, all computed styles, CSS, forms, focus, scroll, storage, speech and screenshot pixels. The diagnostic files are ignored and not committed. Browsers and test servers closed.

- **Stage 2 resumed (Codex, 2026-11-26):** Claude confirmed the N5 comparison under Note 16 through the owner. The clarification stop is resolved; continuing the saved step-3 draft. The existing helper already implements the confirmed comparison.

- **Stage 2 paused for specification clarification (Codex, 2026-11-26): Open note 16.** On review, N5's literal tag-normalisation wording conflicts with leaving the baseline unchanged. Step 2's helper currently normalises only the changed logo root tag, as disclosed below; that interpretation needs the architect's confirmation. No further implementation is proceeding under the owner's conflict-stop rule.
  - **Pushed checkpoints:** step 1 `3cc6808`; step 2 `7e81d50`. Both passed full `npm test` before the following step began. Step 1 browser duration 16.6 min; step 2 browser duration 17.1 min.
  - **Step 3 draft remains uncommitted in the working tree:** approved select placement/placeholder, logo link, notice, separate i18n stylesheet, cached UI-label refresh, state/scroll-preserving language switches, and new i18n browser tests. No step-3 code is included in this documentation-only clarification commit. Steps 4–5 have not started; no overview images or final review screenshots exist yet.
  - Draft checks: 34 unit tests passed (4.14 s); builds passed without warnings. First focused i18n run: 11 passed / 3 failed / 11 not run (30.4 s); fixed hidden queue-label translation and an unnecessary hidden FF-control style mutation. Second focused run: 23 passed / 2 failed (3.2 min); identified a 23 px glyph scroll shift and English desktop nav overflow (583 px content / 442 px available). Draft fixes preserve scroll across the complete language update and widen only en/ko `.bar` to 1280 px. The focused regression run passed both tests (1.6 min): glyph scroll/round trip (34.1 s) and all desktop layouts (58.0 s). Browsers and test servers closed. Full step-3 `npm test` has not run; step 3 is not complete.
  - Draft CSS: the prescribed `a.logo`, `#lang`, `.content-note` and Korean font-fallback rules, plus `html:lang(en) .bar, html:lang(ko) .bar { max-width:1280px }` for the desktop overflow observed in the failed 1280 px layout test and its trace screenshot. Original `styles.css` is unchanged. No dependency or settings changes.

- **Stage 2 step 2 complete (Codex, 2026-11-26).** Step 1 is committed as `3cc6808`; steps 3–5 remain.
  - Added the 130-key en/ja/ko catalogs from the approved table, locale resolution and fallback, static markers with strict build validation, language application and deferred classic-data loading. Applied only the §8.2 parity normalisations and Note 12 assertion correction. Note 14's temporary `PENDING_OVERVIEW_KEYS` exemption lists exactly the ten overview keys awaiting step 4; the root placeholder now uses `overview.start`.
  - `npm test` PASS: pinned-data check; 7 unit files / 34 tests (4.78 s); build (170 ms, zero warnings); 2 build checks (651 ms); 36 browser tests (17.1 min), workers 1. A preceding focused run passed 3 browser checks (23.7 s). Browsers and servers closed.
  - N5 ignores only `cursor` on the logo and its descendants; only the changed logo root tag is recorded as DIV (its unchanged child tags retain their baseline values). No other computed property is ignored. All 114 Stage 1 Japanese app strings are unchanged, checked against the committed fixture and approved table. No dependency, original app CSS, imported data, settings or architect-owned specification changed.

- **Stage 2 resumed (Codex, 2026-11-26):** Claude answered Open notes 14–15 through the owner; answers are recorded below. The previous clarification stop is resolved. Step 1 is complete; steps 2–5 remain.
  - **Step 1:** split the bootstrap, shared state/model instance, five views, navigation, keyboard, speech, toast, chunk renderer, table tests, rule tags and footer. Reading/label/passage formatting is late-bound. Added the unused `rerenderAll()` entry point, preserving card/round state and scroll without creating progress writes.
  - **Protected files unchanged:** `tests/`, `app/index.html`, `index.html`, `public/`, `vite/`, and `src/app/styles.css`. No dependency or settings change.
  - **Final checkpoint:** `npm test` PASS: pinned-data check; 7 unit files / 20 tests (6.92 s); build (220 ms, only the existing classic-script warning); 2 build checks (629 ms); 36 browser tests (16.6 min), workers 1. Browsers and servers closed.
  - **Earlier checkpoint:** 35/36 browser tests passed in 36.4 min; the glyph-answer parity scenario hit the unchanged 180 s timeout during snapshot work, with no reported parity mismatch. Free RAM was about 710 MB of 8 GB. The owner offered to free memory; the final unchanged suite passed, including that scenario in 1.5 min. No test, timeout or tolerance was changed.
  - **Supplemental checks:** module imports succeed without DOM/storage globals using a temporary JSON loader; all 12,508 words' Japanese/Korean formatted readings equal Stage 1. A temporary Chinese-passage browser comparison passed both the passage and selected-word-sheet checkpoints against app v2 (1 test, 12.2 s). Its first launch had a temporary config working-directory error; corrected before the successful run. Supplemental files are git-ignored.
  - **Inherited Stage 1 naming collision corrected:** its Chinese passage callback named the token `t`, shadowing the translation helper `t('read.annotation', …)`. Renamed the token to `token` while replacing reading accesses with `jr`/`kr`. This restores app-v2 behavior (baseline line 758), as the supplemental parity check proves; it is not a retained app-v2 bug.


- **Codex stopped before implementation (2026-11-26): specification clarification required.** The owner's instruction says to stop, record the question and push if the spec conflicts; Open notes 14–15 below record two conflicts. This status supersedes the implementation assignment below until clarified. No implementation step has started.
  - Setup in `kanjibridge-app`: `git fetch origin`, `git switch stage2-languages`, `git pull --ff-only` succeeded; HEAD was `6aa2a2d`, the working tree was clean, and `git config user.email` was `311183901+hanjejeme2023-oss@users.noreply.github.com`.
  - The configured workspace was the sibling read-only source repository, so all project operations used the explicit `kanjibridge-app` working directory. No source-repository file was changed.
  - Read the seven requested documents in order in the intended repository. `tests/unit/model.test.js` does not read the `jr`/`k` fields, so the conditional stop in §3.2 does not apply.
  - Steps 1–5: not started; no step commits. `npm test` and `test:browser`: not run (documentation-only stop before any implementation); browser duration: not applicable. No screenshots generated, no new dependencies, no settings changes.

## NEXT ASSIGNMENT

**Codex — Stage 2** on the branch `stage2-languages`, following `docs/STAGE2_SPEC.md`. **Step 1 first: the module split of Open note 10, with no visible change.**

The start condition is met. P8–P13 are D22–D27 (all option (a), so no "If P… = (b)" branch applies). The strings in `docs/STAGE2_STRINGS.md` are the values to copy, with the ★ rows decided by the owner.

1. `git fetch origin`, `git switch stage2-languages`, `git pull --ff-only`.
2. Step 1 (`docs/STAGE2_SPEC.md` §3): the module split, no visible change, no change under `tests/`, `app/index.html`, `index.html`, `public/` or `vite/`. `npm test` passes.
3. Steps 2–5 in order (§2). Push after each step (`git push origin stage2-languages`).
4. Report in this file (§13): status, commits per step, commands and results, the `test:browser` duration, image sizes, the N5 list, every `i18n.css` layout rule with its reason, open notes. Add a CHANGELOG entry. Follow the archive rule.
5. Stop with `Next: Claude — Stage 2 gate (part 2A)`.

Codex cannot open pull requests. The owner opens the pull request `stage2-languages` → `main` when Codex hands over, so that CI runs. Every push already gives a Cloudflare preview at `https://stage2-languages.kanjibridge-app.pages.dev`. Never merge, force-push or delete a branch.

Next: Codex — finish Stage 2 steps 3–5

## 2026-11-30 — Claude — from 8eb24c0, Stage 2 gate 2A attempt 1

From "Current status (2026-11-30)":

Stage 2 implementation and local review are complete on branch `stage2-languages`. The code is ready for Claude's gate. The owner opens the PR at the gate.

From "NEXT ASSIGNMENT":

Claude runs the Stage 2 gate on `stage2-languages`. The owner opens the PR from `stage2-languages` to `main` and controls the merge. Use the approved preview and owner wording review for part 2B.

Next: Claude — Stage 2 gate

## 2026-11-30 — Codex — from 07db6c1 and uncommitted gate-fix investigation

**Codex gate-fix work is blocked on overview reproducibility (2026-11-30).** G2-F1 and Note 29(a) are local, uncommitted edits. The architect-approved capture setup still gives a 706-pixel difference in Japanese Glyphs across two otherwise matching runs; Note 29(b) records the evidence. No full test, commit or push yet. The gate status below is unchanged.

29. **Test nits (gate 2A, Claude, 2026-11-30; for the next Codex test change, no separate session):**

## 2026-11-30 — Codex — from 07db6c1 and uncommitted gate-fix verification

**Codex gate-fix verification is in progress (2026-11-30).** G2-F1 and Open note 29 are implemented. Claude accepted the Japanese Glyphs Windows antialiasing exception; all 15 selected images have been opened and show no stale inactive-nav highlight. The full local suite is running. The gate result below remains attempt 1 until Claude re-runs it.

29. **Test nits (gate 2A, Claude, 2026-11-30; implemented, verification in progress):**

**G2-F1 — the Japanese desktop nav assertion depends on this PC's fonts (CI red).**

## NEXT ASSIGNMENT

**Codex — Stage 2 gate fix G2-F1** on `stage2-languages` (section "Stage 2 gate 2A fix list" above). Tests only. Then stop with `Next: Claude — Stage 2 gate 2A (attempt 2) and 2B`.

After that, **Claude** re-runs part 2A: the G2-F1 diff, a full local `npm test`, green CI on the fix commit, and the two item 9 layout tests with a temporary `vi.json` (on AC power). If it passes, Claude continues with part 2B. The owner's preview and wording approval (2026-11-30 15:33, through the claude.ai chat) and the owner decisions D28–D31 came with this gate's prompt. They are **not recorded yet** because 2A failed; the owner gives them to the next gate session again, and that session records them.

Next: Codex — Stage 2 gate fix G2-F1

End of archived superseded assignment.

## 2026-11-30 — Codex — from 991f77c, CI-pending status



**G2-F1 — DONE locally; CI confirmation pending push.** The Japanese desktop nav assertion depended on this PC's fonts (attempt 1 CI red).

## 2026-11-30 — Claude — from e896550, Stage 2 gate 2A attempt 2 and 2B

The lines below were removed from or replaced in `docs/HANDOFF.md` in this commit, in their original order. They include the earlier text of lines that were edited in place: the stage renumbering of D28 (Open notes 1–5, 9, 13 and 25), the repair of Open note 9 (status text that had been pasted into the middle of its quoted error message in `e896550`), the §11 checklist rows, the old status paragraphs and the old NEXT ASSIGNMENT.

**Codex gate fixes G2-F1 and Open note 29: DONE locally (2026-11-30), this gate-fix commit.** Full npm test passed: data check; 34 unit tests (4.08 s); build (164 ms, no warning); 4 build checks (400 ms); 94 browser tests (26.3 min), 26 min 28.43 s total. No failures, skips or timeouts. All 15 overview images from one run were opened and have no stale inactive-nav highlight. Fourteen reproduce exactly; ja/glyph has the architect-approved Windows antialiasing exception below. CI on the pushed fix commit is checked next; Stage 2 gate attempt 2 remains Claude’s assignment.

**Stage 2 gate 2A: FAIL, attempt 1** (Claude, 2026-11-30, commit `8eb24c0`, PR #2). CI `build-and-test` on PR #2 is red. 21 browser tests fail on one Japanese 1280 px nav assertion. That assertion depends on this PC's fonts, and app v2 overflows the same way in CI. Locally every test passes, and no app defect was found. Items 1, 3–8 and 10–12 pass. Item 9 passes except two layout tests that timed out because the PC was on battery power (they also time out without `vi.json`); they are repeated at attempt 2. Codex fixes **G2-F1** (below; tests only). Then Claude re-runs 2A and does 2B. Details are in `docs/GATES.md`.
- **Decisions:** D1–D27 (owner).
From `docs/STAGE1_INVENTORY.md` §6. Each line names the stage it belongs to.
1. Stage 3: map **every** localStorage key to a sync kind. The kinds in PROMPT §6 do not cover `kb_custom`, `kb_target`, `kb_auto` or `kb_ex_open`. `kb_rules` and `kb_ruletest` are two different things. `kb_glyph` is never read.
2. Stage 3: the values carry no per-item time, so the merge needs a local change record. `kb_newtoday` is rewritten on every load, and that must not count as a change.
3. Stage 3: the footer line and About's privacy sentence say that progress stays in this browser. The owner decides new wording for signed-in users.
4. Stage 4: the privacy policy and the CSP must cover Google Fonts and the browser's cloud speech voices. Self-hosting the same fonts is a candidate decision with no visible change.
5. Stage 4: the markup has `style="…"` attributes; the CSP `style-src` needs a decision.
9. Stage 1 retained v2 bugs (found at gate 1A, Claude): app v2 also throws when `kb_srs` is `null` ("Cannot convert **Codex gate fix G2-F1 and Open note 29: DONE (2026-11-30), fix commit `991f77c`.** Full local npm test passed: 34 unit tests (4.08 s), build (164 ms; no build warning), 4 build checks (400 ms), and 94 browser tests (26.3 min); total 26 min 28.43 s, exit 0, no failures, skips or timeouts. All 15 images from one run were inspected with no stale inactive-nav highlight; 14 reproduce byte for byte and ja/glyph has Claude’s accepted Windows antialiasing exemption. CI build-and-test and Cloudflare Pages are green on `991f77c`; details below. Stage 2 gate attempt 2 and 2B remain Claude’s assignment. or null to object") or `kb_rules` is `null` ("Cannot read properties of null (reading 'k')"). The new app fails in the same way. For `kb_custom`, a string, number, object or `null` throws; invalid JSON text and arrays do not. Hardening storage parsing is a visible behaviour change, so it needs an owner decision. Natural place: Stage 3, when the sync engine reads and writes these keys anyway.
13. Stage 3 (sync): the new setting `kb_lang` (`docs/STAGE2_SPEC.md` §4.3) is the local copy of `profiles.ui_lang`. It is stored only on an explicit choice, and reset does not clear it. The `ui_lang` check constraint (`in ('en','ja','ko')`, PROMPT §6) must accept every locale file, so that a future `vi.json` needs no schema change, or the constraint is extended by a migration in the same change.
25. **App v2 bug (inherited):** on narrow screens, when a nav count changes (for example Glyphs filter → All), the selected tab is not scrolled back into view and can be clipped (8.8125 px at 390 px in ja). Fix in the learning-system stage, where ja parity with app v2 is no longer required: after any count update, keep the selected tab fully visible in the nav. The same 390px sequence clips 8.1875px in en and 8.875px in ko. Screenshots and measurements: `playwright/.cache/stage2-note24/{ja-v2,ja-stage2,en,ko}-390-glyph.png` and the corresponding `*-390-metrics.json` files.
| 2. Fresh install, test and CI | **Local pass.** `npm ci && npm test` passed in step 5 with zero build warnings. PR and CI remain pending the owner. |
| 9. Additional locale file | **Pending Claude.** Exercise the temporary vi catalog and screenshot generation under §4.9. |
| 13. Preview | **Pending Claude and owner.** Run the §11 preview checks with the network on. |
| 14. Wording approval | **Pending owner.** The ★ decisions are recorded. Review the remaining en/ko wording using the screenshots and preview, then record approval. |
**G2-F1 — DONE (`991f77c`), local full suite and CI green.** The Japanese desktop nav assertion depended on this PC's fonts (attempt 1 CI red).
Claude re-runs Stage 2 gate 2A attempt 2: review G2-F1 and the Test-harness additions, full local npm test, green CI on the fix, and the two item 9 layout tests with a temporary vi.json on mains. Then continue with 2B. The owner's preview/wording approval and D28–D31 are still for that gate session to record, as described in the archived assignment. No merge or main-branch work was performed.
Next: Claude — Stage 2 gate 2A attempt 2 and 2B.

## 2026-12-01 — Claude — from 73211ca

## NEXT ASSIGNMENT

1. **Owner:** wait until `build-and-test` is green on the last commit of PR #2 (this docs-only gate commit; public API `/repos/hanjejeme2023-oss/kanjibridge-app/commits/<sha>/check-runs`, or the PR page). Then merge PR #2 (`stage2-languages` → `main`) and open `https://kanjibridge-app.pages.dev/` and `/app/` to see that production works. Report the merge commit under "Owner answers".
2. **Claude:** Stage 2 gate item 15 (production): the item 13 checks on `https://kanjibridge-app.pages.dev` against a local build of the merge commit, plus `build-and-test` and "Cloudflare Pages" green on it. Then Stage 2 is complete; archive the answered Stage 2 notes (14–24, 26, 29) and the Stage 2 harness sections under the archive rule.
3. **Claude:** the Stage 3 (learning system, FSRS) specification on a new branch, after the owner hands over `claude/srs-design-notes.md` (D28). Follow D32: measure and run small trials first; state Codex's decision limits in the assignment. Include Open note 25 (D30) and the per-target-language record shape that Stage 4 sync will use.

Next: Owner — merge PR #2 after `build-and-test` is green on its last commit, then Claude — Stage 2 item 15 (production) and the Stage 3 specification.

## 2026-12-01 — Claude — from 4df2154

**Stage 3 (learning system): specification drafted, waiting for the owner** (Claude, 2026-12-01, branch `stage3-learning` from `5cb96b9`). `docs/STAGE3_DESIGN_NOTES.md` (the owner's decisions SRS-1 … SRS-23 in English), `docs/STAGE3_SPEC.md` (draft; ten questions in §19, proposals P14–P19 in §18) and `docs/STAGE3_STRINGS.md` (draft; 40 new keys, 4 changed, 3 removed). Mock screenshots of every proposed visible change: `<home>\kb-stage3-shots\` (outside the repo). No D-number is added until the owner answers. Codex does not start yet. See "Stage 3 progress" below.

  - Open: Stage 3 proposals **P14–P19** (proposed, 2026-12-01; `docs/DECISIONS.md` §B, `docs/STAGE3_SPEC.md` §18).

## NEXT ASSIGNMENT

1. **Owner:** read `docs/STAGE3_SPEC.md` §19 (questions Q1–Q10, with Claude's recommendation for each) next to the screenshots in `<home>\kb-stage3-shots\` (legend `README.txt`), and the ★ rows of `docs/STAGE3_STRINGS.md`. Answer with the number and letter (for example "Q1 a, Q2 b …") or in your own words. The proposals P14–P19 (§18) are confirmed together unless you say otherwise.
2. **Claude:** record the answers as D-numbers, finalise `docs/STAGE3_SPEC.md` and `docs/STAGE3_STRINGS.md`, and write the first Codex prompt (step 1 of §15). Still open from Stage 2 (no hurry): archive the answered Stage 2 notes (14–24, 26, 29) and the Stage 2 harness sections under the archive rule.
3. **Codex:** Stage 3, step by step as in `docs/STAGE3_SPEC.md` §15, under §16 (CODEX DECISION RULES). Not before step 2.

Next: Owner answers the questions → Claude finalises the spec → Codex builds.

## 2026-12-01 — Claude Code (builder) — from 0d24d54

## NEXT ASSIGNMENT

1. **Owner:** look at the screenshots `skipped-list-*` and `listening-toggle-*` in `<home>\kb-stage3-shots\` next to the ★ rows of `docs/STAGE3_STRINGS.md` §3.7–§3.8 (8 keys). Answer "OK", or write the changes.
2. **Claude:** record the answer in `docs/STAGE3_STRINGS.md` (remove the ★), then write the first Codex prompt (step 1 of `docs/STAGE3_SPEC.md` §15). Still open from Stage 2 (no hurry): archive the answered Stage 2 notes (14–24, 26, 29) and the Stage 2 harness sections under the archive rule.
3. **Codex:** Stage 3, step by step as in `docs/STAGE3_SPEC.md` §15, under §16 (CODEX DECISION RULES).

Next: owner looks at skipped-list and listening-toggle screenshots → Codex builds Stage 3 from docs/STAGE3_SPEC.md §15

## 2026-12-02 — Claude Code (builder) — from 5a30e15

From the top of the file:

BLOCKED-NEEDS-OWNER: QB3 - add parity normalisation N12 (ignore the Cards nav count text in Together)? Steps 1-8 done; step 9 waits for this answer.

From "Stage 3 build log":

- **Step 9, in progress (2026-12-02):** `tests/browser/stage3-shots.spec.js` (§13.4) writes 72 PNGs (12 states × en/ja/ko × 390/1280: card front, card back with the Hard note, Together settings line, Already-known and Skipped today, listening front and back, completion, completion with the warning, practice, False friends Learn start, card back and batch done) to `test-results/stage3-shots/` and attaches them to the report; run `npx playwright test tests/browser/stage3-shots.spec.js` (6 tests, 2.4 min). Checked by eye: ja 1280 (known/skipped, completion warning, batch done), en 390 (listening front), ko 390 (Together settings line); they match the approved mocks. **CI:** the workflow runs on `pull_request` and on pushes to `main` only, so a branch push has no `build-and-test` run (checked with the public API for `29b3d3e`, `a3f0520`, `e464e4e`); only "Cloudflare Pages" ran and is green on all three. The owner's PR (agents cannot open one) is what starts `build-and-test`. **Not finished:** QB3 (below) keeps two parity tests red, so the full `npm test` is not green and `STAGE3-BUILD-COMPLETE` is not written. When the owner answers QB3: add N12 (or the answer given), run the full `npm test`, write the step 9 "done" entry, add "Next: a fresh Claude Code session runs the Stage 3 gate" and the `STAGE3-BUILD-COMPLETE` line.

### Questions for the owner

Non-urgent (nothing waits for them; asked at the gate):

- **QB1 (behaviour): does "Already know" on a new card use one of today's new-card places?** The spec (§5.1 item 5) counts every new card shown today as "introduced", and §5.5 makes an exception only for Skip today. So, as built, a learner who marks 3 of today's 10 new cards "Already know" gets 7 new cards to learn today, not 10. **Recommendation:** treat "Already know" like Skip today (no place used), so the daily number stays the number of words actually learned (Anki does the same for suspended new cards). It is a one-line change in `src/app/srs/queue.js`. Built as the spec says until the owner answers.

- **QB2 (behaviour): Learn shows "come back in a few minutes" instead of showing waiting cards early.** §7.1 says that when no card is due now "the next one is shown early (as §5.2)", but it also defines the batch-done screen with "N words come back in a few minutes" (strings `ff.again_soon`, screenshot `ff-batch-done-*`). Both cannot be true: with early showing the batch would never end with waiting words. **Built:** the batch-done screen with the waiting count (the approved string and screenshot); the waiting words are the first of the next batch ("unfinished items come first in the next session"). **Recommendation:** keep it. If early showing is wanted, say after how many minutes.

**Blocking question (a parity check, §16): QB3 — the Cards nav count in Together.** §5.7 fixes the Together count as the zh count plus the vi count (the mock shows 10,820), but §13.3 requires every non-Cards checkpoint to equal app v2 under N1–N11 only, and app v2's count for Together is the words with both readings (3,837). P3 and P1-reset-filled use `kb_target: 'both'`, so their "Japanese header geometry" check fails by the width of the number (5 digits against 4). **Built:** §5.7 as written. **Recommendation:** add one normalisation, "N12: the text of `#count-cards` is ignored (it is equalised on both pages like N8) when `kb_target` is `both`", the same way as N8. Until the owner answers, the two tests stay red and are not weakened. **`STAGE3-BUILD-COMPLETE` is not written while they are red.**

From the end of the file:

Next: Claude Code — Stage 3 step 9 (review screenshots, full `npm test`, CI); QB3 needs the owner

## 2026-12-02 — Claude (Stage 3 gate) — from fb05b55

From "Current status":

**Stage 3 build in progress (builder: Claude Code, unattended runner).** The owner decided on 2026-12-01 that Claude Code builds Stage 3 instead of Codex, this time only (Codex usage is used up). The owner approved the ★ strings of D37 and D43 and their screenshots on 2026-12-01 22:21. Progress is in "Stage 3 build log" near the end of this file.

From the end of the file:

## NEXT ASSIGNMENT

1. **Owner:** open a draft PR from `stage3-learning` so CI `build-and-test` runs.
2. **Claude (fresh session):** the Stage 3 gate (`STAGE3-BUILD-COMPLETE` is written).

Next: a fresh Claude Code session runs the Stage 3 gate

## 2026-12-02 — Claude (Stage 3 gate, round 2) — from 339d7c9

From "Current status":

**Stage 3 gate fixes: done, waiting for gate attempt 2** (builder: Claude Code, 2026-12-02, branch `stage3-learning`). G3-F1 to G3-F10 are fixed and D49–D53 are built; see "Stage 3 gate fixes after attempt 1" near the end of this file. **Do not merge PR #3 before gate attempt 2 passes.**

From near the end of the file:

## Owner test checklist for the Stage 3 preview (オーナー用チェックリスト)

プレビュー: <https://stage3-learning.kanjibridge-app.pages.dev/app/?lang=ja>

スマホとPCの両方で試してください。プレビューの記録は、本番サイトの記録とは別です。本番の記録は変わりません。
**7番・8番・9番は 2026-12-02 に直しました。** もう一度見てください。

1. **カードを開く。** 「残り 10 枚・約4分」と出る。ベトナム語と中国語のボタンに、それぞれ 10 と出る。
2. **わざとまちがった読みを入れて、答えを見る。** 自分の答えと正しい答えのちがいが見える。下に4つのボタンがあり、「1分後」「8日後」などの時間が出る。
3. **数枚答えて、ページを再読み込みする。** 残りの枚数は変わらない。同じカードから続く。
4. **「もう知ってる」と「今日はパス」を押す。** 上に「もう知ってる（1）・今日パス（1）」と出る。それを押すとリストが開き、「戻す」「取り消す」でカードが戻る。
5. **「まとめて」を押す。** 中国語とベトナム語のカードが、かわるがわる出る。カードの上に言語の名前が出る。
6. **「1日の新しいカード」を 10 から 5 に変える。** 「1日約◯分」の数字が小さくなる。残りの枚数も減る。見たら 10 に戻す。
7. **聞き取りカード。** 新しいカードで「簡単」を押し、次の日（朝4時のあと）に開く。音だけのカードが出て、自動で音が鳴る。「聞き取りカード」を「なし」にすると、出なくなる。「もう一回」を押したあと、同じカードがまた出たら、音ももう一度鳴る。
8. **今日のカードを全部終える。** 「今日の分は完了」と出る。「新しいカードをあと5枚」で、いつも5枚ふえる（「1日の新しいカード」を少なくしたあとでも同じ）。次の日は、自分の設定の枚数にもどる。「明日からの復習が多めになる。」は、「あと5枚」を使って、その日の新しいカードが20枚より多くなったときだけ出る。「練習モード」では、聞き取りカードも出る。答えても記録は変わらない。
9. **「偽の友達」→「学ぶ」→「10語を学ぶ」。** 4つのボタンで10語を学べる。終わると「このまとまりは完了」と出る。上の数字が 1/10、2/10、3/10 と進む。全部「OK」にして、すぐもう一度押すと、次の新しい10語が出る。10分あとに押すと、前の語が先に出る。
10. **スマホで、上のタブを全部押す。** 選んだタブの文字が、はしで切れない。画面が横に動かない。
11. **下で言語を English と 한국어 に変える。** 文字がはみ出さない。変な言葉がない。
12. **最後に「記録をリセット」を2回押す。** 残りが 10 枚に戻る。「もう知ってる」のリストも消える。

From the end of the file:

## NEXT ASSIGNMENT

1. **Claude (fresh session, not the builder):** gate attempt 2 on the last commit of `stage3-learning`. Check G3-F1 to G3-F10 and D49–D53 again, and run the full `npm test` **twice with the PC plugged in**.
2. **Owner:** now that G3-F1 is fixed, export the real study records (`kb_srs` and the other `kb_*` keys) from the browser on the production site, for a real-data check of the migration (§14 item 7). Give the file to the gate session. Never commit it: it is personal data and the repository is public.
3. **Owner:** go through the checklist above on the preview, and look at the review screenshots (`test-results/stage3-shots/`, 72 pictures of the last full run on this PC).
4. **Owner, later:** decide about the user-folder path in older commits (G3-F10).

Next: a fresh Claude Code session re-runs the Stage 3 gate (PC plugged in; full npm test twice)

## 2026-12-16 — Claude — from 95c640f

## NEXT ASSIGNMENT

1. **Owner:** go through the checklist above on the preview, and look at the review screenshots (`test-results/stage3-shots/`, 72 pictures of the last full run on this PC).
2. **Owner:** before the merge, check the language button on the production site on the phone (checklist item 10). Merge PR #3 when `build-and-test` is green on its last commit.
3. **Owner:** after the merge, open production on the phone and confirm the real upgrade (checklist item 12). The records on that phone cannot be exported; the gate used stores it made on production instead.
4. **Claude, after the merge:** §14 item 13 (production equals a local build of the merge commit; CI and "Cloudflare Pages" green).
5. **Owner, later:** decide about the user-folder path in older commits (G3-F10).

Next: Owner tests the preview with the checklist, merges PR #3, then opens production on the phone to confirm the real upgrade

## 2026-12-18 — Claude Code (gate follow-up, N4) — from 937034a

From "Stage 3.1 build log", "Step 5 and D67" (resolved by D69; the same text is kept in Open note 36):

- **Open question (for the end):** typed **without spaces and without tone marks** (`beiou` for `běiōu`, `xian` for `xī'ān`): the verdict says Correct (the judge compares whole strings) but the "You: …" difference marks the word as different, because one typed chunk is compared with two answer syllables. This was already so for words with an apostrophe and is not changed by D67. A possible fix: when the typed text and the answer are equal as whole strings, mark every syllable correct. It would change the Cards display for those inputs, so it needs the owner's yes.

## 2026-12-21 — Codex — from 84ac685

STAGE3-BUILD-COMPLETE

## NEXT ASSIGNMENT

1. **Owner:** answer `docs/STAGE3_1_SPEC.md` §15 (8 questions, screenshots in `<home>\kb-stage3-1-shots\`) and approve or change the ★ strings of `docs/STAGE3_1_STRINGS.md`.
2. **Claude (architect):** record the answers, mark the spec FINAL.
3. **Builder:** `docs/STAGE3_1_SPEC.md` §12 on `stage3-1`.

Next: a fresh Claude Code session runs the Stage 3.1 gate; owner opens a PR from stage3-1 so CI runs

## 2026-12-21 — Codex — Stage 3.2 status and next step from 6446ada

Stage 3.1 merged in PR #4 (`84ac685`). Stage 3.2 on `stage3-2` is ready for owner preview. Read `AGENTS.md`, brief v2 and D70–D78 first. Earlier stage instructions below are historical. Stage 4 is specified only.

- D71 applies to the overview and learner UI. The developer panel and attribution text are unchanged.
- Existing overview bookmarks at `/ja/` and `/ko/` serve the same Japanese HTML as `/`. The app leaves stored preferences and query strings untouched.
- Japanese keys may grow. English and Korean still match the approved tables exactly. Language-switch and non-Japanese browser cases remain skipped with D71 reasons.
- Local checks use one Playwright worker on 4401/4402. CI runs the full suite.

Next: owner checks the stage3-2 preview and merges; then Codex starts Stage 4 per docs/STAGE4_SPEC.md (branch stage4 from main).


## 2026-12-21 — Codex — taken from a689074 (Stage 4 stacked assignment)

Next: Claude Code runs the Stage 3.3 gate; then owner checks the preview and merges; then Codex starts Stage 4 per docs/STAGE4_SPEC.md v2


## 2026-12-21 — Codex — taken from e8612e6 (upstream gate updates)

Next: Claude Code — Stage 4 gate on stage4; owner prepares dev migration and RLS evidence; keep the PR draft and stacked on stage3-3 until #6 merges.
## 2026-12-21 — Codex — final next-step line from 00b9d83

Next: Claude Code runs the Stage 3.3 gate; then owner checks the preview and merges; then Codex starts Stage 4 per docs/STAGE4_SPEC.md v2

### Opening status paragraph from 00b9d83 (verbatim)

Stage 3.2 merged in PR #5 (`f1a1304`). Stage 3.3 is on `stage3-3` in [PR #6](https://github.com/hanjejeme2023-oss/kanjibridge-app/pull/6). Read D79–D86 and `STAGE3_3_SPEC.md` before the gate. D71 still freezes English and Korean. Stage 4 waits for the owner merge.


## 2026-12-22 — Codex — Next lines before merging main into stage4 (0a4423e / 6ecd957)

Next: Owner — request Stage 4 rebase when the Stage 3.3 gate fixes are ready; Codex rebases only after that instruction, then Claude Code runs the Stage 4 gate with the owner's dev RLS evidence.
Next: fresh-session re-gate #2 — independently verify Stage 3.3 R1; then rebase Stage 4 on the fixed stage3-3
