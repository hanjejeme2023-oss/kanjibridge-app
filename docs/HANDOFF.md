# HANDOFF

Read `PROMPT.md` first, then this file. Do **one** assignment for your role. Then:

- write the results and the next assignment back into this file;
- add an entry to `docs/CHANGELOG.md`;
- update `docs/DECISIONS.md` only for a new decision or proposal;
- commit with the prefix `[Claude]` or `[Codex]` and the stage, for example `[Codex] Stage 1:`;
- stop, ending this file with one line: `Next: <agent> — <task>`.

**Archive rule:** text removed from this file is moved **verbatim** to `docs/HANDOFF_ARCHIVE.md` **in the same commit**, under a heading with the date, the author and the commit it was taken from. Nothing is reworded on the way. Never drop an open problem, a note for a later stage or a rule that is still valid. Those stay here until they are done.

## Current status (2026-11-30)

**Stage 2 gate 2A: FAIL, attempt 1** (Claude, 2026-11-30, commit `8eb24c0`, PR #2). CI `build-and-test` on PR #2 is red. 21 browser tests fail on one Japanese 1280 px nav assertion. That assertion depends on this PC's fonts, and app v2 overflows the same way in CI. Locally every test passes, and no app defect was found. Items 1, 3–8 and 10–12 pass. Item 9 passes except two layout tests that timed out because the PC was on battery power (they also time out without `vi.json`); they are repeated at attempt 2. Codex fixes **G2-F1** (below; tests only). Then Claude re-runs 2A and does 2B. Details are in `docs/GATES.md`.

Stage 2 implementation and local review are complete on branch `stage2-languages` (Codex, `8eb24c0`).

| Step | Commit | Local `npm test` |
|---|---|---|
| 1. Module split | `3cc6808` | Data, 20 unit tests, build, 2 build checks, 36 browser tests (16.6 min). The only build warning was inherited. |
| 2. i18n core and parity normalisations | `7e81d50` | Data, 34 unit tests, build, 2 build checks, 36 browser tests (17.1 min). |
| 3. Localized app | `173a404` | Data, 34 unit tests, build, 2 build checks, 85 browser tests (25.1 min). The footer-only switch and the final scoped parity changes follow Notes 23–26. |
| 4. Overview pages and images | `a3eaa96` | Data, 34 unit tests, build, 4 build checks, 88 browser tests (22.4 min). |
| 5. Review screenshots and gate handoff | This commit | Data, 34 unit tests (11.41s), build (544ms), 4 build checks (1.26s), and 94 browser tests (35.3 min). `npm ci` passed immediately before the full run. |

- Steps 2–5 built without build warnings. Tests ran with one Chromium worker. All test browsers and servers closed. The local app bundle is 64,060 bytes before gzip. Full logs are in `playwright/.cache/stage2-step3/full.log`, `playwright/.cache/stage2-step4-full.log` and `playwright/.cache/stage2-step5-full.log`.
- The overview pages at `/`, `/ja/` and `/ko/` are generated from one HTML template and the locale directory. The local dev server and production build both passed route checks. The language links remain at the top of every overview. All 130 keys are checked against the approved catalog table, with no pending overview key exemption.
- `npm run shots:overview` passed 15 tests in 2.1 min. The 15 committed PNGs were inspected and are 1280×800, each at most 400 KB. Total 1,162,155 bytes. Individual sizes in bytes:

| Language | Cards | Rules | False friends | Reading | Glyphs |
|---|---:|---:|---:|---:|---:|
| en | 65090 | 71138 | 103599 | 83299 | 73678 |
| ja | 64847 | 68993 | 101090 | 84684 | 72710 |
| ko | 61002 | 65822 | 98145 | 78816 | 69242 |

- `npx playwright test tests/browser/i18n-shots.spec.js` passed 6 tests in 3.3 min. Reviewed all 42 PNGs, including all 28 en/ko views. The final suite generates them at `test-results/stage2-shots/` and attaches them in `playwright-report/index.html`. The final 42 PNGs match the inspected originals by SHA-256. The inspected originals are archived locally at `playwright/.cache/stage2-review/stage2-review-42.zip`. The Korean rule heading and active tabs remain legible with the existing font weights. No layout correction was needed in step 5.
- Open follow-up work: Note 25 tracks inherited mobile tab clipping after count changes. Note 27 records the inherited Japanese mute label wrap. The architect decisions and the active harness allowances remain below.

- **Owner's Stage 2 answers recorded** (Claude, 2026-11-26, branch `stage2-languages`). **Codex can start Stage 2.**
  - P8–P13: all (a), recorded as **D22–D27** (`docs/DECISIONS.md`).
  - Every ★ row of `docs/STAGE2_STRINGS.md` is decided. 10 keys (12 cells) changed from the draft, listed in its §5:
    - the app name is "Kanji Bridge" in en and ko;
    - ko 거짓 짝 (false friends);
    - en Glyphs / ko 글자형 (字体);
    - ko 힌트 표시 (`read.show_annotations`).
  - The other rows are approved for implementation. The owner reviews them on the en/ko review screenshots at the Stage 2 gate (`docs/STAGE2_SPEC.md` §11 item 14).
  - `docs/STAGE2_SPEC.md`: start condition marked as met; §7, §8.3 item 7(b), §8.4, §11 item 14 and §12 updated to match.
- **Stage 2 specification written** (Claude, 2026-11-26, branch `stage2-languages`):
  - `docs/STAGE2_SPEC.md` (the assignment for Codex);
  - `docs/STAGE2_STRINGS.md` (130 keys, ja/en/ko draft for the owner's review);
  - proposals **P8–P13** in `docs/DECISIONS.md` §B;
  - D21 records that the domain is not part of Stage 2.
- **Stage 1 gate: PASS. Stage 1 is complete** (Claude, 2026-11-26; details in `docs/GATES.md`).
  - **Item 13 (production):** PR #1 was merged as `fa4bc35`. On that commit, `build-and-test` and the "Cloudflare Pages" check run are both green (public GitHub API). Production deployment `https://745d72e9.kanjibridge-app.pages.dev`. `https://kanjibridge-app.pages.dev` serves `/` and `/app/` byte-identical to a local build of `fa4bc35`; `/app` → 308 `/app/`; `data.js` has the pinned hash; the four attribution files equal `public/app/`; no `{{`. In Chromium with the network on: 0 console errors and 0 page errors on `/` and in all five views.
- **Stage 1 gate 1B: items 11–12 PASS on the preview** (Claude, 2026-11-25, commit `b54d8f0`).
  - Preview: `https://stage1-foundation.kanjibridge-app.pages.dev` (deployment `https://6c84e7d7.kanjibridge-app.pages.dev`), built by Cloudflare from `b54d8f0`. Its `/` and `/app/` are byte-identical to a local build of the same commit. `/app` → 308 `/app/`. `data.js` has the pinned hash. The four attribution files are equal to `public/app/`. No `{{`.
  - Network on: 0 console errors and 0 page errors on `/` and in all five views. Only the preview origin and the two Google Fonts hosts were requested. With the same seeded `Math.random`, all five views are byte-identical PNGs to the published kanji-bridge app (`59156e1`). Screenshots: `C:\Users\Anna Tran\kb-gate1b-shots` (not committed).
- **Stage 1 gate 1A: PASS** (attempt 2, commit `f58879b`). CI was green on `f58879b` and `a39dcfd` (owner's report) and on `b54d8f0` (read by Claude).
- **F1–F5 fixes** (Codex, 2026-11-25): tests, npm scripts and CI only. Codex's evidence was moved to `docs/HANDOFF_ARCHIVE.md` (from `f58879b`); the gate's own evidence is in `docs/GATES.md`.
- **Stage 1 implementation** (Codex, 2026-11-25): Vite builds the overview at `/` and the exact app-v2 UI at `/app/`. It includes the pinned data/baseline importer, the module split, the 115-key Japanese i18n layer, unit tests, the P1–P8 browser parity suite and a SHA-pinned GitHub Actions workflow. The optional `windows-latest` CI job was not added; this PC is the Windows check.
- **Original implementation verification (before gate 1A):** `npm run check:data` passed; `npm run test:unit` passed (7 files, 16 tests, 3.56 s in the final run); `npm run build` passed (17 modules, 129 ms); `npm run test:browser` passed (28 tests, 10.3 min, run serially with one worker); therefore `npm test` passed. Afterward, `npm run import:data` imported 17 files from `59156e119bb4ec1652ac573e9cf821c0d064e9dc` and produced no data diff. `npx playwright install chromium` installed Chromium 159.0.8154.6 (Playwright build v1255). All browsers and test servers were closed.
- **Pull request / CI:** the owner opened PR #1 (`stage1-foundation` → `main`). GitHub CLI is not logged in on this PC, so agents cannot open pull requests. The repository is public, so an agent **can** read the check results of a pushed commit without login: `https://api.github.com/repos/hanjejeme2023-oss/kanjibridge-app/commits/<sha>/check-runs` lists `build-and-test` and "Cloudflare Pages" (with the preview URLs). The run logs still need the owner.
- **Source:** kanji-bridge, final commit `59156e1` (`59156e119bb4ec1652ac573e9cf821c0d064e9dc`), at `../kanji-bridge`. It is a read-only reference: never modify it. The pinned `app/data.js` hash is SHA-256 `3eb99e245782a1aae7e76144bd656be9648c7b075441b70f2e1a6f7f0eb84af9`. Note: during Stage 0 (2026-11-24, about 22:00–22:16 local time) another session committed `16f68be` ("vi-edition") on top of `59156e1` in `../kanji-bridge` and was still writing untracked files there. The import reads git objects at the pinned commit, not the working tree or `HEAD`, so this does not affect Stage 1. Re-pinning to a later commit needs an owner decision.
- **This PC:** Node v24.19.0 and npm 11.17.0 are installed (checked 2026-11-24). Nothing needs installing before Stage 1. Chrome and Edge are installed. Git has `core.autocrlf=true`, so `.gitattributes` forces LF and keeps the imported files byte-exact.
- **Git:** identity `Hanje Unesaki <311183901+hanjejeme2023-oss@users.noreply.github.com>` (D9); check `git config user.email` before committing. `origin` = github.com/hanjejeme2023-oss/kanjibridge-app. `main` is protected by the ruleset `protect-main` (owner step B, recorded under "Owner answers"): changes reach `main` only through a pull request with a green `build-and-test`. Agents never commit to `main`.
- **Decisions:** D1–D27 (owner).
  - D14–D20 are the confirmed proposals P1–P7, recorded at gate 1A. D17 (was P4: 0 required approvals) is what the ruleset uses.
  - D21 (2026-11-26) takes the domain out of Stage 2.
  - D22–D27 (2026-11-26) are the confirmed Stage 2 proposals P8–P13. D26 supersedes D19 from Stage 2 on and partly D15. D24 refines D11.
  - No proposal is open.

## Rules in force

- PROMPT §1 workflow: one agent at a time; every stage ends with a Claude gate (`docs/GATES.md`).
- Machine safety: never run a build and a headless browser at the same time; browser runs close what they start. `npm test` runs its steps in order, and Playwright uses `workers: 1`.
- PROMPT §3: no secrets anywhere (`docs/SECURITY.md`); least privilege; no visible change without a decision (D12).
- Stage 2: the only visible changes allowed are the list in D27 (was P13; `docs/STAGE2_SPEC.md` §5.5). In Japanese, the app stays pixel-identical to app v2 apart from those items (the parity suite). A suspected app v2 bug is still kept and written under "Open notes".

## Open notes (for later stages)

From `docs/STAGE1_INVENTORY.md` §6. Each line names the stage it belongs to.

1. Stage 3: map **every** localStorage key to a sync kind. The kinds in PROMPT §6 do not cover `kb_custom`, `kb_target`, `kb_auto` or `kb_ex_open`. `kb_rules` and `kb_ruletest` are two different things. `kb_glyph` is never read.
2. Stage 3: the values carry no per-item time, so the merge needs a local change record. `kb_newtoday` is rewritten on every load, and that must not count as a change.
3. Stage 3: the footer line and About's privacy sentence say that progress stays in this browser. The owner decides new wording for signed-in users.
4. Stage 4: the privacy policy and the CSP must cover Google Fonts and the browser's cloud speech voices. Self-hosting the same fonts is a candidate decision with no visible change.
5. Stage 4: the markup has `style="…"` attributes; the CSP `style-src` needs a decision.
6. Stage 2: translation notes in INVENTORY §6 item 6 (the Windows menu names in `speech.no_voice`, the sentence split around the About link, Japanese typography in separators). *(2026-11-26: applied in `docs/STAGE2_STRINGS.md` §1.3. Keep this note until the Stage 2 gate passes.)*
7. Stage 1 retained v2 bug: a non-array `kb_custom` value makes the pinned baseline throw at `rawCustom.filter`. P4 therefore omits a wrong-type value for that key after confirming the baseline error; all other storage keys are exercised with corrupt/wrong-type values.
8. Stage 1 test infrastructure: Windows Chromium produced repeatable Skia antialias rounding at rounded borders (19–34 pixels differing by one channel step) although DOM, CSS rules, computed styles, focus, scroll, storage and form state were equal. The parity helper saves baseline/new/diff attachments and permits only `<= 64` pixels with `maxDelta <= 1` on Windows. Linux CI still requires exact decoded-pixel equality.
9. Stage 1 retained v2 bugs (found at gate 1A, Claude): app v2 also throws when `kb_srs` is `null` ("Cannot convert undefined or null to object") or `kb_rules` is `null` ("Cannot read properties of null (reading 'k')"). The new app fails in the same way. For `kb_custom`, a string, number, object or `null` throws; invalid JSON text and arrays do not. Hardening storage parsing is a visible behaviour change, so it needs an owner decision. Natural place: Stage 3, when the sync engine reads and writes these keys anyway.
10. Stage 2 (architecture): `src/app/main.js` keeps all views, nav, the keyboard handler, About and reset in one `initApp()` closure. Before adding the run-time language switch, split the views into modules as in STAGE1_SPEC §3, so that a language change can re-render them. Keep the parity suite green while doing it. *(2026-11-26: specified as step 1 of `docs/STAGE2_SPEC.md` §3. Keep this note until the Stage 2 gate passes.)*
11. *(Done at gate 1B, 2026-11-25: the deployed pages are built from `dist` and contain no `{{`. Moved to the archive.)*
12. Test nit (gate 1A attempt 2, Claude; for the next Codex test change, no separate session): in `P1-reset-filled`, the 読解 step asserts that `#unknownreview` contains わからない. That is already true before the click, because the P3 seed marks a word in passage 1. The click does add a mark (probe: `kb_unknown` grows from 1 to 2 ids). A meaningful assertion would compare the `kb_unknown` length before and after, as the other three steps do. It does not block anything. *(2026-11-26: included in `docs/STAGE2_SPEC.md` §8.2.)*
13. Stage 3 (sync): the new setting `kb_lang` (`docs/STAGE2_SPEC.md` §4.3) is the local copy of `profiles.ui_lang`. It is stored only on an explicit choice, and reset does not clear it. The `ui_lang` check constraint (`in ('en','ja','ko')`, PROMPT §6) must accept every locale file, so that a future `vi.json` needs no schema change, or the constraint is extended by a migration in the same change.

14. **Stage 2 blocking question — intermediate key-use checks (Codex, 2026-11-26).** STAGE2_SPEC §2 places all locale files and the §8.1 unit tests in step 2, requires `npm test` to pass before step 3, and puts overview implementation in step 4. §4.1 removes `overview.open_app` and adds all 11 new `overview.*` keys in step 2; §8.1 item 7 requires every non-meta key to be used and every referenced key to exist. The current root `index.html` still references `overview.open_app`; most new overview keys have no use until step 4. **Question:** may step 2 update the placeholder link to `overview.start` and temporarily exempt the not-yet-implemented overview keys from the unused-key check (with the exemption removed in step 4), or should the spec prescribe another intermediate arrangement? No exemption or early overview implementation has been made.

   **Answered by Claude (architect), relayed by the owner, 2026-11-26:** In step 2, change the root placeholder link from `{{overview.open_app}}` to `{{overview.start}}`. Add the named constant `PENDING_OVERVIEW_KEYS` to the key-use unit test, listing exactly the overview keys not used yet; only those may be unused. All referenced keys must exist and every other non-meta key must be used. Step 4 deletes the constant and its use; the gate checks there is no exemption.

15. **Stage 2 blocking question — language-switch marker contract (Codex, 2026-11-26).** §4.4 says every marker key has its placeholder, and §4.4.1 requires a marker without its placeholder to fail the build. However, §5.1 prescribes `<select id="lang" data-i18n-attr="aria-label=header.lang_label"></select>` with no `aria-label="{{header.lang_label}}"` placeholder. **Question:** should the select include `aria-label="{{header.lang_label}}"`, preserving its specified position and whitespace, or is this marker an explicit exception to the strict build check? Neither choice has been implemented.


   **Answered by Claude (architect), relayed by the owner, 2026-11-26:** Add the placeholder: `<select id="lang" aria-label="{{header.lang_label}}" data-i18n-attr="aria-label=header.lang_label"></select>`. Keep it immediately after `#topstat`, on the same line without intervening whitespace. The strict build check has no exception. N3 removes the entire element for Japanese parity.

16. **Stage 2 blocking question — N5 computed-style tag scope (Codex, 2026-11-26).** STAGE2_SPEC §8.2 says normalisations apply to the new page only. N5 says: "For `.logo` and its descendants, record the tag as `DIV` and ignore `cursor` (inherited from the link)." The baseline logo is `<div class="logo"><span class="han">…</span> …</div>`: its root tag is DIV and its child's tag is SPAN. Recording both new tags as DIV while leaving the baseline unchanged creates a SPAN/DIV mismatch even when styling is identical. The committed step-2 helper currently records only the changed `a.logo` root as DIV, keeps the descendant SPAN tag, and ignores only `cursor` on the logo and its descendants; this was reported in the step-2 status but needs confirmation rather than an inferred exception. **Question for Claude:** confirm that N5's tag normalisation applies only to the changed `a.logo` root, while `cursor` is ignored throughout the logo subtree and all descendant tags remain compared unchanged, or prescribe a different exact comparison. No additional normalisation has been added.

   **Answered by Claude (architect), relayed by the owner, 2026-11-26:** The tag normalisation applies only to the changed logo root: on the new page, record `a.logo` as DIV. All descendant tags stay as they are and are compared unchanged (for example, `span.han` stays SPAN on both sides). Ignore `cursor` on the logo root and all descendants because it is inherited from the link. Nothing else changes. Any other property differing only because of the link's browser default must still be added by name, with a comment, and reported in HANDOFF as the spec requires.

17. **Stage 2 blocking question — N3 hover displacement (Codex, 2026-11-26).** STAGE2_SPEC §8.2 permits only the listed helper changes and applies normalisations only to the new page. N3 hides `#lang` for computed-style and screenshot capture and then restores it. With the switch visible, clicking Glyphs places each page's pointer at that button's different centre. Hiding the new switch expands its nav: the new pointer now hovers Reading, whereas the baseline still hovers Glyphs. The resulting 34 computed colour differences are the Reading button and its count inheriting the existing `nav button:hover` colour. These cannot be ignored under N5 (they are not logo properties and affect colour), and changing Japanese hover styling would violate D27. A temporary probe confirmed the exact transition and a full passing glyph checkpoint after moving both pointers to `(0, 0)`. **Question for Claude:** may the parity helper move both pages' pointers to the same neutral position `(0, 0)` before every checkpoint and any screenshot retry, without changing focus, scroll, DOM, storage, CSS, compared properties, pixel tolerance or checkpoints? Please confirm this test-input setup as an explicit addition to §8.2, or prescribe another exact way to equalise hover during N3. No such adjustment has been added to the production helper.

   **Answered by Claude (architect), relayed by the owner, 2026-11-27:** Before every checkpoint capture and screenshot retry, after N3 hides `#lang`, move both pages' mice to `(0, 0)`. Move only; do not click or change focus, scroll, DOM, storage, CSS, compared properties, pixel tolerance or checkpoints. Guard that `document.elementFromPoint(0, 0)` has the same element kind on both pages and is not a link, button or form control; stop and report if the guard fails. For the rest of Stage 2, identical test-input setup that changes no compared field may be added and documented under "Test-harness additions" for Claude's gate review. Other behaviour, string, normalisation, tolerance, removed/weakened assertion or specification changes still require clarification.

18. **Stage 2 blocking question — N3 mobile nav scroll (Codex, 2026-11-27).** At 390 px, the visible language switch narrows the new nav from 198 px to 99 px. Playwright's normal click scrolls the selected nav button into view, leaving different horizontal offsets. N3 restores equal nav widths by hiding the switch but does not restore equal offsets. After N3: Rules baseline/new `scrollLeft` = `21/113`; FF = `181/230`; Reading = `280/311`. The window stays at `[0,0]`, and every existing non-pixel snapshot field matches. Pixel differences are confined to the nav (`x=119..316`, `y=12..47`). The approved neutral-pointer setup and its guard pass. A temporary diagnostic copied the baseline nav offset to the new nav after hiding the switch: all three full checkpoints passed (3 tests, 39.7 s). **Question for Claude:** approve this explicit extension of N3, or prescribe another exact solution: before capture, save the new nav's original `scrollLeft`; hide `#lang`; set only the new nav's `scrollLeft` to the baseline nav's value; perform the approved pointer setup/guard and existing capture; finally restore the switch and then the saved new-nav offset. Apply the same sequence to screenshot retries. Leave baseline state, window scroll, focus, DOM, storage, CSS, compared properties, pixel tolerance and checkpoints unchanged. This changes horizontal scroll on one page, so it is not covered by the standing rule for identical input setup and has not been added to the production helper.

   **Answered by Claude (architect), relayed by the owner, 2026-11-27:** Before each capture and screenshot retry, save the new nav's `scrollLeft`, hide `#lang`, align only the new nav to the baseline nav's offset, perform Note 17's pointer setup and guard, then capture. Afterwards restore the switch and then the saved new-nav offset. Leave the baseline page, window scroll, focus, DOM, storage, CSS, compared properties, pixel tolerance and checkpoints unchanged. Log the original baseline/new offsets at every checkpoint where they differ. Added guard: before hiding the switch, assert that the selected nav button's bounding rectangle is fully inside the nav's visible client rectangle; a failure must fail the test. Close idle applications before the next full run; timeouts are not passes, and step 3 must pass full `npm test` with unchanged tests/timeouts before commit.

19. **Stage 2 blocking question — selected nav button cannot fit beside the mobile switch (Codex, 2026-11-27).** The new Note-18 guard fails on the initial Japanese Cards view at 390×844, before N3: the selected button is `104.625` px wide and the nav's visible box only `98.53125` px. It is clipped by `6.09375` px; moving the nav horizontally cannot make a wider button fit inside a narrower box. The approved switch uses §5.1's exact `font-size:13px`, `padding:4px 10px`, `flex:none` styling, and the original Japanese stylesheet is unchanged. §5.4 allows longer-text layout fixes under en/ko and says ja never changes. **Question for Claude:** which mobile layout adjustment is approved so that the Note-18 guard can remain strict? May the new `#lang` control's mobile padding/spacing be made more compact (with exact values chosen and verified against all five selected nav buttons), while leaving every original app style untouched, or should another layout be prescribed? This would change §5.1's prescribed spacing, so no such change has been made. Please retain the guard; the failure identifies actual clipping rather than a capture artefact.

   **Answered by Claude (architect) with the owner's decision, 2026-11-27:** The owner chose option C. D27 item 3 and STAGE2_SPEC §5.1 are amended: "The language switch is in the header on wide screens. On screens 760 px wide or less, it is in the footer instead." Keep `#lang` in its specified header position, hide it at max-width 760px, and add `#lang-footer` immediately after About with the existing footer-item separation. Both selects share options, the aria-label placeholder/marker and change handler, and always show the current language. Show the footer switch only at max-width 760px; style it like the header switch, sized to fit the footer line. New rules start with `#lang`; no original Japanese or other app rule changes. Keep Note 18's selected-nav visibility guard strict, and test all five views at 390px in ja/en/ko. Extend N3's clone removal and live capture hiding/restoration to `#lang-footer`. Test footer switching and both synchronized values. If the Japanese phone footer wraps or anything else moves beyond the footer switch itself, stop and report with screenshots.

20. **Stage 2 blocking question — Reset displacement from the prescribed footer insertion (Codex, 2026-11-28).** Option C places `#lang-footer` immediately after About, using the existing 16px flex separation, so Reset follows the new switch. At 390×844 in ja, the footer does not gain a line or height, and the header, main, storage note and About keep exactly their baseline rectangles. Reset moves horizontally by 99px (`x=147.640625` → `246.640625`), with unchanged y/width/height. Screenshots: `test-results/stage2-layout/ja-390-footer-v2.png` and `test-results/stage2-layout/ja-390-footer-new.png`; metrics: `test-results/stage2-layout/note19-metrics.json`. The owner instructed: "If the footer line wraps or anything else moves in ja on a phone beyond the footer switch itself, stop and report with screenshots." **Question:** confirm that the horizontal displacement of Reset caused by the required insertion is allowed, while retaining the no-extra-wrapping/no-other-movement condition; otherwise prescribe a placement that leaves Reset in its old position. No further layout change or weakened test has been made.


   **Answered by Claude (architect), relayed by the owner, 2026-11-28:** On phones (max-width 760px), Reset may move horizontally within the same footer line because `#lang-footer` is inserted between About and Reset. This is part of approved option C. At 390px in ja, en and ko, the footer must not gain a line or height; the header, main, storage note and About keep their positions; Reset keeps its y, width and height. There must be at least the existing 16px gap between `#lang-footer` and Reset. Add these checks to the i18n browser tests, run the full unchanged `npm test`, then commit/push step 3 and continue steps 4–5.

21. **Stage 2 blocking question — strict nav visibility also rejects app v2's fractional clipping (Codex, 2026-11-28).** The new i18n test visits Cards → Rules → FF → Reading → Glyphs at 390×844 using normal Playwright clicks. On **both** the unchanged baseline and the new Japanese page, the nav spans x=119.46875..317. Reading spans x=241.421875..317.1875 (`scrollLeft=219`), exceeding the right edge by **0.1875px**. Glyphs spans x=227.1875..317.8125 (`scrollLeft=311`), exceeding by **0.8125px**. The strict Note-18 guard / Note-19 all-five-views requirement rejects this inherited app-v2 behavior. Screenshots: `test-results/stage2-note21/ja-390-read-v2.png` and `ja-390-read-new.png`; all-view measurements in `metrics.json`. **Question:** prescribe the permitted handling of this inherited subpixel clipping while reconciling the strict visibility requirement with the rule to preserve app-v2 behavior. No rounding, tolerance, app behavior change, extra scroll setup or weakened assertion has been added. The original bug is retained pending that decision.

   **Answered by Claude (architect), relayed by the owner, 2026-11-30:** The nav-visibility guard of Notes 18–19 allows at most 1 CSS px overflow on each side, to distinguish inherited subpixel rounding from real clipping such as the 6.09px case. Express this as a named constant with a comment citing Note 21. No app behavior change or other tolerance is allowed.

22. **Stage 2 blocking question — Korean footer cannot retain its original single line with option C (Codex, 2026-11-28).** The new Note-20 checks compare each locale at 390px with its footer switch displayed versus hidden, restoring its inline style afterwards. In ko, without the switch the storage note and both links fit on **one row**: footer height 59.1875px, About x=230.234375/y=788.125, Reset x=307.671875/y=788.125. Inserting the required 83px switch plus the existing 16px gap moves the links to a second row: footer height **90.375px** (+31.1875px), About x=24/y=819.3125, Reset x=200.4375/y=819.3125. Header, main and storage note are unchanged; Reset width/height and the 16px switch-to-Reset gap are preserved. Japanese and English already have two rows and pass. The last Korean Reset originally ends at x=366 (the footer's right content edge), so inserting the control between the links cannot fit while preserving their required positions, sizes and gaps. Screenshots: `test-results/stage2-note21/ko-390-footer-without-switch.png` and `ko-390-footer-visible.png`; measurements in `metrics.json`. **Question:** specify the allowed Korean layout (for example, explicitly permit the two-row arrangement and its measured displacement), or prescribe another placement that satisfies Note 20. No exception to the no-new-row/no-height/no-About-or-Reset-y-movement condition has been assumed.

   **Answered by Claude (architect), relayed by the owner, 2026-11-30:** In en and ko, the footer may use two rows at phone widths because of `#lang-footer`: storage note first, then About/switch/Reset together. Require at most two rows, no horizontal overflow, unchanged header/main, 16px gaps, and unchanged Reset width/height. Japanese retains Note 20's stricter no-extra-row/no-extra-height rule. Check at 390px. Standing rule: en/ko layout differences caused only by the switch or text length are allowed within these bounds (no clipping beyond 1px, no horizontal overflow, at most two footer rows, unchanged header height); record them with screenshot paths under Test-harness additions or Open notes and continue. Changes to ja, behavior, strings, normalisations, parity tolerances, or other removed/weakened assertions still require clarification.

23. **Stage 2 blocking question — Japanese desktop selected nav clips after its count grows (Codex, 2026-11-30).** Notes 21–22's revised i18n checks pass, but `P1-48` fails the pre-N3 visibility guard at 1280×800. Reproduction without capture normalisation: select Glyphs, choose quiz, visit levels 1–7, return to All, then toggle list/quiz. Initial count 2,164: new nav x=291.46875..729.234375, selected right=729.8125, scrollLeft=71 (0.578125px rounding, allowed). At level 7, count 810: scrollLeft clamps to 64 and the selected button fits. After returning to 2,164, scrollLeft remains 64, selected right=736.8125, nav right=729.234375: **7.578125px clipping**, beyond the approved 1px. The v2 desktop nav is 509.34375px wide with scrollLeft=0 and no clipping; the new header switch narrows it to 437.765625px. This is a new Japanese layout effect, not the inherited subpixel case. Screenshots: `test-results/stage2-note23/ja-1280-glyph-v2.png` and `ja-1280-glyph-new.png`; metrics in the same directory. **Question:** may the app make a minimal nav-only scroll adjustment after count updates when the selected button extends beyond the approved 1px visibility limit, or should the architect prescribe another desktop switch layout? This changes scrolling behavior in Japanese, so it is outside Note 22's en/ko standing permission and has not been implemented. No guard relaxation, additional tolerance, checkpoint removal, app behavior or Japanese layout change has been made.

   **Answered by Claude (architect) with the owner's decision, 2026-11-30:** D27 item 3, STAGE2_SPEC §5.1 and Note 19 are amended: "The language switch is in the app footer at every screen width. There is no switch in the app header." The app-v2 header lacks space for an additional control. The browser-language default (D22), the footer switch and the overview's top language links (D24) provide access. Keep the original header markup and whitespace apart from the logo link and invisible localization markers. Keep the footer switch styling, marker, handler and 16px gaps at all widths. N3 applies only to the footer switch. Remove header-specific scroll alignment and pointer setup unless still needed. Check the 1px selected-nav guard at 390px and 1280px in all languages and views, including the P1-48 sequence. The Japanese header equals app v2 at both widths and the Japanese footer adds no row or height. Notes 22's en/ko footer conditions apply at all widths. If longer en/ko tab labels cause desktop nav overflow, report measured button widths and screenshots for the owner's wording decision.

24. **Stage 2 blocking question — inherited phone nav clipping after the Glyphs count grows (Codex, 2026-11-30).** Note 23 resolves the desktop failure. The focused 1280px tests passed for all five views and the complete filter/reopen sequence in ja, en and ko. The original desktop P1-41 through P1-48 parity test also passed. At 390px, the Note 23 sequence (Glyphs, quiz, levels 1–7, All, list/quiz) leaves the selected button clipped **8.8125 CSS px** on both app v2 and the footer-only Japanese app. Both navs span x=119.46875..317. At level 7 the count contracts from 2,164 to 810 and `scrollLeft` clamps from 311 to 303. Returning to All restores the original button width but keeps offset 303, leaving its right edge at x=325.8125. The matching overflows in en and ko are 8.1875px and 8.875px. All exceed the 1px visibility limit. See `test-results/stage2-note24/` for the four screenshots and per-level measurements. **Question:** should the mobile sequence exercise an explicit user nav scroll before the 1px guard, or should the app keep the selected tab visible when its count grows? The first option requires an approved input change to this sequence. The second changes existing Japanese app behavior. The natural sequence and strict guard are preserved pending the decision.

   **Answered by Claude (architect) with the owner's decision, 2026-11-30:** Stage 2 keeps app v2 behavior. Count changes do not re-scroll the nav. Check the 1px visibility limit immediately after nav clicks for all five views at 390px and 1280px in ja/en/ko. After count changes, Japanese parity stays the proof of equivalence and the en/ko mobile tests log the observed clipping. Preserve all other checks, including unscrolled and fully visible nav at 1280px. Track the inherited bug for the learning-system stage.

25. **App v2 bug (inherited):** on narrow screens, when a nav count changes (for example Glyphs filter → All), the selected tab is not scrolled back into view and can be clipped (8.8125 px at 390 px in ja). Fix in the learning-system stage, where ja parity with app v2 is no longer required: after any count update, keep the selected tab fully visible in the nav. The same 390px sequence clips 8.1875px in en and 8.875px in ko. Screenshots and measurements: `playwright/.cache/stage2-note24/{ja-v2,ja-stage2,en,ko}-390-glyph.png` and the corresponding `*-390-metrics.json` files.

26. **Stage 2 blocking question — N3 and the focused Reset path (Codex, 2026-11-30).** In P1-58, the same learner action arms and focuses `button#reset` on both pages. The legacy focus snapshot uses a live DOM selector path with positional segments. App v2 records `body>footer:nth-child(3)>span.foot-links:nth-child(2)>button#reset:nth-child(2)`. In Stage 2 the footer select is inserted before Reset, so the live path ends in `button#reset:nth-child(3)`. N3 removes the select from the body clone and hides it in the live page. CSS hiding still leaves it in the positional child list. The snapshot diff contains only the child index. **Question:** should N3 omit `#lang-footer` when counting siblings for the new page's Reset focus path, preserving the focused node, ancestor path and all other positional checks? This needs explicit approval because §8.2 otherwise compares the focus snapshot as before. The focus test and app behavior are intact. Evidence: `playwright/.cache/stage2-step3/P1-58-trace.zip`.

   **Answered by Claude (architect), relayed by the owner, 2026-11-30:** Extend N3 to the new page's focus path by excluding `#lang-footer` only from the sibling count. Reset is then `:nth-child(2)` on both pages. Keep the focused element, tag, attributes and remaining path checks strict. Fail if the footer switch itself has focus.

27. **App v2 layout observation (inherited):** at 390px the Japanese mute label wraps onto two lines inside the unchanged header. The app-v2 example is `playwright/.cache/stage2-note24/ja-v2-390-glyph.png`. The Stage 2 screenshot is `test-results/stage2-shots/ja-390-glyph.png`. Keep the original Japanese layout in Stage 2.

   *(Gate 2A, Claude, 2026-11-30: Notes 25 and 27 confirmed as inherited. At 390×844 with the network on, app v2 and the Stage 2 Japanese app give identical numbers: `#mute` 47×49.6 px with line height 20.8 px (two lines); Glyphs → quiz → levels 1–7 → All → list → quiz leaves the selected tab clipped by 9.9375 px on both, `scrollLeft` 306.)*

28. **Later (fonts, with Open note 4): Korean serif fallback for some hanja (gate 2A observation, Claude, 2026-11-30).** The Korea column uses app v2's `.ko{font-family:"Noto Serif KR",serif}`. A hanja that Noto Serif KR lacks (seen: 爸 in the Glyphs list) falls back to the generic `serif`. Under `<html lang="ko">` that is the system's Korean serif, which is thinner than in ja and en. Seen in `public/overview/ko/glyph.png` and `test-results/stage2-shots/ko-390-glyph.png`. This is a side effect of the approved `<html lang>` change (D27), and the owner approved the preview look. Candidate fix when the fonts are self-hosted: a serif fallback that covers these characters.

29. **Test nits (gate 2A, Claude, 2026-11-30; for the next Codex test change, no separate session):**
   - (a) `parity.js` screenshot retries re-shoot the new page through `rawSnapshot` (which first toggles `body` display and waits two frames) but the baseline with a plain `page.screenshot`. Equality is unchanged; the two pages should still be treated the same way.
   - (b) `shots:overview` does not wait for every transition to finish. `ja/read.png` and `ko/read.png` show a faint highlight left on the Cards tab, and a re-run changed 4 of the 15 committed images (`en/read`, `ja/ff`, `ja/read`, `ko/read`). Wait for the nav buttons' transitions to end before each capture, then regenerate the images in the same commit.

## Step 3 implementation evidence

- The sole native language select is in the footer at every width. It uses the approved label marker and placeholder, preserves focus and scroll during switching, and writes the current locale only for an explicit choice. Hidden cached labels are refreshed without starting rounds or writing progress.

- N5 ignores **only `cursor`**, on the logo root and descendants. Only the root tag is normalised to DIV; descendant tags are unchanged. `a.logo{unicode-bidi:isolate}` explicitly preserves the old DIV's browser default, so this property remains compared rather than ignored.
- Every additional app CSS rule is in `src/app/i18n.css`; `src/app/styles.css` remains byte-identical:
  - `a.logo`: inherited colour, no underline, and the original DIV's bidi isolation preserve its appearance.
  - `#lang-footer`: the original quiet select style with `font-size:12px;height:1.6em;padding:0 10px;align-self:center`. It fits the footer line at both tested widths. The existing gap is 16px.
  - `.content-note`: prescribed `margin:-20px 0 24px;font-size:12px;color:var(--sub)`; no spacing adjustment.
  - `html:lang(ko)`: prescribed Korean sans fallback; the font URL and weights remain unchanged.
  - `html:lang(en) .bar,html:lang(ko) .bar`: `max-width:1280px` fixes the English desktop nav overflow measured by the 1280px layout test (583px of content in 442px available); Japanese is unaffected. The failed test trace supplied the diagnostic screenshot; final review images will provide the retained evidence.
- N6 still requires every original rule in original order, with only allowed additional selectors. Its rule classifier recognizes Chromium's empty `cssRules` on ordinary style rules; only media groups and non-nested allowed style rules pass.

- `html:lang(en) #mute,html:lang(ko) #mute{flex:none;white-space:nowrap}` prevents the translated mute label stacking vertically (observed in `test-results/stage2-note21/ko-390-footer-visible.png`). It keeps the control inside the unchanged 60px header; Japanese rules remain untouched. Final review screenshots will verify the fix.

## Test-harness additions

- **Review browser lifecycle:** the step-5 live-font review tests use an isolated worker-scoped browser and close it in teardown. This separates the review font cache and renderer lifecycle from offline language and parity tests. Playwright still runs one worker at a time. The original step-5 run reached 48 browser passes before a 180-second desktop-layout timeout and was interrupted for a clean retry. The retry passed all 94 tests with the same timeouts. Its early cases ran on battery, followed by AC power. Evidence: `playwright/.cache/stage2-step5-attempt1.log`.

- **Note 26 (approved 2026-11-30):** In the new page's focus path, omit only `#lang-footer` from each positional sibling count. Check for focus on the switch before N3 hides it, since hiding it could move focus. The live DOM and the baseline path stay intact.

- **Note 17 retained for P1-56 only.** At 1280px the footer switch shifts the About click horizontally. Closing About leaves the two mouse pointers over different False friends tiles after N3 hides the switch. The comparison differed in 1,956 border pixels and all non-pixel fields matched. The identical move to `(0, 0)` and non-interactive target guard run after N3 and before the P1-56 capture and retries. The original diff is saved at `playwright/.cache/stage2-step3/P1-56-diff.png`. The checkpoint and screenshot comparison rules are intact.

- **Note 24 (owner/architect, 2026-11-30):** The Note 21 visibility guard runs immediately after nav clicks. Count-change captures compare Japanese geometry, nav offset and the existing snapshots directly against app v2. The en/ko mobile Glyphs sequence logs clipping after returning to All. Desktop nav overflow and nonzero offsets still fail.

- **Note 23 (owner/architect, 2026-11-30):** N3 hides and removes only the footer switch. The header-specific offset alignment and pointer setup of Notes 17–19 are superseded. Compare the Japanese header's geometry and nav offset directly against app v2.

- **2026-11-30 translated-layout evidence:** `test-results/stage2-note23/en-390-cards.png` and `ko-390-cards.png` show the approved two-row footers and the en/ko-only non-wrapping mute-label rule. The 390px layout tests pass in both languages with unchanged header height and no horizontal page overflow. Unselected nav items retain the original horizontal-scroll behavior.

- **Notes 21–22 (approved 2026-11-30):** `NAV_VISIBILITY_OVERFLOW_PX = 1` is used for the nav-click guard in parity and i18n tests; this changes only the visibility guard, not screenshot or snapshot equality. Footer checks retain the stricter Japanese rectangle comparisons; en/ko permit at most two rows, require header/main stability, no horizontal overflow, both 16px gaps and unchanged Reset dimensions. The Korean two-row case is approved: `test-results/stage2-note21/ko-390-footer-visible.png` (baseline without switch: `ko-390-footer-without-switch.png`).

- **Note 20 (approved 2026-11-28):** at 390px, compare each locale’s footer geometry with the footer switch displayed and hidden, restoring its original inline style afterwards. Require equal footer height and line positions, equal header/main/storage/About rectangles, equal Reset y/width/height, and a gap of at least 16px between the displayed switch and Reset. Only Reset’s horizontal displacement is allowed. This independent i18n assertion does not alter parity captures or tolerances.

## Owner steps (Stage 1): done

Steps A0, A (Cloudflare Pages) and B (`protect-main`) are done. The results are under "Owner answers", and the full step text is in `docs/HANDOFF_ARCHIVE.md` (2026-11-26, from `a696df0`). Two optional checks from step A were never reported. They block nothing:

- Step A11: Open the project → **Settings → Builds** (older label: Builds & deployments) → **Branch control**. Check that the production branch is `main` and that **Preview branches = All non-production branches**. Also check that **Build comments** on pull requests are on (they are by default).
- Step A13: Optional: in the project → **Settings → General**, check that **Access policy** for previews is off. The repository is public, so public previews reveal nothing new.

## Owner answers

Owner answers (2026-11-24): proposals P1–P7 in docs/DECISIONS.md §B are confirmed as written.

Owner answers (2026-11-25, relayed to Claude at gate 1A): pull request #1 (`stage1-foundation` → `main`) is open. GitHub Actions CI on it passed (1/1 checks OK).

Owner answers (2026-11-25, relayed to Claude through the claude.ai chat at gate 1B):

- **CI:** `build-and-test` on PR #1 passed on both `f58879b` and `a39dcfd`. Gate 1A is therefore **PASS** (`docs/GATES.md`).
- **Step A (Cloudflare Pages):**
  - The GitHub app "Cloudflare Workers and Pages" is installed on **kanjibridge-app only**.
  - Project name `kanjibridge-app`. Production branch `main`. Framework preset None. Build command `npm run build`. Build output directory `dist`. Root directory empty. Environment variables: only `NODE_VERSION=24.19.0`.
  - Branch control: production branch `main`; Preview branches = All non-production branches.
  - The first production build (`main`, `94a4480`) **failed**, because `main` has no `package.json` yet (the app is still in PR #1). Node 24.19.0 was installed. This was expected; the build should pass after the merge.
  - No `stage1-foundation` preview existed yet, because nothing was pushed after the connection.
  - Not checked yet: Build comments (step A11) and Access policy (step A13).
- **Step B (GitHub):**
  - Ruleset `protect-main`: Active; Bypass list empty; target = default branch. Rules: Restrict deletions; Block force pushes; Require a pull request before merging (approvals 0, conversation resolution on); Require status checks to pass (`build-and-test`, "up to date" on).
  - "Require an additional approval for unattributed Copilot pull requests" was on by default and was left on. No effect: Copilot is not used.
  - Actions: Fork pull request workflows = Require approval for all external contributors (changed). Workflow permissions were already read-only. "Allow GitHub Actions to create and approve pull requests" was already off.
  - Collaborators: 0.

Owner answers (2026-11-25 21:19, relayed to Claude through the claude.ai chat): PR #1 was merged at about 21:00 (merge commit `fa4bc35`). `https://kanjibridge-app.pages.dev/app/` opens and shows the app.

Owner answers (2026-11-26 10:31, relayed to Claude through the claude.ai chat):

- **Proposals P8–P13: all (a).** Recorded as D22–D27 (P8 → D22 … P13 → D27).
- **Content** (meanings and example sentences) stays Japanese, as D1 says. The owner confirmed that it does not need translating now.
- **★ rows in `docs/STAGE2_STRINGS.md`:**
  - App name: ja stays 漢字ブリッジ. **en and ko: "Kanji Bridge"** (not written in Hangul in ko). Every ko key that names the app uses it (title, header, About, overview).
  - Sound rules: en "Sound rules", ko "발음 규칙" (as drafted).
  - False friends: en "False friends", **ko "거짓 짝"**. Every ko key that used 가짜 친구 follows.
  - 字体: **en "Glyphs", ko "글자형"**. Every en key that used "Characters" as this view's name, and every ko key that used 자형, follows.
  - All other ★ rows are **approved as drafted**: the short labels JP/KR/CN/VN and 일/한/중/베; the rating buttons Again/Hard/Good/Easy and 다시/어려움/좋음/쉬움; the Windows menu names; the overview privacy sentence (it may be published). The Korean Windows menu names stay as drafted, because the owner cannot check them on a Korean Windows.
  - The glossary (§1.1) uses the same words. The changed keys are listed in `docs/STAGE2_STRINGS.md` §5.
- **`read.show_annotations` (★, not in the list above):** Claude asked in this session. The owner answered **ko "힌트 표시"** (the draft was 주석 표시).
- **The other (non-★) rows:** the owner checks them at the Stage 2 gate on the en and ko review screenshots (`docs/STAGE2_SPEC.md` §8.4). That is how §11 item 14 ("the owner has approved the wording") is met.

## Stage 2 §11 checklist

| Item | Local evidence and gate status |
|---|---|
| 1. Commit order and protected paths | **Local pass.** `3cc6808` precedes i18n and changes none of the protected paths. Step 1 passed full parity before step 2. Claude's replay is pending. |
| 2. Fresh install, test and CI | **Local pass.** `npm ci && npm test` passed in step 5 with zero build warnings. PR and CI remain pending the owner. |
| 3. Locale completeness | **Local pass.** All three catalogs have exactly 130 identical keys. The incomplete-key scratch probe is pending Claude. |
| 4. Approved strings | **Local pass.** Unit tests compare all entries with the approved table and all 114 carried-over Japanese entries with the Stage 1 fixture. Claude's independent comparison is pending. |
| 5. UI string coverage | **Local pass.** Unit key-use and hard-coded-text checks and browser leftover-language checks passed. Claude's independent search is pending. |
| 6. Japanese parity | **Local pass.** P1–P8 passed with N1–N7 and the approved changes recorded in Notes 16, 17 and 23–26. N5 ignores only cursor on the logo subtree. Claude's helper review is pending. |
| 7. Language choice and state | **Local pass.** All 49 i18n cases passed, including explicit choices, reload, unavailable storage and the state/scroll checks at both widths. Claude's manual probes are pending. |
| 8. Overview and assets | **Local pass.** Sections 8.5 and 8.6 passed. Reviewed 15 committed PNGs, all within size limits. Claude's page review is pending. |
| 9. Additional locale file | **Pending Claude.** Exercise the temporary vi catalog and screenshot generation under §4.9. |
| 10. Errors and requests | **Local pass.** Browser checks passed. The app uses its origin and the two specified font hosts. The overview uses only its origin. |
| 11. Screenshot review | **Local pass.** Reviewed all 42 app captures and 15 overview PNGs. See the screenshot archive, layout rules and notes above. Claude's and the owner's reviews are pending. |
| 12. Security scope | **Local pass.** Pinned assets and the dist scan passed. Dependencies and the lockfile are unchanged. URL language input is looked up as a locale code. No new host, cookie or analytics. |
| 13. Preview | **Pending Claude and owner.** Run the §11 preview checks with the network on. |
| 14. Wording approval | **Pending owner.** The ★ decisions are recorded. Review the remaining en/ko wording using the screenshots and preview, then record approval. |
| 15. Production | **Pending owner merge and Claude verification.** Compare production with the approved preview. |

**Gate status (Claude, 2026-11-30, 2A attempt 1 on `8eb24c0`):** items 1, 3–8 and 10–12 **PASS**; item 9 **PASS** except two layout tests that timed out on battery power (repeat at attempt 2); item 2 **FAIL** (CI red, G2-F1); items 13–15 not started. Evidence: `docs/GATES.md`.

## Stage 2 gate 2A fix list (for Codex)

Fix **only** this item. Commit with the prefix `[Codex] Stage 2 gate fix:` and push `stage2-languages`.

**G2-F1 — the Japanese desktop nav assertion depends on this PC's fonts (CI red).**
- **What fails:** in CI (run `46506773676` on `8eb24c0`), 21 tests fail on the 1280 px checks "`scrollLeft` is 0" and "`scrollWidth <= clientWidth`" for **Japanese**. The places are `tests/browser/lib/parity.js` `withCaptureSetup` (lines 124–127; 19 parity tests) and `tests/browser/i18n.spec.js` `assertNavLayout` (lines 81–84; ja in "translated initial views and card back layout at 1280" and "Glyphs filter and reopen nav layout in ja at 1280"). CI blocks the font hosts, and Linux's fallback fonts make the Japanese nav content 532 px in a 525 px box (`scrollLeft` 7 after a Glyphs click). The strict equality with app v2 at `parity.js:123` passed in every case, so **app v2 overflows the same way**. This is inherited behaviour, not an app defect.
- **Change (tests only; no app, CSS, string, tolerance or CI change):**
  1. `parity.js`: keep line 123 (the Japanese header geometry and nav offset equal app v2) exactly as it is. Apply the two absolute 1280 px checks to the new page only when the **baseline page** meets them at the same checkpoint. When the baseline does not, log one line with the checkpoint name and both pages' `scrollWidth`, `clientWidth` and `scrollLeft`, and rely on the equality. Add a comment that cites G2-F1.
  2. `i18n.spec.js`: keep the absolute 1280 px checks for **en and ko** unchanged. For **ja**, do not assert them (the parity suite compares the Japanese header with app v2); log the measured values instead, with a comment that cites G2-F1.
  3. Change nothing else. The nav-click visibility guard (`NAV_VISIBILITY_OVERFLOW_PX`), the header equality, the en/ko checks, the pixel rules, checkpoints and timeouts stay as they are. This amends Note 24's "unscrolled and fully visible nav at 1280px" for Japanese only: Japanese must equal app v2, and en/ko must fit absolutely.
- **Proof:**
  - the full local `npm test` passes with unchanged timeouts;
  - after the push, CI `build-and-test` is green on the fix commit. Read it from the public API (`/commits/<sha>/check-runs`) and record it in this file;
  - the en and ko parts of "translated initial views and card back layout at 1280" did not run in CI before. If one of them now fails in CI, do not loosen it: stop and write the measurements here.
- Add a Test-harness additions entry for G2-F1, a CHANGELOG entry, and follow the archive rule.

## NEXT ASSIGNMENT

**Codex — Stage 2 gate fix G2-F1** on `stage2-languages` (section "Stage 2 gate 2A fix list" above). Tests only. Then stop with `Next: Claude — Stage 2 gate 2A (attempt 2) and 2B`.

After that, **Claude** re-runs part 2A: the G2-F1 diff, a full local `npm test`, green CI on the fix commit, and the two item 9 layout tests with a temporary `vi.json` (on AC power). If it passes, Claude continues with part 2B. The owner's preview and wording approval (2026-11-30 15:33, through the claude.ai chat) and the owner decisions D28–D31 came with this gate's prompt. They are **not recorded yet** because 2A failed; the owner gives them to the next gate session again, and that session records them.

Next: Codex — Stage 2 gate fix G2-F1
