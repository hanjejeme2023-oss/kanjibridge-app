# GATES

Every stage ends with a gate (PROMPT §1). Claude checks the stage's **Done when** criteria against the **evidence**: re-run tests, files, hashes, screenshots and CI runs. Claude does not rely on the author's report.

- **PASS**: the next assignment is written in HANDOFF.
- **FAIL**: the exact failures and fixes go to the author, who fixes only those items and hands the work back.
- **A second FAIL of the same gate**: Claude stops and asks the owner.

Every entry records: the date, the reviewer, the commit checked, every criterion with its evidence, and the result. Problems that do not block the gate go to "Open notes" in HANDOFF.

Machine safety during gates: one agent at a time; never a build and a headless browser at the same time; browser runs close what they start.

## Stage 0 (Claude, 2026-11-24)

No gate: Stage 0 sets up the repository and writes the Stage 1 assignment. It contains no app code.

## Stage 1 gate (planned; criteria in `docs/STAGE1_SPEC.md` §11)

- **Part 1A (code)**: Claude runs, on this PC, `npm ci`, `npm run check:data`, `npm run test:unit`, `npm run build` and then `npm run test:browser`, one at a time. Claude checks the GitHub Actions run for the same commit, the data hashes, the i18n coverage, and a sample of the parity checkpoints with their screenshots.
- **Part 1B (preview)**: after the owner connects Cloudflare Pages (HANDOFF, owner steps), Claude checks the preview URL of the Stage 1 branch.

