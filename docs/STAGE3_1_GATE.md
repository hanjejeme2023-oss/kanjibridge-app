# Stage 3.1 gate report: undo (↶) and Sound pairs

Independent gate review (Claude Code, fresh session, 2026-12-18). Commit reviewed: `9254e81` on `stage3-1` (baseline `95c640f`). Pull request: [#4](https://github.com/hanjejeme2023-oss/kanjibridge-app/pull/4), open, not merged. Nothing in the app, the tests or the strings was changed by this review; this file is the only addition.

## Verdict: PASS

No BLOCKER. One SHOULD-FIX (the keyboard shortcut still undoes where the button is greyed) and four NITs. CI is green. The owner may test the preview; the SHOULD-FIX is best fixed before the merge, but it does not lose or corrupt data.

## Items

| Item | Result | Evidence |
|---|---|---|
| a. Undo behaviour | PASS | `src/app/srs/undo.js:104-117` writes card, log, `kb_ffcard`, then history; `:152-170` restores the exact `p` array (or deletes the record), deletes a listening card only if this grade made it, removes the log row; `:57-60` and `:181` give the day rule (day taken at the click, `clickedAt`); `:119-131` Already know and Skip are steps; one key `kb_srs_undo` for Cards and Learn (`ff.js:104-120`); `srs/reset.js:10` clears it. After ↶ the answer side is shown (`cards.js:349-368`). Button is always rendered, greyed when empty (`cards.js:132`). 27 unit tests and 17 browser tests (`undo.spec.js`) pass, including reload, 04:00, Tokyo and New York, 42 undos across a month boundary. |
| b. Keyboard | PASS with SHOULD-FIX S1 | `keyboard.js:14-24`: a text input that has been typed in (`dataset.typed`, set at `cards.js:226`) keeps its own undo; `select`, `textarea` and contenteditable are never taken; Shift, Alt, repeat and IME are ignored; grading keys are still blocked in inputs (`keyboard.js:30`). Browser test types text, presses Ctrl+Z, and the text undo works. See S1 for the practice and Already-known screens. |
| c. Sound pairs writes nothing | PASS | `lib/pairs.js` imports only `diff.js`. `pairs.spec.js:208-222`: storage after a full round equals storage before plus `kb_pairs_dir`. Round: up to 20 studied words at random (`record[7] > 0` or in Already know), then the basic words in Vietnamese order (`lib/pairs.js:29-64`; the "reviewed" test is `record[7] > 0` at line 34). Colours per character and syllable, and `ruleTags` on the back (`views/pairs.js:84-110`). Speech only when `state.autoplay` is on (`views/pairs.js:138-145`). The round is a module variable, lost on reload. |
| d. D67 and D69 | PASS | `diff.js:9-30` splits at a second tone mark; unit test lists exactly the 18 changed pinyin strings and checks all others are unchanged. `cards.js:176-181` marks every syllable correct when `judge` says ok; browser tests for `beiou`, `pingan`, `keai`, and a wrong answer is still marked. |
| e. D68 and N13 parity | PASS | `tests/browser/lib/parity.js` diff read in full. Every change is limited to `#pairsmode` and `#pairsbox`, or is the `kb_srs_undo` key in N10 (spec §10). No other check was loosened. Note for the owner: the init-script observer hides the switch from the moment it exists on the new page for the whole parity suite, a little wider than "before measuring" in spec §10; D68 records this and it is needed for the pointer position (see HANDOFF Step 6). |
| f. i18n and aria | PASS with NIT N2 | 10 new keys in en, ja and ko match `docs/STAGE3_1_STRINGS.md` character for character (unit test, `PENDING_STAGE31_KEYS` is empty). No hard-coded UI text (source-text unit test passes). ↶ has `title` and `aria-label` (`undoButton.js:21-24`). The direction group has `aria-label` (`views/pairs.js:60`). The Rules / Sound pairs group has none (N2). |
| g. N6 (no new CSS) | PASS | No `.css` or `index.html` file changed. New elements use inline styles and the existing classes `.seg`, `.stage`, `.rate`, `.progress`. Parity N6 passes. |
| h. Repo hygiene | PASS | Grep of the whole diff for private names, gift, album, letter, e-mail, user-folder paths, tokens and keys: no matches. No stray files; `test-results/` is ignored and not tracked; `package.json`, `package-lock.json`, data and workflows are unchanged. |
| Local: unit tests | PASS | `npm run test:unit`: 26 files, 279 tests passed. |
| Local: build | PASS | `npm run build` succeeded. |
| Local: browser specs | PASS | `undo.spec.js`, `pairs.spec.js`, `parity.spec.js`: 53 passed in 4.9 min (ports 4450 and 4451, one worker). The full `npm test` was not run, by the instruction. |
| Local: screenshots | PASS with NIT N1 | Regenerated 36 pictures with `stage3-1-shots.spec.js` (the run of the other specs had cleared the folder). Looked at en 390 (undo active), ja 390 (pairs back), ko 390 (pairs front), ko 1280 (after ↶), ja 1280 (pairs end). Nothing overlaps or is cut off; the ↶ button sits under the progress bar and the word does not move. The app has no dark theme (no `prefers-color-scheme` anywhere), so "light and dark" is one case; the button uses the page variables `--paper`, `--ink`, `--line`. |
| CI | PASS | PR #4, `build-and-test` passed in 29 min 12 s (limit 45 min); Cloudflare Pages passed. The run was on `9254e81`. Stage 3 took about 22 min, so the new tests and setup add about 7 min against the 6 min browser budget of spec §9.2; the job total includes `npm ci` and the browser install, so this is probably within the budget, but it is close. |

## Findings

### BLOCKER

None.

### SHOULD-FIX

**S1. ⌘Z / Ctrl+Z still undoes in practice mode and on the Already-known screen, where the ↶ button is greyed.**
`src/app/keyboard.js:21` checks only `canUndo(Date.now())`; the button's rule `undoEnabled()` at `src/app/views/cards.js:132` also requires `state.screen` not to be `practice` or `lists`. Spec §4.6 says the button is disabled there. Reproduced in the built app: mark a card "Already know", open "Already known (1)", press ⌘Z. The button is disabled (`undoDisabledOnLists: true`), but the key undoes the step and leaves the list screen for the card front. In practice mode the same path (`performUndo`, `cards.js:349`) sets `state.screen='cards'` and `state.practice=null`, so a practice round ends. Fix: in `undoShortcut`, return false when `state.view==='cards'` and `state.screen` is `practice` or `lists`; add a keyboard case to the "greyed in practice" test (`undo.spec.js:98-107`).

### NIT

**N1. The "↶" in the "↶ Undone" tag renders as a tiny broken glyph** in the headless Chromium screenshots (en and ko, 1280; `src/app/ui/undoButton.js:36`). The string is as specified, so this is the font: some fonts have no ↶. Look at it on the owner's phone and PC on the preview; if it also breaks, draw the tag icon with the same inline SVG as the button (`UNDO_SVG`, `undoButton.js:5`) instead of the text character.

**N2. The "Rules | Sound pairs" switch has no accessible group name** (`src/app/views/pairs.js:210`, `<div class="seg" role="group">`). The buttons have text and `aria-pressed`. The approved strings contain no label for it, so adding one needs a new string and the owner's approval; at least `aria-label="${esc(t('pairs.title'))}"` would reuse an existing string.

**N3. `undoGrade` ignores a failed card write** (`src/app/srs/undo.js:161`): `putCard` and `deleteCard` return false when storage refuses, but only exceptions are caught, so the step is dropped and the log row removed while the card stays as graded. Very rare (storage full). Fix: return false (history removed, nothing more changed) when the return value is false.

**N4. HANDOFF build log still says "Open question" in the Step 5 paragraph** about typed answers without spaces (`docs/HANDOFF.md:36`); Open note 36 and the D69 paragraph say it is done. Fix: add "(done as D69)" to the Step 5 text so a later reader is not misled.

## What was not checked

The full `npm test` was not run here (instruction); CI ran it. Production and the Cloudflare preview were not opened by this review. The "mock screenshots" of the spec are not on this machine, so the match with them was judged from the spec text. The glyph problem in N1 depends on the device and must be looked at by the owner.

## Follow-up fixes (owner decision: fix before the merge, same PR #4)

Commit `ba9d04c` on `stage3-1`. Checked by the same reviewer; the changes touch only what the owner listed.

| Finding | Fix | Evidence |
|---|---|---|
| S1 | `undoAvailable(place)` in `src/app/views/cards.js` is now the one check: the ↶ button, the Learn button (`ff.js`) and the keyboard shortcut (`keyboard.js`, `undoShortcut`) all call it. Practice mode and the Already-known screen are covered; Learn has neither. | New browser test `undo.spec.js` "Ctrl+Z does nothing in practice and on the Already-known screen": on both screens Ctrl+Z leaves the card, the stored records, the log and `kb_srs_undo` unchanged, and the key works again on the completion screen. The test fails with the old shortcut check (checked by putting it back temporarily) and passes with the fix. |
| N1 | The "Undone" tag now draws the button's own SVG (12 px, `undoneTagHtml()` in `undoButton.js`) in Cards and Learn; the ↶ character is gone from the tag. | Browser tests check the SVG and that no `↶` character is in the text. Regenerated screenshot (ko 1280, after ↶): the arrow is clean and sits level with the text. |
| N2 | New key `pairs.mode_label` (ja モード, en Mode, ko 모드) is the `aria-label` of the Rules / Sound pairs switch. Added to `docs/STAGE3_1_STRINGS.md` (11 new keys, 186 in all) and to the string test. | `pairs.spec.js` checks the `aria-label`; the i18n unit test and `i18n.spec.js` pass. |
| N3 | `undoGrade` checks the result of the card write. If storage refuses it (or the listening-card removal), it warns with `console.warn`, puts the cache right, and `undo()` returns null with `kb_srs_undo` untouched. | New unit test in `undo.test.js`: history, cards and log are unchanged, one warning, and the next undo works. |
| N4 | The resolved "Open question" bullet is removed from the Step 5 text of `docs/HANDOFF.md` and moved verbatim to `docs/HANDOFF_ARCHIVE.md`. Open note 36 keeps the same text. | `git diff` of the two docs. |

### Results

| Check | Result |
|---|---|
| `npm run test:unit` | PASS: 26 files, 280 tests |
| `npm run build` | PASS |
| Browser specs `undo`, `pairs`, `parity`, `cards`, `i18n`, `stage3-1-shots` (ports 4450 and 4451, one worker) | PASS: 144 passed in 9.3 min |
| Full local `npm test` | not run (owner's instruction); CI ran it |
| CI, PR #4, commit `ba9d04c` | PASS: `build-and-test` 22 min 26 s, Cloudflare Pages passed |

Verdict stays **PASS**; no open SHOULD-FIX or NIT remains. The PR is not merged.