| Part | Date | Commit | Result |
|---|---|---|---|
| 1A | 2026-11-25 | `4d57c88` | **FAIL** (first attempt): 5 test-coverage fixes for Codex (F1–F5 in HANDOFF). No app defect found. |
| 1A | 2026-11-25 | `f58879b` | **PASS (CI green on f58879b and a39dcfd, owner's report)** (attempt 2): F1–F5 verified; all local runs green. |
| 1B | 2026-11-25 | `b54d8f0` | **11–12 PASS, 13 after the merge.** Preview `https://stage1-foundation.kanjibridge-app.pages.dev` serves both pages, the redirect and the pinned data; 0 console and page errors; all five views are pixel-identical to the published kanji-bridge app. |
| 1B | 2026-11-26 | `fa4bc35` (`main`) | **Item 13 PASS → 1B PASS.** Production `https://kanjibridge-app.pages.dev` serves the same bytes as a local build of the merge commit; CI and the Cloudflare deployment on `fa4bc35` are green; 0 console and page errors in all five views. |

**Stage 1 gate: PASS** (2026-11-26, Claude). Part 1A passed on `f58879b` (CI green); part 1B passed on the preview (`b54d8f0`, items 11–12) and on production (`fa4bc35`, item 13). Stage 1 is complete.

Note on 1A (2026-11-25, Claude, at the start of gate 1B): the owner reported that `build-and-test` on PR #1 passed on `f58879b` and on `a39dcfd` (a docs-only commit). The "pending CI" condition of attempt 2 is met, so gate 1A is **PASS**. Claude did not open the runs (no GitHub CLI login on this PC).

## Stage 1 gate, part 1A, attempt 1 (Claude, 2026-11-25): FAIL

- **Reviewer:** Claude (Claude Code), fresh session, on the owner's PC.
- **Commit checked:** `stage1-foundation` at `4d57c88` (local = `origin/stage1-foundation` after `git fetch`). Pull request #1.
- **CI:** GitHub Actions on PR #1 passed (1/1 checks, 2026-11-25). **This is the owner's report.** Claude did not open the run: this session's network was limited to npm/Playwright installs and git fetch/push.
- **Order of runs (one heavy job at a time):** `npm ci` → `check:data` → `test:unit` (without `dist/`) → `build` → `build.test.js` → `import:data` + `git status` → `test:browser` → two read-only probes in Chromium. Every server and browser was closed afterward (checked: no `chrome-headless-shell` processes, nothing listening on ports 4173, 4174 or 5173).
- **Environment:** Node v24.19.0, npm 11.17.0, Playwright 1.65.1 (Chromium build 1255), Windows 11.

### Done-when criteria (`docs/STAGE1_SPEC.md` §11, part 1A)

| # | Criterion | Evidence (Claude's own runs unless marked) | Result |
|---|---|---|---|
| 1 | `npm ci && npm run build` on this PC and in CI, no warnings except the `data.js` notice | `npm ci`: 38 packages, 0 vulnerabilities. `npm run build`: 17 modules, ~0.1 s. The only notice was `<script src="data.js"> … can't be bundled without type="module"`. CI: green per the owner. | PASS |
| 2 | `dist/` contents | Fresh build (Codex's earlier `dist/` was moved aside first). It has `index.html`, `app/index.html`, `app/data.js` with SHA-256 `3eb99e24…4af9`, `NOTICE.md`, `LICENSE-DATA`, `DATA-LICENSE.md`, `DATA-MANIFEST.json`, and 11 files in `app/licenses/`. | PASS on this PC. In CI it is not checked (`build.test.js` is skipped there; see F1). |
| 3 | Import is reproducible; `check:data`; hashes = §5; a wrong hash is refused | `npm run import:data` imported 17 files from `59156e1`. Afterward `git status --porcelain` was empty, and `check:data` passed. All 15 manifest hashes equal the §5 table. `tests/baseline/stage5_gate_harness.js` (`361e267c…`) and `tests/baseline/LICENSE` (`cf01390e…`) equal the `59156e1` blobs. The wrong-hash refusal is covered by `import_data.test.js` (passes). `../kanji-bridge` was read through git objects only: 0 working-tree changes, HEAD `59156e1` before and after. | PASS |
| 4 | `ja.json` has 115 keys; `i18n.test.js` | 115 unique keys. `i18n.test.js` passes. The only CJK in `src/**/*.js` and the two HTML pages is in the allowed parsing regexes (`src/app/lib/judge.js:41`, `src/app/main.js:47`, `src/app/main.js:272`). | PASS |
| 5 | Render parity P1–P8 on fields 1–9 (and 10 at **S**), plus CSS rules, on this PC and in CI | `npm run test:browser`: **28 passed in 11.3 min** (1 worker). The HTML report has **no** screenshot-diff attachments, so every checkpoint screenshot was pixel-exact on this PC in this run, and the Windows tolerance (HANDOFF note 8) was never used. CI: green per the owner. All listed checkpoint IDs exist. Coverage gaps: P4 seeds no `null` value (F3), and reset is only tested from near-empty storage (F4). | PASS on the runs. Coverage gaps F3 and F4. |
| 6 | 0 console and page errors; only allowed hosts; no rendered `undefined`/`NaN`/`null`/`[object` | The suite's checks pass. **But** the runner exempts *every* console error that contains "Failed to load resource", not only aborted font-host requests (§6.4), so a same-origin 404 would go unnoticed (F2). Independent probe (fresh load of both pages, all five tabs, every console error logged with its URL): the only console errors were the aborted `fonts.googleapis.com` stylesheet; 0 page errors; no other host. | PASS on evidence. The test is too lenient (F2). |
| 7 | `gate.spec.js`, `baseline-sanity.spec.js`, `site.spec.js` and all unit tests pass | All pass, but: (a) `build.test.js` **skips** when `dist/` is missing. `test:unit` runs before `build` in both `npm test` and `ci.yml`, so it is always skipped in CI, and locally it reads whatever older `dist/` exists (measured: "6 passed, 1 skipped" without `dist/`) (F1). (b) `gate.spec.js` covers only the counts, the 1,242/2,164 totals and the About text. The other §6.6 items are missing (F5). The baseline harness passes (tone: deck 6983, zhBad 0, viBad 0, glyphBad 0, ptLenMismatch 0). | **FAIL** (F1, F5) |
| 8 | CI green; actions pinned by SHA; `contents: read`; no secrets | `ci.yml`: `actions/checkout@11bd7190…` (v4.2.2), `actions/setup-node@49933ea5…` (v4.4.0), `actions/upload-artifact@ea165f8d…` (v4.6.2), all full 40-character SHAs. `permissions: contents: read` at the top level, no job-level override, no `secrets.*`, no `pull_request_target`. Job name `build-and-test`; Node from `.nvmrc`. Green per the owner. The SHA-to-tag mapping was not checked online (network rule). | PASS |
| 9 | No secret in the repository or the build output | A grep of all tracked files and of every added line in the full git history (`service_role`, `sb_secret_`, private-key headers, JWT, AWS, GitHub, Slack and Google key patterns) finds only the test's own pattern list. `data.js`: 0 hits. No env, key or credential file was ever committed. `.gitignore` ignores `.env`, `.env.local`, `.env.production`, `.dev.vars`, `.dev.vars.prod`, `*.pem`, `*-key.json` and `*credentials*.json` (checked with `git check-ignore`). The `dist/` secret scan in `build.test.js` passes locally, but does not run in CI (F1). | PASS (CI part via F1) |
| 10 | HANDOFF records commands, results and the `test:browser` duration | Recorded (10.3 min on Codex's run). No CI run URL: the pull request was opened by the owner after Codex's session. | PASS |
| — | `.nvmrc` | `24.19.0` plus a newline; matches D20 and the PC. | PASS |

### Extra checks

1. **Raw `{{app.title}}` in Codex's preview.** Claude's probe loaded every page path in Chromium (`/`, `/index.html`, `/app/`, `/app/index.html`, `/app`, two 404 paths) from the **vite dev server** and from **vite preview** of the build, and searched every `.html`/`.js`/`.css` file in `dist/`.
   - Every served page has `<title>漢字ブリッジ</title>`, and there is no `{{` in the raw HTML or the DOM. `dist/` has no `{{` anywhere.
   - The raw placeholder appears **only** when a source file (`index.html` or `app/index.html`) is opened directly (`file://`) or served as-is by a static server pointed at the repository root. Most likely Codex's preview did that.
   - The plugin (`vite/i18n-html.js`) also throws on an unknown key or any leftover `{{`, so such a build fails.
   - **Conclusion:** no raw placeholder can reach a user from the production build, provided Cloudflare serves `dist/` (owner step A8). This is not a FAIL item.
   - **The test is still missing where it matters:** `build.test.js` checks only `dist/app/index.html` (not `dist/index.html`) and never runs in CI. That is fix **F1**. Gate 1B re-checks the deployed pages for `{{`.
2. **Codex's HANDOFF notes:**
   - **Note 7 (retained `kb_custom` bug): acceptable for 1A**, kept under Open notes. STAGE1_SPEC says to keep v2 bugs and record them. Claude confirmed it on the baseline: a string, number, object or `null` in `kb_custom` makes app v2 throw at `rawCustom.filter`, and the new app throws the same way. Claude found two more retained v2 bugs of the same kind: `null` in `kb_srs` ("Cannot convert undefined or null to object") and `null` in `kb_rules` ("reading 'k'"). Both apps fail identically. Added as Open note 9.
   - **Note 8 (Windows raster tolerance): acceptable for 1A**, kept under Open notes. The tolerance is limited to `process.platform === 'win32'`, at most 64 pixels with a delta of at most 1, and only after five re-shots. DOM, CSS rules, computed styles, focus, scroll, storage and form state are still compared exactly. Linux CI still requires exact pixels. In Claude's run it was not needed at all (0 diff attachments).
3. **P1–P7** were confirmed by the owner on 2026-11-24 and are now **D14–D20** in `docs/DECISIONS.md`.

### Other observations (not blocking; written to HANDOFF Open notes where they matter later)

- **Module split.** The pure logic was split out: `data/model.js`, `lib/*`, `storage.js`, `dom.js` and `i18n/`. The UI (views, nav, keyboard, About, reset) stays as one `initApp()` closure in `src/app/main.js`, a near line-for-line port of the original script. STAGE1_SPEC §3 calls its module list "a guide", and the binding rules hold: no module-level side effects except `buildModel`, no globals, and reset identical to v2 lines 849–854 (Claude compared them). This is not a Done-when item, but Stage 2's run-time language switch will want the views split out first (Open note 10).
- **P1 walk.** The single continuous walk was split into nine tests, each starting from fresh storage. Every checkpoint ID is present, and the cross-view steps (glyph → ff badge; quiz answers before the glyph filters) are re-created inside the tests. The one loss is that P1-59 resets almost-empty storage (F4).
- P1-16 and P1-49 open the `<details>` by setting `open` and dispatching a synthetic `toggle` event, not by clicking the `<summary>`. It is the same on both pages. A nit, not a fix item.

### Result

**FAIL.** The app code itself shows no defect: parity, errors, requests, data, i18n, CI configuration and secrets all check out. Fix items F1–F5 in `docs/HANDOFF.md` are test-coverage gaps against STAGE1_SPEC §6 and the gate's own requirement for a `{{` test. Codex fixes only those items. Then Claude re-runs 1A. A second FAIL of this gate goes to the owner (rule above).

## Stage 1 gate, part 1A, attempt 2 (Claude, 2026-11-25): PASS pending CI

- **Reviewer:** Claude (Claude Code), fresh session, on the owner's PC.
- **Commit checked:** `stage1-foundation` at `f58879b` (local = `origin/stage1-foundation` after `git fetch`). Pull request #1.
- **CI:** the owner reported a GitHub Actions run on `f58879b` as **running** (started 2026-11-25 12:48). **No final result reached this session.** Claude did not open the run (network rule: npm/Playwright installs and git fetch/push only).
- **Order of runs (one heavy job at a time):** `npm run test:build` with `dist/` moved out of the repository → `npm ci` → `npm test` (check:data → test:unit → build → test:build → test:browser) → F1 `{{x}}` proof and rebuild → one read-only Chromium probe (F2, F4). Every server and browser was closed afterward. Checked: no Playwright browser, vite or baseline-server process, and nothing listening on ports 4173, 4174 or 5173. The `chrome.exe` processes still running were the owner's own Google Chrome, and two idle Codex-app helper daemons were present from the start. The probe script and the moved `dist/` were deleted.
- **Environment:** Node v24.19.0, npm 11.17.0, Playwright 1.65.1, Windows 11.

### 1. App code unchanged

`git diff --stat 4d57c88..f58879b -- src app/index.html index.html vite` is **empty**. Codex's own commit (`54b10c8..f58879b`) touches only `.github/workflows/ci.yml` (one line), `package.json` (scripts), `tests/` and the docs. `public/`, `scripts/`, `tests/baseline/`, the lockfile and the Vite/Vitest/Playwright configs are unchanged. All 45 non-empty lines Codex removed from HANDOFF appear verbatim in HANDOFF_ARCHIVE.

### 2. Fix items

| Fix | What was checked | Result |
|---|---|---|
| **F1** | `test:unit` = `vitest run --exclude tests/unit/build.test.js`; new `test:build` = `vitest run tests/unit/build.test.js`; `npm test` and `ci.yml` both run `test:build` right after `build`. `skipIf` is gone: both tests assert `existsSync('dist')`. Every file under `dist/` is walked; every `.html` is checked for `{{` with the file name in the message, and the two entry pages must be among them. Hash, 11 licence files and secret scan are kept. **Claude's own proofs:** (a) `dist/` moved away → `test:build` exit 1, **2 failed, 0 skipped**, `dist/ is missing; run npm run build first`. (b) `{{x}}` appended to the built `dist/index.html` → exit 1, 1 failed / 1 passed: `AssertionError: dist\index.html: unfilled {{ placeholder: expected true to be false // Object.is equality` (the same line Codex recorded in HANDOFF). `npm run build` → no `{{` left; `test:build` 2/2. (c) An extra `dist/app/licenses/probe.html` containing `{{y}}` → it is named in the failure (and the licence count catches the extra file). After it was removed: 2/2. | **PASS** |
| **F2** | `tests/browser/lib/console-errors.js`: a console error is exempt only if its text has "Failed to load resource", **and** its `location().url` is in that page's list of URLs that the route aborted, **and** that URL's host is exactly `fonts.googleapis.com` or `fonts.gstatic.com`. The route records the URL before `route.abort()`. Only non-`127.0.0.1` requests are aborted, so a same-origin URL can never be exempt. Exempt errors go to `fontErrors` with their URLs; all others fail `close()`. `gate.spec.js` uses the same `createParity`, so it applies the same rule. 5 unit cases. **Probe (real Chromium, vite preview of the build, the same route and the repository's classifier):** after load, 0 counted errors. One injected `<img src="/no-such-file-probe.png">` → **counted**: `Failed to load resource: … 404 (Not Found)` at `http://127.0.0.1:4173/no-such-file-probe.png`. The only exempt entry was the aborted `fonts.googleapis.com/css2?…` stylesheet. | **PASS** |
| **F3** | `P4-null` seeds JSON `null` in exactly the 11 listed keys plus raw `not-json` in `kb_custom`, and checkpoints all five views. `kb_srs`/`kb_rules` `null` and non-array `kb_custom` are left out (Open notes 7 and 9). Passed (31.2 s). | **PASS** |
| **F4** | `P1-reset-filled` uses the P3 seed (`returningStorage`, now shared with P3), then one card review, one glyph quiz answer, one false-friend rating and one 読解 mark (each asserted except as noted below), then `#reset` twice, then cards + four tabs through `checkpointViews` (snapshot includes all localStorage). P1-58/59 are kept. Passed (1.3 min). **Nit:** the 読解 step's assertion (`#unknownreview` contains わからない) is already true before the click, because the seeded unknown word is in passage 1. The probe shows that the click does add a real mark (`kb_unknown` `["w00301"]` → `["w00301","w00339"]`). Not blocking: the action happens on both pages, and the scenario's purpose is reset from a filled store. HANDOFF Open note 12. | **PASS** |
| **F5** | Seven gate tests on the new app's DOM/localStorage only (the baseline supplies answers, IDs and the quiz-input count). (a) `kb_rules` read before P1-09 and compared after P1-13. (b) The quiz-input count is read from the baseline page after its quiz settles to 2,164 rows. (c) `openLongList` clicks the nav button and counts the rows in the same `evaluate`: ≤ 30 and > 0, for both `ff` and `glyph`. (d) Claude matched every distinct "Harness origin" label of §6.5 P1 (`counts`, `explain`, `cards-initial` … `armed text`, `everything reset (storage)`) to a named assertion; none is missing. The §6.6 extras are also present: the title, the EDRDG sentence, the repository link, `AI（Google Gemini）`, 2,164 rows in list and quiz, and 1,242 tiles. | **PASS** |

### 3. Re-run on this PC

- `npm ci`: 38 packages added, 39 audited, **0 vulnerabilities**.
- `npm test`: **exit 0**, 840 s wall clock.
  - `check:data`: "Imported data and baseline files match DATA-MANIFEST.json."
  - `test:unit`: **7 files, 20 passed**.
  - `build`: 17 modules. The only notice was the classic `<script src="data.js">` one, and the log has 0 lines containing "warn".
  - `test:build`: **2 passed**.
  - `test:browser`: **36 passed in 13.8 min** (1 worker; 0 failed, 0 skipped, 0 flaky).
- The HTML report holds only `index.html`: **no** screenshot-diff attachments. Every checkpoint screenshot was pixel-exact, and the Windows tolerance (Open note 8) was not used.

### 4. Done-when criteria that attempt 1 marked FAIL or "via F1"

| # | Attempt 1 | Now | Result |
|---|---|---|---|
| 2 | PASS locally; CI part via F1 | `test:build` (pinned `data.js` hash, 11 licences, `dist/index.html`, every built HTML) runs after `build` in `ci.yml` and cannot skip. Locally 2/2 on a fresh build. | PASS (CI part: pending the CI result) |
| 5 | PASS; coverage gaps F3, F4 | P4-null and P1-reset-filled were added, and all parity checkpoints pass pixel-exact on this PC. | PASS (CI part: pending the CI result) |
| 6 | PASS on evidence; test too lenient (F2) | Exemption narrowed and proven by the probe. All scenarios: 0 counted console errors, 0 page errors, no other host. | PASS |
| 7 | **FAIL** (F1, F5) | `build.test.js` now runs (2/2, cannot skip); `gate.spec.js` is complete (7/7); `baseline-sanity` and `site` pass; unit tests 20/20. | PASS |
| 8 | PASS (green per owner, on `4d57c88`) | `ci.yml` change: one added `npm run test:build` line. Pins, `contents: read`, and no secrets are unchanged. Green CI on `f58879b`: **not yet reported**. | **Pending CI** |
| 9 | PASS; CI part via F1 | The `dist/` secret scan runs after the build in CI. Lines added since `4d57c88` contain no secret pattern; the only hits are this file's own text and the test's pattern list. | PASS (CI part: pending the CI result) |

### Result

**PASS pending CI.** Every fix item is done and was proven by Claude's own runs, and no app code changed. Only the green CI run on `f58879b` is missing.
- **CI green:** the gate is **PASS** without another review. The owner records the run under "Owner answers" in HANDOFF, then does steps A and B.
- **CI red:** the gate is **FAIL**, the second one, and goes to the owner (rule above). No new fix list goes to Codex.

## Stage 1 gate, part 1B (Claude, 2026-11-25): items 11–12 PASS, item 13 after the merge

- **Reviewer:** Claude (Claude Code), on the owner's PC. The session was interrupted once by a PC restart during item 12. After the restart, Claude re-checked the git state (clean, `b54d8f0` = `origin/stage1-foundation`) and the screenshots (all 11 from the finished last run were present), then continued.
- **Commit checked:** `stage1-foundation` at `b54d8f0` (Claude's docs commit that records owner steps A and B; its push created the first preview). `git diff f58879b..b54d8f0` touches only `docs/`, so the app is the one gate 1A checked.
- **Preview deployment:** the GitHub check run "Cloudflare Pages" (app "Cloudflare Workers and Pages") on `b54d8f0`: **completed, success** ("Deploy successful!", 2026-11-26 01:06:50 UTC). Deployment URL `https://6c84e7d7.kanjibridge-app.pages.dev`, branch URL `https://stage1-foundation.kanjibridge-app.pages.dev`. Read without login from the public GitHub API (`/commits/<sha>/check-runs`). The plain `/status` endpoint lists nothing, because Cloudflare reports through a check run.
- **CI:** the same API shows `build-and-test` on `b54d8f0`: **completed, success** (2026-11-26 01:14:27 UTC). This is the first CI result that Claude read directly rather than from the owner's report.
- **Build settings (Open note 11):** the owner reported output directory `dist`. The served pages prove it: `/` and `/app/` are byte-identical to a local `npm run build` of the same commit (SHA-256 `ed699160…f054` and `d819e4b9…2d33`), with the same hashed asset names (`app-kjB9kN6M.js`, `app-HrzICvdG.css`, `overview-C4jC_1Dd.css`).
- **Environment:** Node v24.19.0; Playwright 1.65.1 with its Chromium (build 1255); Windows 11; network on.

### Item 11: pages, redirect and data (both URLs above gave identical results)

| Path | Status | Evidence | Result |
|---|---|---|---|
| `/` | 200 `text/html` | The placeholder: `<title>漢字ブリッジ</title>`, `<h1>漢字ブリッジ</h1>` and a link "アプリを開く" to `/app/`. 0 occurrences of `{{`. | PASS |
| `/app/` | 200 `text/html` | The app (6,458 bytes; loads `/assets/app-kjB9kN6M.js`, `/assets/app-HrzICvdG.css`, the Google Fonts stylesheet and `data.js`). 0 occurrences of `{{`. | PASS |
| `/app` | **308** | `Location: /app/` | PASS |
| `/app/data.js` | 200 `application/javascript` | 6,626,537 bytes, SHA-256 `3eb99e245782a1aae7e76144bd656be9648c7b075441b70f2e1a6f7f0eb84af9` (the pinned hash) | PASS |
| `/app/NOTICE.md`, `/app/LICENSE-DATA`, `/app/DATA-LICENSE.md`, `/app/DATA-MANIFEST.json` | 200 each | Each is byte-identical to the file in `public/app/` (SHA-256 compared) | PASS |

**Open note 11 (`{{` on deployed pages): done.** The raw HTML of `/` and `/app/` has no `{{`, and the rendered `/app/` text in all five views has none either (item 12 probe).

### Item 12: console errors and side-by-side comparison

Method: a temporary script in the git-ignored `test-results/gate1b/` (deleted afterward) used the repository's `@playwright/test` Chromium. It ran a fresh context per site, viewport 1280×720, network on, so Google Fonts loaded. It opened `/app/`, clicked the five `#nav` buttons in order, waited until the page height stopped changing, and took a screenshot of each view. It also took one of `/`. The reference is the published kanji-bridge app at `https://hanjejeme2023-oss.github.io/kanji-bridge/`. That page is the app itself, and its HTML is byte-identical to `59156e1:app/index.html` (SHA-256 `904be17b…7cac`); its `data.js` has the pinned hash. Screenshots were capped at the top 6,000 px of each view: a full-page shot of the glyph list (about 390,000 px) timed out. The heights below are the full page heights.

| Check | Preview | Published | Result |
|---|---|---|---|
| Console errors (`/app/`, all five views) | **0** | 0 | PASS |
| Page errors | **0** | 0 | PASS |
| `/` console / page errors | 0 / 0 | — | PASS |
| Hosts requested | the preview origin, `fonts.googleapis.com`, `fonts.gstatic.com` | `hanjejeme2023-oss.github.io` plus the same two font hosts | PASS |
| Failed requests, responses ≥ 400 | none | none | PASS |
| `undefined`, `NaN`, `[object`, `{{` in the page text | none | none | PASS |
| Header (counts) | カード 4,051 / 音のルール 8 / 偽の友達 1,242 / 読解 80 / 字体 2,164 / 今日 20 枚 習得 0/6983 | the same | PASS |

**Screenshots, run 1 (as a learner would see it):** cards, ff, read and glyph were **byte-identical PNGs**. Rules showed a different example kanji (作 vs 識) with different answer choices. That is not a difference: the rules view picks its example with `Math.random()` (`src/app/main.js:265`, the same as v2 at `59156e1`). The glyph page height also differed (154,573 vs 221,830 px), because the chunked list rendering (`src/app/main.js:116–131`) was still adding rows when the height was read.

**Screenshots, run 2 (the same seeded `Math.random` injected into both sites; waited until the height was stable for 2 s):** all five pairs are **byte-identical PNGs**. The full page heights are equal: cards 862, rules 982, ff 108,156, read 831, glyph 389,271 px.

| View | SHA-256 of both PNGs (first 16) |
|---|---|
| cards | `d6ded5b554945c0a` |
| rules | `a91915a65079bff3` |
| ff | `d16ce50cf85b1370` |
| read | `26cbcd478b0f1c11` |
| glyph | `1f2034c67f3b45d0` |

**Visible differences from the published app: none.** The screenshots (`preview-<view>.png`, `published-<view>.png`, `preview-overview.png`; run 2) are on the owner's PC at `C:\Users\Anna Tran\kb-gate1b-shots\`. They are not committed. The owner looks at them, as §11 item 12 asks. The script closed every context and the browser; afterward no headless Chromium process was running.

### Item 13: production from `main` (after the merge)

This can only be checked after the owner merges PR #1. The first production build on `main` (`94a4480`) failed because `main` has no `package.json` yet (owner's report). Procedure:

1. The owner merges PR #1, then opens `https://kanjibridge-app.pages.dev/app/` and reports what they see (and the production deployment status) under "Owner answers" in HANDOFF.
2. The next Claude session (the start of Stage 2) runs the item 11 checks on `https://kanjibridge-app.pages.dev`: `/`, `/app/`, the `/app` redirect, the `data.js` hash, the four attribution files, and no `{{`. It records them here as "Stage 1 gate, part 1B, item 13".

### Result

**Items 11–12 PASS; item 13 after the merge.** The preview serves the production build of the gated app, with the pinned data, 0 console errors and pixel-identical views. Nothing blocks the merge. Owner steps A11 (build comments) and A13 (preview access policy) are still unchecked. Neither one blocks the merge.

## Stage 1 gate, part 1B, item 13: production (Claude, 2026-11-26): PASS

- **Reviewer:** Claude (Claude Code), on the owner's PC.
- **Commit checked:** `main` at `fa4bc35` (`fa4bc35f69a743ad047934e755f312a0368c0db1`), the merge of PR #1. After `git fetch` and `git pull --ff-only`, local `main` = `origin/main` = `fa4bc35`, working tree clean. `git diff 06e9518 fa4bc35` is **empty** (the merge tree equals the last gated branch commit), and `git diff b54d8f0 fa4bc35` touches only `docs/`. So production runs the app that gates 1A and 1B checked.
- **Owner's report** (2026-11-25 21:19, HANDOFF "Owner answers"): PR #1 merged at about 21:00; `https://kanjibridge-app.pages.dev/app/` opens and shows the app.
- **Check runs on `fa4bc35`** (public GitHub API `/repos/hanjejeme2023-oss/kanjibridge-app/commits/fa4bc35/check-runs`, no login; `total_count` 2):
  - `build-and-test` (GitHub Actions): **completed, success**, 2026-11-26 02:01:15 → 02:10:30 UTC. Run `https://github.com/hanjejeme2023-oss/kanjibridge-app/actions/runs/45739598218`.
  - "Cloudflare Pages" (app "Cloudflare Workers and Pages"): **completed, success**, "Deployed successfully" / "Deploy successful!", 2026-11-26 02:01:30 UTC. Deployment URL `https://745d72e9.kanjibridge-app.pages.dev`. This is the first successful production build; the one on `94a4480` had failed as expected (no `package.json` on `main` then).
- **Local reference build:** `npm run build` of `fa4bc35` on this PC: 17 modules, only the classic `data.js` notice. `dist/index.html` `ed699160…f054`, `dist/app/index.html` `d819e4b9…2d33`, the same hashes and asset names as at item 11.
- **Environment:** Node v24.19.0; curl; Playwright 1.65.1 with its Chromium; Windows 11; network on.

### Item 11 checks on `https://kanjibridge-app.pages.dev`

| Path | Status | Evidence | Result |
|---|---|---|---|
| `/` | 200 `text/html` | 358 bytes, SHA-256 `ed699160434f1c13…284cf054`: **byte-identical** to the local `dist/index.html` (and to the preview at item 11). `<title>漢字ブリッジ</title>`, one link to `/app/`. 0 occurrences of `{{`. | PASS |
| `/app/` | 200 `text/html` | 6,458 bytes, SHA-256 `d819e4b900140a8d…338eb2d33`: **byte-identical** to the local `dist/app/index.html`. 0 occurrences of `{{`. | PASS |
| `/app` | **308** | `Location: /app/` | PASS |
| `/app/data.js` | 200 `application/javascript` | 6,626,537 bytes, SHA-256 `3eb99e245782a1aae7e76144bd656be9648c7b075441b70f2e1a6f7f0eb84af9` (the pinned hash) | PASS |
| `/app/NOTICE.md`, `/app/LICENSE-DATA`, `/app/DATA-LICENSE.md`, `/app/DATA-MANIFEST.json` | 200 each | SHA-256 equal to `public/app/` (`1cf48bc2…`, `14465010…`, `e82f4f82…`, `2def8d6e…`) | PASS |
| `/assets/app-kjB9kN6M.js`, `/assets/app-HrzICvdG.css`, `/assets/overview-C4jC_1Dd.css` | 200 each | SHA-256 equal to the local `dist/assets/` files | PASS |

### Light browser check

A temporary script in the git-ignored `test-results/` (deleted afterward) used the repository's Playwright Chromium, one fresh context, viewport 1280×720, network on. It opened `/`, then `/app/`, and clicked the five `#nav` buttons in order (1.5 s each). No screenshots (the item 12 comparison already covers the look, and the bytes are the same).

| Check | Result |
|---|---|
| Console errors (`/` and `/app/`, all five views) | **0** |
| Page errors | **0** |
| Failed requests, responses ≥ 400 | none |
| Hosts requested | `kanjibridge-app.pages.dev`, `fonts.googleapis.com`, `fonts.gstatic.com` |
| Each view visible after its click | cards, rules, ff, read, glyph: yes |
| `undefined`, `NaN`, `null`, `[object`, `{{` in the header and view text | none |
| Title / `<html lang>` | `漢字ブリッジ` / `ja` |
| Header | カード 4,051 / 音のルール 8 / 偽の友達 1,242 / 読解 80 / 字体 2,164 / 今日 20 枚　習得 0/6983 (the same as the preview and the published app) |

The script closed its context and the browser; afterward no headless Chromium process was running.

### Result

**Item 13 PASS. Gate part 1B PASS. Stage 1 gate PASS.** Production from `main` serves exactly the gated build, with the pinned data and 0 errors. Owner steps A11 (build comments) and A13 (preview access policy) are still unchecked; they never blocked the gate.

## Stage 2 gate (criteria in `docs/STAGE2_SPEC.md` §11)

- **Part 2A (code):** items 1–12, on this PC and in CI.
- **Part 2B (preview and owner):** items 13–14 on `https://stage2-languages.kanjibridge-app.pages.dev`; item 15 on production after the owner merges PR #2.
- **CI of later docs-only commits:** CI runs on every push to PR #2. Before merging, the owner checks that `build-and-test` is green on the last commit of the pull request. A gate commit that touches only `docs/` changes no app or test file, so the gate's evidence still applies to it.

| Part | Date | Commit | Result |
|---|---|---|---|
| 2A | 2026-11-30 | `8eb24c0` | **FAIL** (attempt 1): CI `build-and-test` is red on `8eb24c0` (item 2). One test fix for Codex (G2-F1 in HANDOFF). No app defect found. Items 1, 3–8 and 10–12 pass; item 9 passes except two layout tests that timed out on battery power (repeat at attempt 2). Part 2B not started. |
| 2A | 2026-11-30 | `e896550` | **PASS** (attempt 2): G2-F1 and Note 29 verified; no app change since `8eb24c0`; local `npm ci && npm test` green; CI green on `991f77c` and `e896550`; item 9's two layout tests pass with `vi.json` on AC power. |
| 2B | 2026-11-30 | `e896550` | **Items 13–14 PASS; item 15 after the merge.** The preview serves exactly a local build of `e896550`, with 0 errors; the owner approved the wording and the look. |

## Stage 2 gate, part 2A, attempt 1 (Claude, 2026-11-30): FAIL

- **Reviewer:** Claude (Claude Code), on the owner's PC.
- **Commit checked:** `stage2-languages` at `8eb24c0` (after `git fetch`, `git switch` and `git pull --ff-only`: local = `origin/stage2-languages`, working tree clean). Pull request #2 (`stage2-languages` → `main`, opened by the owner).
- **Environment:** Node v24.19.0, npm 11.17.0, Playwright 1.65.1 (Chromium), Windows 11, 8 GB RAM. Free memory was checked before every heavy run; the owner closed applications twice to keep it above 1.5 GB.
- **Order of runs (one heavy job at a time):** item 1 in a temporary worktree → item 2 → CI read → screenshot review → one browser probe (items 7, 8, Notes 25/27) → items 3 and 9 in a second temporary worktree. Both worktrees were outside the repository and were removed afterwards. Temporary scripts lived in the git-ignored `test-results/gate2a/` and in the session scratchpad, and were deleted. Every browser and server was closed (checked at the end: nothing listening on 4173, 4174 or 5173; one leftover `vite preview` started by Claude's probe was stopped by Claude).

### Done-when criteria (`docs/STAGE2_SPEC.md` §11, part 2A)

| # | Criterion | Evidence (Claude's own runs unless marked) | Result |
|---|---|---|---|
| 1 | Order; step-1 paths; `npm test` at the last step-1 commit | `3cc6808` is the only step-1 commit and comes before every i18n commit. It changes only `src/app/**` and docs: nothing under `tests/`, `app/index.html`, `index.html`, `public/`, `vite/` or `src/i18n/`. Temporary worktree at `3cc6808`: `npm ci` (38 packages, 0 vulnerabilities), then `npm test`: check:data OK; unit **7 files, 20 passed**; build 33 modules, the only notice the inherited classic `data.js` one; build checks **2 passed**; browser **36 passed in 12.9 min** (13 min 9 s wall clock). | PASS |
| 2 | `npm ci && npm test` on the last commit, no new build warning; CI green | **This PC, `8eb24c0`:** `npm ci` 38 packages, 0 vulnerabilities; `npm test` exit 0 in 24 min 41 s: check:data OK; unit **7 files, 34 passed**; build 39 modules, **no warning or notice** (the inherited `data.js` notice is gone because the script tag was removed, D26); build checks **4 passed** (app JavaScript 64,060 bytes); browser **94 passed in 24.4 min**. **CI** (public API `/commits/8eb24c0/check-runs`): "Cloudflare Pages" success (preview `https://644774ba.kanjibridge-app.pages.dev`); **`build-and-test` failure** (run `46506773676`, job `142159042609`, on the PR merge commit `498ddb8` = `8eb24c0` merged into `fa4bc35`, the same tree). Steps 1–9 were green; `npm run test:browser` failed after 14 min. The log needs a login, so the owner downloaded the `playwright-report` artifact and Claude read it: **94 tests, 73 passed, 21 failed, 0 flaky**. All 21 failures are one assertion, explained below. | **FAIL** (CI) |
| 3 | 130 identical keys; a missing key fails | `en`, `ja`, `ko`: 130 keys each, the same set and order, no duplicate raw keys. In a scratch worktree, `glyph.no_examples` was deleted from `ko.json`: `i18n.test.js` failed (2 tests), naming `src/i18n/ko.json: missing/extra keys … "missing": ["glyph.no_examples"]` and `ko: glyph.no_examples: expected undefined to be '예 없음'`. Restored with `git checkout`; the tree was clean again. | PASS |
| 4 | Values equal `docs/STAGE2_STRINGS.md`; Stage 1 ja unchanged | Claude's own script parsed the 130 rows of §3 (`⎵` → space, `〔U+3000〕` → U+3000, `*(identical)*` → the ja cell) and compared every cell with the three JSON files: **0 differences**; the key order equals the table. The 114 Stage 1 app keys of `ja.json` equal `fa4bc35:src/i18n/ja.json` character for character; `tests/unit/fixtures/ja-stage1.json` equals that file. | PASS |
| 5 | No hard-coded UI text | Unit test §8.1 item 9 and browser test §8.3 item 7 pass (item 2 run). Claude's own search over `src/**/*.js`, `vite/*.js`, `app/index.html`, `index.html` and the CSS: the only CJK characters are three parsing regexes (`judge.js:41`, `ruleTags.js:11`, `ff.js:13`). Every text segment and `aria-label`/`title`/`placeholder`/`alt` value with a Latin letter in the HTML templates and JS template literals is a `{{key}}`, a URL or file name used as link text, or the key cap `Enter`. No literal text is assigned through `textContent`, `innerHTML`, `title`, `placeholder` or `toast()`. The temporary `PENDING_OVERVIEW_KEYS` exemption (Note 14) is gone. | PASS |
| 6 | ja parity P1–P8 with exactly N1–N7; helper diff; N5 list | Locally P1–P8 pass (item 2 run). Claude read the whole `fa4bc35..8eb24c0` diff of `tests/browser/lib/parity.js`, `parity.spec.js`, `model.test.js` and `tone.test.js`. N1: the four marker attributes. N2: only the `.bar > a.logo` root becomes a DIV with the same children (Note 16). N3: only `#lang-footer` — removed from the clone, hidden live and restored, left out of the focus-path sibling count, and a focused switch fails (Notes 23, 26). N4: no `.content-note` in ja. N5: **only `cursor`** is ignored on the logo subtree; only the root's tag is normalised; the `#lang-footer` subtree is skipped. N6: the original rules come first and are equal; extra rules only `a.logo`, `#lang`, `.content-note`, `html:lang(` or an `@media` of those. N7: the head is compared as before. Added strict checks: the Japanese header geometry and nav offset equal app v2 before every capture; the nav-click visibility guard. Note 17's pointer move is kept for P1-56 only, identical on both pages, with its guard. The pixel tolerance, the Windows rule (Open note 8), checkpoints and scenarios are unchanged; the only spec change is the Open note 12 fix. `model.test.js` and `tone.test.js` only gained `setLocale('ja')` (the default locale is now en). Nit: a screenshot **retry** re-shoots the new page through `rawSnapshot` (which first toggles `body` display and waits two frames) but the baseline with a plain screenshot. Equality is unchanged, so this is not a weakening (Open note 29). | PASS locally; CI: see item 2 |
| 7 | §8.3 items 1–10; real-browser probes | The i18n browser tests pass locally (item 2 run). **Probe** (Chromium, `vite preview` of the build, network on): (a) switching ja → en → ko → ja with the card back shown, a rule quiz answered and the glyph list scrolled to 3,000 px: each time `<html lang>`, the title and `kb_lang` follow; the view, card, flip, quiz, answer state, scroll (3,000 px) and every other storage value are unchanged; the focus stays on `#lang-footer`. (b) After choosing ko, a reload opens in ko (`카드`). (c) `?lang=en#x` with stored ko → en, URL `/app/#x`, `kb_lang` `"en"`; `?lang=<script>alert(1)</script>` and `?lang=vi` → ignored (stored ko kept), URL cleaned, nothing inserted into the page. (d) localStorage throwing on every call, browser `ko-KR` → ko; switching to en works. 0 console errors and 0 page errors in every case. | PASS |
| 8 | §8.5, §8.6; Claude reads the three pages | The tests pass locally. Claude read `/`, `/ja/` and `/ko/` of the build at 1280 and 390 px: title, `h1`, lead, the "free" line, Start (`/app/?lang=<code>`), the notice on en and ko only, five figures with captions and `alt` in the page's language, the data, EDRDG, AI and licence lines, the three notice links, the privacy text; no "Sign in"; language links with `aria-current` on the current page; all five images load (1280 wide); no horizontal scroll at 390 px; 0 console and page errors; only the own origin requested. | PASS |
| 9 | One file per language (§4.9) | See "Item 9" below: build, `/vi/`, the switch, `?lang=vi`, unit, build checks, overview tests and the switch test pass with a temporary `vi.json`. Two layout tests timed out on battery power, also without `vi.json`. | PASS, except 2 timed-out layout tests (repeat at attempt 2) |
| 10 | Errors and requests | Every browser test checks 0 console and page errors and the allowed hosts (passes locally). In the probes the app requested only its origin plus `fonts.googleapis.com` and `fonts.gstatic.com`; the overview only its origin. | PASS |
| 11 | 42 review shots, 15 overview images, `i18n.css` rules listed | Claude looked at all 42 shots regenerated by the item 2 run (`test-results/stage2-shots/`) and at the 15 committed images (each 1280×800, 61,002–103,599 bytes, 1,162,155 in total). The right language everywhere; no overlap, clipping or wrapped button in en or ko; the en/ko footers use the approved two rows at 390 px. Every `i18n.css` rule is listed in HANDOFF ("Step 3 implementation evidence") with its reason. In ja only the logo link and the footer switch differ (P13 items 2–3, with D27 item 3 as amended by Notes 19 and 23). Observations, not blocking: (a) in ko, a hanja that Noto Serif KR lacks (seen: 爸 in the Korea column of Glyphs) falls back to the system's Korean serif because of `<html lang="ko">` (Open note 28); (b) `ja/read.png` and `ko/read.png` show a faint highlight left on the Cards tab, and re-running `shots:overview` changed 4 of the 15 files, so the capture does not wait for everything to settle (Open note 29); (c) at 1280 px in ja, About moves left by the switch's width, as the footer insertion of Note 23 implies. | PASS |
| 12 | Security | No dependency change (`package.json` only gained the `shots:overview` script; the lockfile is unchanged). No new host, cookie, analytics or storage key except `kb_lang`. `?lang=` is only compared with `LOCALES` (`src/app/main.js:21–25`) and never inserted (probe (c)). The added lines contain no secret pattern, and no key or credential file was added. The `dist/` secret scan passes. `ci.yml` is unchanged. | PASS |

### Item 9: a temporary `vi.json`

A temporary worktree at `8eb24c0` (outside the repository; `npm ci`, 0 vulnerabilities) got one new file, `src/i18n/vi.json`: a copy of `en.json` with `meta.native_name` "Tiếng Việt", `meta.html_lang` "vi" and `meta.number_locale` "vi-VN". No other source file changed.

- `npm run build`: passed; `dist/vi/index.html` was generated, and the app JavaScript (70,429 bytes) contains "Tiếng Việt".
- `npm run shots:overview`: **20 passed** (3.1 min) and created `public/overview/vi/{cards,rules,ff,read,glyph}.png`. Then `npm run build` again.
- `npm run test:unit`: **34 passed**. `npm run test:build`: **4 passed** (including five 1280×800 PNGs per locale).
- `npx playwright test tests/browser/i18n.spec.js tests/browser/site.spec.js`: **52 passed, 2 failed**. `static overview in vi` passed, and so did "footer is the only language switch", which compares the options with every locale file (now four). The 2 failures are **timeouts** (180 s) of "translated initial views and card back layout" at 1280 and 390, which loop over ja, en and ko only. On `8eb24c0` they took 59 s and 1.0 min. In this run every test from the middle of the run on, including ones unrelated to vi, took 2.5–3 times longer (for example "footer insertion preserves geometry" 1.1 s → 3.0 s). The PC was on **battery power** (81 %, discharging). A rerun of the two tests timed out again, and so did the 1280 test **after removing `vi.json` and rebuilding** (the app bundle was then byte-identical to `8eb24c0`, `app-B9Q2SQ_6.js`). So the timeouts come from the machine's state, not from the new locale. The owner could not connect AC power in this session. **A timeout is not a pass:** these two tests are repeated with a vi catalog at attempt 2, on AC power.
- **Browser probe** (`vite preview` of the vi build): `/app/?lang=vi` → `<html lang="vi">`, `kb_lang` `"vi"`, the URL cleaned, the switch lists English / 日本語 / 한국어 / Tiếng Việt (each with its `lang`) with vi selected, the logo goes to `/vi/`, the notice is shown. Switching ja → vi and reloading keeps vi. `/vi/` returns 200 with `lang="vi"`, Start `/app/?lang=vi`, four language links and the five `/overview/vi/*.png` images. 0 console and page errors.
- Re-running `shots:overview` also changed 4 of the 15 committed images (Open note 29 (b)). The worktree was removed; nothing was committed.

**Result: PASS on every check that ran to completion; the two timed-out layout tests are repeated at attempt 2.**

### Why CI fails (item 2)

Every failure is the 1280 px "desktop nav fits and is not scrolled" assertion, applied to **Japanese**:
- `tests/browser/lib/parity.js:124–127` (`withCaptureSetup`): `scrollLeft` must be 0 and `scrollWidth <= clientWidth` (19 parity tests: P1, P2, P3, P4, P5, P7, P8);
- `tests/browser/i18n.spec.js:81–84` (`assertNavLayout`): the same for `ja` in "translated initial views and card back layout at 1280" and "Glyphs filter and reopen nav layout in ja at 1280".

In CI the Japanese nav content is **532 px** wide in a **525 px** box (buttons 110.6 / 114.4 / 124.3 / 78.5 / 96.0 px), and after a Glyphs click `scrollLeft` is 7. CI blocks the font hosts, so Linux uses its fallback fonts, which are wider than the fonts on this PC.

**This is inherited app v2 behaviour, not a Stage 2 defect.** In each parity test, the assertion just before (`parity.js:123`: the Japanese header geometry, including the nav rectangle, `scrollLeft`, `scrollWidth` and `clientWidth`, equals app v2) **passed**. So app v2 overflows by the same 7 px in CI. On this PC app v2's nav fits (Note 23: 509 px, `scrollLeft` 0), which is why every local run passes. The absolute check was added for Notes 23–24 ("unscrolled and fully visible nav at 1280px") and silently assumed this PC's fonts.

The en and ko 1280 px tests that ran in CI ("Glyphs filter and reopen nav layout" in en and ko) passed. "Translated initial views and card back layout at 1280" stopped at its first language (ja), so its en and ko parts did not run in CI.

The fix is G2-F1 in HANDOFF (tests only).

### Result

**FAIL** (first attempt). The app shows no defect: locally every test passes, the strings match the approved table, parity holds with exactly the approved normalisations, and the probes, overview pages, screenshots and security checks are clean. The only failing criterion is CI (item 2), caused by a test assertion that depends on the fonts of this PC. Codex fixes only G2-F1. Then Claude re-runs 2A (CI on the fix commit, the changed test diff, a full local `npm test`, and the two item 9 layout tests with a temporary `vi.json`, on AC power) and continues with 2B. A second FAIL of 2A goes to the owner.

## Stage 2 gate, 2A attempt 2 and 2B (Claude, 2026-11-30): 2A PASS, 2B items 13–14 PASS

- **Reviewer:** Claude (Claude Code), on the owner's PC.
- **Commit checked:** `stage2-languages` at `e896550` (after `git fetch`, `git switch` and `git pull --ff-only`: local = `origin/stage2-languages`, working tree clean). Pull request #2.
- **Environment:** Node v24.19.0, npm 11.17.0, Playwright 1.65.1 (Chromium), Windows 11, 8 GB RAM, **on AC power** (checked). Before the full run free memory was 1.46–1.55 GB, so the owner closed applications (1.9 GB, then 3.0 GB at the start).
- **Order of runs (one heavy job at a time):** diff review → image review → `npm ci && npm test` → CI read → item 9 in a temporary worktree → one local probe (Note 29) → preview checks (curl, then one browser run). The first attempt to start `npm test` wrote its log inside `test-results/`; the redirect failed and nothing ran. It was restarted with the log in the session scratchpad. The worktree (in the scratchpad, outside the repository) and every temporary script were deleted. Every browser and server was closed (checked at the end: nothing listening on 4173, 4174 or 5173; no headless Chromium process).

### What changed since attempt 1

`git diff --stat 8eb24c0 e896550`: `tests/browser/i18n.spec.js`, `tests/browser/lib/parity.js`, `scripts/shots/overview.spec.js`, five overview PNGs (`en/read`, `ja/ff`, `ja/glyph`, `ja/read`, `ko/read`) and `docs/` only. No app code, strings, CSS, HTML template, Vite config, `package.json`, lockfile or CI file changed. Items 1, 3–8 and 10–12 of attempt 1 therefore still hold and were not re-run in full; item 11 was re-checked for the new images (below).

### G2-F1 (tests only)

| Check | Evidence | Result |
|---|---|---|
| `parity.js` | The Japanese header geometry and nav-offset equality with app v2 (`withCaptureSetup`) is unchanged and still runs at every checkpoint. The two absolute 1280 px checks (`scrollLeft` 0, `scrollWidth <= clientWidth`) run on the new page whenever the **baseline** meets both; otherwise one `[G2-F1]` log line with both pages' `scrollWidth`, `clientWidth` and `scrollLeft`. Comment cites G2-F1. | PASS |
| `i18n.spec.js` | `assertNavLayout` gained a `code` argument. For **ja** at 1280 it logs the values instead of asserting; **en and ko** keep the same absolute assertion. Both call sites pass the code. | PASS |
| Nothing else weakened | No change to `NAV_VISIBILITY_OVERFLOW_PX`, the visibility guard, normalisations, pixel rules, checkpoints, scenarios or timeouts. | PASS |
| Local log | Every `[G2-F1]` line in Claude's run shows the Japanese nav fitting on this PC (509/509/0; Glyphs levels 501/501/0). The parity "inherited" log line never fired here, as expected with this PC's fonts. | PASS |

### Open note 29 and Test-harness additions

- **(a) Retries:** both screenshot retries now go through `rawSnapshot` (`normalise` false for the baseline, true for the new page), so both pages get the same repaint, two-frame wait and capture. Equality is unchanged. **PASS.**
- **(b) Overview captures:** `scripts/shots/overview.spec.js` applies one `settleCapture` to every shot: reduced motion, fonts ready, ten stable frames of page height, row/element counts and scroll, finished animations. It runs before the scene scroll and again after the pointer moves away. Capture setup only. **PASS.**
- **The 15 images:** Claude opened all 15 committed PNGs. They equal the `overview-stable2` run byte for byte; 14 also equal `overview-stable1`. No inactive tab carries a highlight. Each is 1280×800 and under 400 KB.
  - **A faint blurred shape in the three Reading images** (header, x ≈ 276–330) is **not** a tab highlight. Its header pixels are byte-identical to the attempt 1 images. It sits at the same x in en, ja and ko, while the Cards tab is at x 262–363 (en), 302–408 (ja) and 328–418 (ko). A local probe (`vite preview`, Reading view scrolled as in the shot) found no nav element at x 280–300 in ja; the shape disappears when `main` is hidden and stays when the nav is hidden. It is page content seen through app v2's translucent, blurred sticky header (`background: rgba(255,255,255,.92); backdrop-filter: … blur(10px)`), visible whenever the page is scrolled. This corrects attempt 1, which called it "a faint highlight left on the Cards tab". The real run-to-run change of attempt 1 was elsewhere: the new Reading images differ from the old ones only around the footer language select (x 828–885, y 745–758).
  - **`ja/glyph.png` exception:** the diff `playwright/.cache/stage2-gate-fix/ja-glyph-stable-diff.png` (706 pixels, max channel delta 64) shows only outlines of text and glyphs: the logo text, a few small text marks, and the strokes of 愛, 八 and 爸 in the Japanese column. No block, no tab, no layout shift; page height, rows, elements and scroll are identical. This is text-edge antialiasing as stated. **Exception confirmed.**
- **Other Test-harness additions:** the only new entries since attempt 1 are G2-F1, Note 29(a) and Note 29(b), checked above. None weakens a check. HANDOFF has no "Questions for Claude" section, so there is nothing to answer.

### Item 2: tests and CI

- **This PC, `e896550`:** `npm ci`: 38 packages, 0 vulnerabilities. `npm test`: **exit 0**; 1,451 s (24 min 11 s) wall clock including `npm ci`.
  - `check:data`: "Imported data and baseline files match DATA-MANIFEST.json."
  - `test:unit`: **7 files, 34 passed** (3.53 s).
  - `build`: 39 modules, built in 146 ms, **no warning or notice**.
  - `test:build`: **4 passed**; built app JavaScript 64,060 bytes (as at attempt 1).
  - `test:browser`: **94 passed in 24.0 min** (1 worker; 0 failed, 0 skipped, 0 flaky, no timeout).
- **CI** (public GitHub API `/repos/hanjejeme2023-oss/kanjibridge-app/commits/<sha>/check-runs`, no login):
  - `991f77c`: `build-and-test` **success** (2026-12-01 01:54:23 → 02:11:13 UTC, run `46556975371`, event `pull_request`); "Cloudflare Pages" **success** (deployment `https://18d3951d.kanjibridge-app.pages.dev`).
  - `e896550`: `build-and-test` **success** (02:14:11 → 02:35:18 UTC, run `46559509517`, event `pull_request`); "Cloudflare Pages" **success** (deployment `https://f13d908f.kanjibridge-app.pages.dev`).
  - So the en and ko parts of "translated initial views and card back layout at 1280", which never ran in CI before, now pass in CI with their strict checks.
- **Later docs-only commits:** this gate commit changes only `docs/` and `PROMPT.md`, so the evidence above still applies to it. Its own CI run is checked by the **owner** before merging PR #2: `build-and-test` must be green on the last commit of the pull request.
- **Result: PASS.**

### Item 9: the two layout tests with a temporary `vi.json`

A temporary worktree at `e896550` in the session scratchpad (`npm ci`, 0 vulnerabilities) got `src/i18n/vi.json`: a copy of `en.json` in which only `meta.native_name` ("Tiếng Việt"), `meta.html_lang` ("vi") and `meta.number_locale` ("vi-VN") differ (checked by script). `npm run build` passed with no warning; `dist/vi/index.html` was generated, and the app JavaScript contains "Tiếng Việt". On AC power with 3.1 GB free, `npx playwright test tests/browser/i18n.spec.js -g "translated initial views and card back layout"` → **2 passed** (2.1 min): 1280 in 1.0 min, 390 in 59.6 s, with the unchanged 180 s timeout. The other item 9 checks passed at attempt 1. The worktree was removed (`git worktree remove`, `git worktree prune`); nothing was committed. **Result: PASS** (item 9 complete).

### Part 2A result

**PASS** (attempt 2). Items 1–12 all pass.

### Part 2B

**Item 13: preview** (`https://stage2-languages.kanjibridge-app.pages.dev`, network on). It is the deployment of the latest commit: the branch URL and `https://f13d908f.kanjibridge-app.pages.dev` (the Cloudflare check run on `e896550`) serve the same bytes, and those equal the local `dist/` that Claude's `npm test` built from `e896550`.

| Check | Evidence | Result |
|---|---|---|
| `/`, `/ja/`, `/ko/`, `/app/` | 200 `text/html`; each byte-identical to `dist/index.html`, `dist/ja/index.html`, `dist/ko/index.html`, `dist/app/index.html` (SHA-256 `a742f5d6…`, `42bf14c1…`, `c210160e…`, `ddbbfc69…`); no `{{` | PASS |
| Redirects | `/ja` → 308 `/ja/`; `/ko` → 308 `/ko/`; `/app` → 308 `/app/` | PASS |
| `data.js` | SHA-256 `3eb99e245782a1aae7e76144bd656be9648c7b075441b70f2e1a6f7f0eb84af9` (pinned) | PASS |
| Assets | `app-B9Q2SQ_6.js`, `app-BWWdJg1j.css`, `overview-BybKqO6t.css` byte-identical to `dist/assets/` | PASS |
| Overview images | all 15 `/overview/<lang>/<view>.png` return 200 `image/png`, byte-identical to `public/overview/` | PASS |
| Browser (Chromium, 1280×800, one context) | `/`, `/ja/`, `/ko/`: correct `<html lang>` and title, 5/5 images loaded. `/app/?lang=en`, `ja`, `ko`: correct `lang`, `?lang` removed from the URL, `kb_lang` stored, all five views clicked, localized tab names with counts `4,051` / `8` / `1,242` / `80` / `2,164`, no `undefined`/`NaN`/`[object`/`{{` in the text | PASS |
| Switch remembered | Footer switch to ko: `lang` ko, nav `카드`, `kb_lang` `"ko"`; after a reload still ko, the switch shows ko, the logo goes to `/ko/`. Switch to ja and reload: ja (`カード`). | PASS |
| Errors and hosts | **0** console errors, **0** page errors, no response ≥ 400. Hosts: the preview origin, `fonts.googleapis.com`, `fonts.gstatic.com` only. | PASS |

**Item 14: wording.** The owner opened the preview on a computer and on an iPhone (2026-11-30 15:33, through the claude.ai chat) and approved the wording and the look, with nothing to change. This includes the footer effects of HANDOFF Notes 20 and 22 (D31). Recorded in HANDOFF "Owner answers". No wording changed, so items 3–4 need no re-check. **PASS.**

**Item 15: production**, after the owner merges PR #2 (next Claude session, as Stage 1 item 13).

### Result

**2A PASS (attempt 2). 2B items 13–14 PASS; item 15 after the merge.** No app defect found. The owner merges PR #2 once `build-and-test` is green on its last commit. Then Claude checks production (item 15), and Stage 2 is complete.

### Item 15: production (Claude, 2026-12-01)

The owner merged PR #2 as `5cb96b9` (`5cb96b9701c56935a08713ac0334597e58153f1a`). Production: `https://kanjibridge-app.pages.dev`.

| Check | Evidence | Result |
|---|---|---|
| CI on `5cb96b9` | Public API `/commits/5cb96b9/check-runs` (no login): `build-and-test` **completed/success** (2026-12-01 03:37:00 → 03:54:19 UTC, run `46569818523`); "Cloudflare Pages" **completed/success** (deployment `https://32a31a01.kanjibridge-app.pages.dev`) | PASS |
| Production equals `5cb96b9` | Throwaway clone outside the repo, `npm ci`, `npm run check:data` (match), `npm run build` (no warning). Production `/`, `/ja/`, `/ko/`, `/app/` are **byte-identical** to `dist/index.html`, `dist/ja/index.html`, `dist/ko/index.html`, `dist/app/index.html`. Hashed assets `overview-BybKqO6t.css`, `app-BWWdJg1j.css`, `app-B9Q2SQ_6.js` are referenced by both and byte-identical. `/app/data.js` SHA-256 `3eb99e24…84af9` (pinned). | PASS |
| Browser (Chromium headless, network on, 390×844, 768×1024, 1280×800) | `/`, `/ja/`, `/ko/`: 200, `<html lang>` en/ja/ko, localized titles. `/app/` loads (`Today 20 · Learned 0/6983`). The language select `#lang-footer` is inside `<footer>` and visible at all three widths; no select in the header; options English / 日本語 / 한국어. Switching to ja, ko, en stores `kb_lang` and survives a reload (`lang`, select value and nav text `カード 4,051` / `카드 4,051` / `Cards 4,051`). **0** console errors and **0** page errors at every width. | PASS |

**Result: item 15 PASS. Stage 2 is complete.** Scratch script: `C:\Users\Anna Tran\kb-stage3-scratch\kbapp\s3\prod-check.mjs` (outside the repo, not committed).

Side finding (no effect on users or CI): the build's app-page check (`vite/i18n-html.js`) recognises the app page by a file name ending in `/app/index.html`. If the repository is cloned into a folder named `app`, the overview's `…/app/index.html` also matches and the build fails with "i18n text marker/placeholder mismatch: header.logo_text". The clone was renamed to `kbapp` and built normally. Recorded as HANDOFF Open note 31.

## Stage 3 gate, attempt 1 (Claude, 2026-12-02): FAIL

Commit `fb05b55`. The full record, the evidence and the fix list are in `docs/STAGE3_GATE.md`.
