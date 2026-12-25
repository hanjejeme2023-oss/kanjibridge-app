# CHANGELOG

One entry per session, newest first. Each entry gives the date, the author and what changed. User-visible changes refer to their decision in `docs/DECISIONS.md`.

## 2026-12-25 — Claude Code (builder) — Profile panel and phone layout (D119)

- The account button shows who is signed in and opens a profile: days in a row, answers, cards left, the last 7 days, words per language, and a button to go on studying. A failed login says so.
- On phones the tabs are at the bottom, the card settings are behind one button, and a card needs no scrolling to answer and grade. The computer layout of the study screens is unchanged.

## 2026-12-25 — Claude Code (builder) — Example fixes (D118)

- 125 more example sentences or translations on Vietnamese cards are corrected, with 9 word meanings. 6 more words carry the Vietnamese warning. The choices are AI judgements.

## 2026-12-24 — Claude Code (builder) — Sound-only words (D117)

- For words Japanese does not have, the answer side shows how each character's sound carries over.

## 2026-12-24 — Claude Code (builder) — Common words first (D113)

- New words are introduced in a more useful order: inside each level, the more common word comes first. What you have already studied does not change.
- The Cards toolbar shows how many days are left until the last new word at your daily number (D114).

## 2026-12-24 — Claude Code (builder) — Data corrections (D115)

- More Vietnamese false friends carry a warning (132 words), some old Japanese spellings are modern now, and 9 duplicate cards are no longer introduced. The warnings are AI judgements. A unit test checks the data.

## 2026-12-23 — Claude Code — highlight span fixes from gate 2 (S1–S3, D91/D92)

- 99 Japanese highlight entries changed: endings that translate a neighbouring source word (negation, can, must, want/try, please, too) are no longer highlighted, plus the S2/S3 single fixes. Exceptions are now 56 (was 55). Data only; no UI, order or parity change.
- Follow-up: `w10296:zh:card` cut to 忘れ (same as the other potential-style られ forms).

## 2026-12-23 — Claude Code (builder) — Wrapping selectors and ミュート (D112)

- The 読解 text picker and the 字体 filter have an even grey background with every item inside it; the picker's numbers line up in columns. ミュート no longer breaks onto two lines. Layout only.

## 2026-12-23 — Claude Code (builder) — Reset moves to the account menu (D111)

- 「記録をリセット」 is now in the top-right account menu (signed in and signed out), not at the page bottom; one press opens the confirmation.

## 2026-12-23 — Claude Code (builder) — PR #10 second gate fixes (D106–D110)

- G1: safety copies are removed only after a successful operation, never the one being restored.
- H1: each copy belongs to an account or to signed-out use; others cannot see, restore or evict it.
- The newest copy and the one with the most reviews are never removed automatically.
- H2: a reset is journaled; a page kill leaves the complete old or new records.
- H3: an import or restore too large for this version is refused before anything changes, with a Japanese message.
- SQL migration unchanged.

## 2026-12-23 — Claude Code (builder) — PR #10 owner decisions (D104/D105)

- 「記録をリセット」 now keeps a verified safety copy first, in a new confirmation dialog; restorable from 「置きかえ前の控え」.
- Dialogs that replace, reset or delete records start on キャンセル; Enter and Escape cancel.

## 2026-12-23 — Claude Code (builder) — PR #10 gate fixes (D96–D103)

- B1: a verified safety copy in IndexedDB before any replacement; new menu item 「置きかえ前の控え」 to export, restore and delete copies (D96, D102). The download is offered but no longer relied on.
- S1: other open tabs reload and cannot write (D99). S2: journaled replacement, repaired at next start, never pushed half-done (D98). S3: signed-in import syncs first or does not start (D97). S4: compact sync metadata, 20,000 reviews work signed in (D101). S5: unreadable cards are reported and kept (D100).
- SQL: keep direct writes until the first full import, then refuse them by trigger; no period without pushing (D103).
- The confirm button and texts changed accordingly; all Japanese only.

## 2026-12-23 — Claude Code — PR #10 handover

- Renumber the backup decisions to D93–D95 and label the backup parity normalisation N15, because PR #9 already uses D89–D92 and N14. No behaviour change.
- Write the owner's release order, old-tab behaviour and rollback steps into HANDOFF.

## 2026-12-23 — Claude Code — PR #9 gate fix: highlight spans and N14 (D91/D92)

- Re-annotated all 10,367 Japanese highlight positions and corrected 798 entries under the written span rules; exceptions are now 55 (was 23).
- Parity N14 now removes only the highlight mark and restores the original DOM exactly; new negative-control spec `tests/browser/parity-n14.spec.js`.

## 2026-12-22 — Claude Code — Japanese highlight and example-first new cards (D89–D92)

- New cards: words without their own card example are introduced last (vi 142, zh 986). Order inside both groups, introduced cards and schedules are unchanged.
- The Japanese example translation now highlights the part for the target word on cards and in the false-friend views: 10,344 of 10,367 examples; 23 exceptions are listed in `docs/JA_HIGHLIGHT_EXCEPTIONS.md`.
- The annotation is new data made by Claude in this repository; the pinned `data.js`, its manifest and its hash are unchanged.
- Parity gains one narrow normalisation (N14) for the new mark.

## 2026-12-22 — Codex — Backup export / import (D93–D95)

- Add Japanese backup export/import items to the top-right account menu, including while signed out. Download one checksummed, versioned JSON of exact Appendix A study/settings values and the opaque FSRS archive; exclude sessions, sync metadata, undo, diagnostics and recovery bookkeeping.
- Validate before confirmation; automatically download current records before full replacement. Commit local raw data, undo removal and durable sync intent with verified writes/rollback. Preserve exact SM-2 schedules. Signed-out import stays local and resets its previous sync baseline.
- Add generation-fenced SQL RPCs: atomic server replacement and stale-write rejection share a per-user lock and bind the request to the authenticated user. Other devices preserve displaced data (including unsynced reviews) in selectable local recovery copies, clear old pending state and adopt the new server generation without resurrecting old logs. Keep ordinary D77/D88 sync unchanged.
- Add executable local PostgreSQL/RLS tests, two-device races/retry/rollback coverage, Chrome and iPhone WebKit download/picker tests and responsive menu checks. Add a focused WebKit CI pass and update the owner-run dev RLS script. No full local `npm test`; no Supabase/Cloudflare/Google operation. The migration remains owner-applied; rollout/recovery instructions are in `docs/BACKUP.md`.
- Validation counts, the initial hidden-input parity mismatch, the resolved reload-readiness race and the machine disk-space interruption are recorded in HANDOFF. Existing learning-data, markup, style and pixel comparisons remain intact; only the new backup UI is normalized.

- CI follow-up: the old D71 helper counted the new backup-date selector as a language switch. Exclude only that exact selector, continue forbidding all other header/footer selectors, and check Japanese UI with actual recovery data. Targeted i18n/backup passes and the initial CI evidence are in HANDOFF.


## 2026-12-22 — Codex — Preserve study cards during sync (D88)

- Replace the incoming-data full-card reset with a toolbar/count/header refresh while a card is active. Keep the card, typed input/focus, answer, previews, undo/practice/False friends state and audio; defer target/day-boundary transitions until the learner finishes.
- Keep the just-finished answer in the progress count when a synced day boundary changes while its answer is open; an extended Chromium assertion failed at 0 before the follow-up.
- Include the D88 device-only diagnostic key in the new-key inventory and existing N10 exact-key storage list. CI exposed 22 parity-only diffs; the unchanged P6 rules case reproduced the extra key locally. Existing study/UI/pixel comparisons remain intact.
- Add repeated-pull Chromium regression coverage plus device-only `kb_debug_log`, a silent best-effort ring of 200 bounded-code diagnostic events that never enters sync. Add it to Appendix A. D87 failed-archive storage guarantees remain intact.
- Failed-before evidence: 3 unit cases and 1 Chromium regression. Final unit/build/browser results and the review handoff are in HANDOFF. No full local `npm test` or external-service administration.

## 2026-12-22 — Codex — Production status / card-reset assignment

- Record the owner's confirmation that Stage 3.3 (#6) and Stage 4 (#7) are in production since 2026-12-22: migration applied, owner-only membership, sign-ups OFF, Production=prod / Preview=dev connection values, and dev test users cleaned up.
- Mark the Stage 4 owner setup complete. Next: card-reset bug fix, backup export, then example-sentence translation highlighting. Historical gate/build records stay intact.

## 2026-12-22 — Codex — Stage 4 gate fixes

- Apply synced settings before daily rows and select the study day from validated persisted deck options. Restore cached daily rows after a settings-only pull so counts and base survive a dayStart change in either direction (D77/D80).
- Resume the completed last owner's baseline after sign-out and same-user sign-in. Union signed-out reviews with other-device reviews; keep first-use and different-user selection guards (D76/D77).
- Give parity a separate signed-out build with empty connection values, independent of local auth environment; comparisons and tolerances stay unchanged. Update the completed dev RLS and PR base status in the owner guide.
- New regressions failed before the fixes: 13 unit cases and 2 browser cases. Validation and re-gate instructions are in HANDOFF. The independent FAIL gate remains unchanged for a fresh-session re-gate #2.

## 2026-12-22 — Codex — Stage 4 merges main / D87

- Merged the completed Stage 3.3 main branch without rebasing. Preserved D87 archive-and-restart, verified raw rollback and the R1 corrupt/partial-store fix.
- Kept shared pure SM-2 replay and sync notifications. Removed the obsolete live legacy-copy inventory entry; the raw FSRS archive and its completion marker stay device-only.
- Added archive exclusion and shared replay regression checks. Updated the Stage 4 fixtures to explicitly identify live SM-2 data.

## 2026-12-21 — Codex — Stage 4

- Added optional Google sign-in, invite-only sync, account status/menu and first-use record selection in Japanese (D72–D78). Signed-out study stays local.
- Added the storage inventory, migration/RLS files and an owner-run dev RLS test. No database or service settings were changed.
- Added a durable outbox, offline retries, undo tombstones, inclusive cursors, daily counter merging and shared deterministic SM-2 replay (D77, D79–D86).
- Verified the fake backend in two browser contexts and the responsive screens. Added the remaining owner setup steps. Real dev RLS, OAuth and owner production acceptance remain pending.
## 2026-12-21 — Codex — Stage 3.3 re-gate R1

- Detect unversioned FSRS-era study values by key existence, including corrupt JSON, empty cards and practice-only progress. Archive exact raw strings and verify before resetting or setting completion flags (D87).
- Preserve fresh-store, v2-only migration, versioned SM-2, settings and failure/retry behavior. Add unit regressions for gate inputs A/B/C, fresh stores and each study key, plus a browser regression covering raw archive preservation through grading and reload without duplicate reviews. The requested regressions failed on the old code; validation results are in HANDOFF.
- Explicitly mark the populated/empty P2 glyph and P4-null parity fixtures as SM-2 so their intended live practice values remain available for the existing comparisons; an unversioned practice-only fixture is now an archive/restart input.

## 2026-12-21 — Codex — Stage 3.3 post-gate fixes

- D87 replaces FSRS conversion with verified device-only archive and empty SM-2 restart. Preserve all settings, existing SM-2 progress and live storage key names. Roll back failed updates and block grading/undo until reload succeeds, with the approved Japanese message.
- Remove active legacy FSRS export/conversion; retain SM-2 scheduling, deterministic fuzz, D85 revlogs and pure replay for Stage 4.
- Remove absolute home paths from the reference spec and extend the public-repository guard to every tracked text file, including Markdown and the guard itself. The reference is the gift-edition repository (sibling folder ../kanjibridge-vi-prep).
- Add archive, format, settings, rollback, retry and replay unit coverage and browser fixtures. Refresh old scheduler fixtures to explicit SM-2 format. Validation results are recorded in HANDOFF and PR #6.

- CI follow-up: narrow the Reset test to the live language card keys and explicitly keep both format/completion flags. The initial CI caught the older broad prefix assertion; all other 131 browser cases passed. The 7-case gate browser spec passes locally after the assertion update.

## 2026-12-21 — Codex — Stage 3.3

- Replaced FSRS with Anki v3 SM-2. The learner still picks one of four buttons. Added Japanese deck options, reset and a tag-only leech badge and count (D79–D82).
- Ordered reviews by due date with shuffled ties. Listening starts at a seven-day interval and mastery at 21 days. Fuzz repeats for the same card and review count (D83–D84).
- Backed up old cards, converted the log, replayed grades and cleared incompatible undo history once (D85–D86). Updated the owner export, tests and Stage 4 spec v2.

## 2026-12-21 — Codex — Stage 3.2

- Added agent instructions and the Claude Code import, brief v2, the Stage 4 spec and D70–D78.
- D71 makes the overview and learner UI Japanese only, including first paint. Removed language controls and kept the English and Korean catalogs frozen.
- Updated translation, layout, screenshot and parity tests. Kept English and Korean browser cases for later.

## 2026-12-18 — Claude Code (builder) — Stage 3.1 built: undo ↶ and Sound pairs

- Built on branch `stage3-1` from the final spec (D59–D67): undo engine (`src/app/srs/undo.js`, history `kb_srs_undo`) and the ↶ button with ⌘Z / Ctrl+Z in Cards and False friends Learn; Reset clears the history; typed-answer fix D67 (`syllables()` in `diff.js`); Sound pairs as a mode of the Sound rules tab (`src/app/views/pairs.js`, `src/app/lib/pairs.js`, `kb_pairs_dir`); 10 + 8 new strings in en/ja/ko.
- Tests: 27 undo unit tests, `diff`, `pairs` and strings unit tests (279 unit tests in all); browser: `undo.spec.js` (17), `pairs.spec.js` (11), review screenshots `stage3-1-shots.spec.js`. Parity: storage key `kb_srs_undo` in N10 and the switch normalisation N13; the test servers' ports can be set with `KB_PREVIEW_PORT` / `KB_BASELINE_PORT` (defaults unchanged).
- HANDOFF: build log with the builder's decisions, Open notes 36–37 (two questions for the owner). The full `npm test` passed (187 browser tests); the gate is still to do.

## 2026-12-16 — Claude — Stage 3.1 specification drafted

- Recorded the owner's decisions D55 (undo), D56 (Sound pairs), D57 ("Together" unchanged) and D58 (no merged review cards).
- New: `docs/STAGE3_1_SPEC.md` (draft, 8 questions for the owner) and `docs/STAGE3_1_STRINGS.md` (10 new keys, all ★). Trials in a throwaway clone: undo restores storage exactly (12 cases); 3,837 deck words have both readings and all align syllable by syllable; mock screenshots outside the repository.
- HANDOFF: status, Open notes 33–35, next assignment (old text moved to the archive). Docs only; no app code, test or package change. The full test suite was not run.

## 2026-12-02 — Claude — Stage 3 gate, round 2: PASS

- Independent re-check of `339d7c9`: `docs/STAGE3_GATE.md`, "Round 2" (checks A–G; no fix list). Full `npm test` twice, CI, own probes of G3-F1 to G3-F10 and D49–D53, an upgrade test with stores made on the production app, and the review screenshots. HANDOFF has the result, a new owner checklist in Japanese and the next assignment. Docs only; no app code or test changed.

## 2026-12-02 — Claude Code (builder) — Stage 3 gate fixes G3-F1 to G3-F10, D49–D53

- **Fixed:** odd saved data no longer stops the app (G3-F1); listening cards appear when the voices load late (G3-F2) and play on every showing (G3-F3); "Learn 10 words" always has words to show (G3-F4, D49); no grade is lost around 00:00 UTC (G3-F5); the Learn line shows the position (G3-F6, D50); a gap before "Space" on "Play again" (G3-F7).
- **Owner's answers:** "+5 new cards" always adds 5 for today (D51); practice includes listening cards (D52); the note about more reviews needs "+5" and over 20 new cards (D53). Recorded in `docs/DECISIONS.md`; spec updated.
- **Tests and docs:** full-page review screenshots (G3-F8), the storage-guard browser test and tests for every fix (G3-F9), no user-folder path in the repository (G3-F10; git history unchanged). The browser tests may take 10 minutes each on a PC; CI keeps 3.

## 2026-12-02 — Claude — Stage 3 gate, attempt 1: FAIL

- Independent check of `fb05b55`: `docs/STAGE3_GATE.md` (evidence for checks A–H, fix list G3-F1 to G3-F10, questions GQ1–GQ4). HANDOFF has the result, the owner test checklist in Japanese and the next assignment. Docs only; no app code or test changed.

## 2026-12-02 — Claude Code (builder) — Stage 3 step 9, QB1–QB3 (D46–D48)

- Recorded the owner's and architect's answers as D46 (parity normalisation N12 for the Together nav count), D47 ("Already know" uses no new-card place) and D48 (Learn keeps the batch-done screen). Spec §5.1, §5.5, §7.1, §13.2, §13.3, §14, §16, §17 updated. Full `npm test` passed (174 unit, 4 build checks, 127 browser). `STAGE3-BUILD-COMPLETE` written; the Stage 3 gate is next.

## 2026-12-02 — Claude Code (builder) — Stage 3 steps 4–8

- Migration and Reset (step 4), the Cards tab (step 5), listening cards and the listening setting (step 6), False friends Learn (step 7), the owner panel and the nav visibility fix of Open note 25 / D45 (step 8). Parity changes N8–N11 as in the spec. Two parity checks wait for the owner (QB3 in HANDOFF). Evidence is in HANDOFF, "Stage 3 build log".

## 2026-12-01 — Claude Code (builder) — Stage 3 build started

- The owner decided on 2026-12-01: because Codex usage is used up, Claude Code builds Stage 3 instead of Codex, this time only (unattended runner; commit prefix `[Claude Code build] Stage 3:`). A separate, fresh Claude Code session runs the gate.
- The owner approved the 8 ★ strings of D37 and D43 and the screenshots `skipped-list-*` and `listening-toggle-*` as drafted (2026-12-01 22:21); `docs/STAGE3_STRINGS.md` is fully approved.

## 2026-12-01 — Claude — Stage 3 specification final (D33–D45)

- Recorded the owner's answers ("all recommendations", with the architect's review) as D33–D45: Q5 = (b), a "Skipped today" section with Undo all day (D37); new Q11 = (b), a per-language "Listening cards: On / Off" setting (D43); P14–P19 accepted with a Stage 4 amendment to P15 (D44, Open note 32); the ja 1280 nav overflow fixed with the Note 25 method (D45). `docs/STAGE3_SPEC.md` final; `docs/STAGE3_STRINGS.md` approved except the 8 new ★ keys of D37 and D43, for the owner's check on two new mock screenshot sets. D45 and the settings-line fit measured in the scratch clone.

## 2026-12-01 — Claude — Stage 3 specification draft

- Measured and prototyped before writing (D32): ts-fsrs versions, licence and bundle size; FSRS intervals; box → FSRS migration; one-year load and storage simulation; header, button and answer-side room; word-order data; speech voices; false friends; Open note 25 (reproduced, fix prototyped). 102 mock screenshots outside the repo.
- Added `docs/STAGE3_DESIGN_NOTES.md` (SRS-1 … SRS-23), `docs/STAGE3_SPEC.md` (draft, questions Q1–Q10, proposals P14–P19) and `docs/STAGE3_STRINGS.md` (draft). No D-number added. Next: the owner answers.

## 2026-12-01 — Claude — Stage 2 item 15 PASS; Stage 3 started

- Stage 2 gate item 15 (production): CI green on the merge commit `5cb96b9`; production byte-identical to a local build of it; footer switch, `kb_lang` after reload and 0 console errors checked at 390/768/1280. Stage 2 is complete. Branch `stage3-learning` created. Open note 31 (build quirk when the clone folder is named `app`).

## 2026-11-30 — Claude — Stage 2 gate: 2A PASS (attempt 2), 2B items 13–14 PASS; D28–D32

- Gate 2A attempt 2 on `e896550`: G2-F1 and Note 29 verified with no weakened check; full local `npm ci && npm test` green (94 browser tests, 24.0 min); CI green on `991f77c` and `e896550`; item 9's layout tests pass with a temporary `vi.json`. 2B: the preview equals a local build of `e896550` with 0 errors; the owner approved the wording and the look. Item 15 follows the merge of PR #2.
- Recorded owner decisions D28–D32 (stage order, footer-only switch, inherited tab clipping fixed in Stage 3, footer layout, way of working). Renumbered the future stages in `PROMPT.md` and the Open notes (Stage 3 = learning system, 4 = sign-in and sync, 5 = launch). Added Open note 30 (known data problem). Repaired Open note 9, whose quoted error had status text pasted into it.

## 2026-11-30 — Codex — Stage 2 gate fix: G2-F1 and Note 29 complete

- Fix `991f77c`: baseline-conditional Japanese desktop bounds, unchanged strict en/ko checks, symmetric parity screenshot retries, and uniform overview settling. All 15 single-run images opened: no stale inactive-nav highlight. Fourteen reproduce exactly; Japanese Glyphs has Claude's explicit Windows text-edge antialiasing exemption, with no test tolerance added.
- Full npm test: 34 unit tests (4.08 s), build (164 ms), 4 build checks (400 ms), 94 browser tests (26.3 min); 26 min 28.43 s wall time, no failure or timeout. CI build-and-test green (16 min 50 s; browser step 15 min 55 s) and Cloudflare Pages green on the fix. Recorded API evidence and archived superseded HANDOFF text. Next: Claude gate 2A attempt 2 and 2B.

## 2026-11-30 — Codex — Stage 2 gate fix G2-F1 and Open note 29 complete

- Retained strict Japanese header parity with app v2; made Japanese absolute desktop bounds conditional on the baseline and logged ja i18n measurements. Strict en/ko checks remain. Both screenshot retries use rawSnapshot.
- Settled fonts, chunked rendering, motion and scroll uniformly before overview captures. Opened all 15 images from the second run: no stale nav highlight. Fourteen match byte for byte; Claude accepted ja/glyph Windows text-edge antialiasing variance without a test tolerance. Regenerated images are included with the fix.
- Full npm test passed: 34 units, 4 build checks, 94 browser tests (26.3 min); 26 min 28.43 s total, no failure or timeout. Handoff records the architect answers, logs, image sizes and next gate. CI confirmation follows after push.

## 2026-11-30 — Codex — Stage 2 gate fix: overview reproducibility blocked

- Prepared G2-F1 with unchanged Japanese header equality and strict en/ko desktop bounds; made both parity screenshot retry paths use rawSnapshot. These remain uncommitted and await the full suite.
- Recorded the architect's Note 29 answer and applied the authorized capture setup uniformly. Two overview runs passed 15/15 (143.94 s and 121.36 s), but only 14/15 images were byte-identical. Japanese Glyphs still differs by 706 pixels with identical rendered counts and geometry; exact root cause remains unconfirmed. Saved both image sets and a pixel diff, and stopped as instructed. No full npm test, commit or push.

## 2026-11-30 — Claude — Stage 2 gate 2A: FAIL (attempt 1)

- Gate 2A on `8eb24c0`: items 1 and 3–12 pass, with no app defect (two item 9 layout tests timed out on battery power and are repeated at attempt 2). Item 2 fails because CI `build-and-test` on PR #2 is red: a Japanese 1280 px nav assertion depends on this PC's fonts, and app v2 overflows the same way in CI. Fix G2-F1 (tests only) goes to Codex. Open notes 28–29 added; Notes 25 and 27 confirmed as inherited. Part 2B and the owner's decisions D28–D31 wait for the re-gate.

## 2026-11-30 — Codex — Stage 2 screenshot review and handoff

- Localized the app in English, Japanese and Korean. The language selector is in the footer at every width (D22–D27, HANDOFF Notes 23–26). The Japanese app passed the approved parity checks.
- Generated the three static overview pages and committed 15 network-on screenshots. Reviewed the 42 viewport captures and recorded test results, layout evidence and the inherited narrow-nav bug in HANDOFF.
- A clean install and the full suite passed, including 94 browser tests in 35.3 min. The handoff includes the §11 checklist for Claude's gate.

## 2026-11-30 — Codex — Stage 2: Note 24 applied and Reset focus conflict recorded

- Recorded Note 24 and inherited mobile nav bug Note 25. The 1px visibility check follows nav clicks. The en/ko count-change tests log the measured clipping.
- Full suite reached 84 browser passes and one About hover mismatch in 26.1 minutes. All data, unit and build checks passed. Reused Note 17's pointer setup for the affected checkpoint. The focused rerun cleared that checkpoint and found a Reset focus-path difference caused by the inserted footer select.
- Recorded Note 26 for an explicit N3 decision. The app and test changes remain local. The checkpoint contains documentation only.

## 2026-11-30 — Codex — Stage 2: footer-only switch and inherited mobile nav conflict

- Recorded the owner's Note 23 decision and implemented the footer-only switch locally. Removed the header-specific N3 setup and compared Japanese header geometry and nav offsets directly with app v2.
- The build passed. Focused checks passed for desktop nav in all languages, the original desktop Glyphs sequence, and all six footer layouts. The mobile Glyphs sequence reproduces 8.8125px of clipping in both Japanese app v2 and the footer-only draft. English and Korean also exceed the 1px guard.
- Recorded Note 24 for a decision on the inherited mobile behavior. Step 3 code and tests remain local. The documentation checkpoint archives superseded handoff text.

## 2026-11-30 — Codex — Stage 2: Notes 21–22 answered; desktop nav conflict

- Recorded both architect answers and implemented the named 1px nav guard and language-specific footer checks locally. All 40 i18n browser tests passed, including both viewports and all footer conditions. Added and inspected the permitted en/ko-only mute-label layout fix.
- Full `npm test` attempt: 34 units, build and 2 build checks passed; browser reached 52 passes / 2 failures before interruption (approximately 23 minutes, no final suite duration). One unchanged glyph timeout; one genuine 7.578125px Japanese desktop nav clipping failure after a count increase.
- Reproduced the clipping without capture normalisation and compared app v2/current screenshots. Recorded Note 23 because its fix needs Japanese layout or scrolling-behavior authorization. No additional tolerance or app behavior change made.
- All step-3 code/tests remain local and uncommitted; steps 4–5 have not started. This checkpoint contains documentation only. Archived replaced next-assignment lines verbatim; diagnostic browsers/servers closed.

## 2026-11-28 — Codex — Stage 2: Note 20 answered; strict mobile layout conflicts

- Recorded the architect's Note-20 approval, relayed by the owner. Added strict phone footer geometry and 16px gap checks for ja/en/ko to the local step-3 draft.
- Full `npm test` attempt: 34 unit tests and 2 build checks passed, build had zero warnings; browser reached 47 passes and 2 reproducible layout failures before interruption (approximately 14 minutes, no completed-suite duration). No test timeout or tolerance changed.
- Retained app-v2 fractional nav clipping, proven identical on both Japanese pages; documented the conflict with the strict visibility guard as Note 21. Documented the Korean footer's additional row/31.1875px height increase as Note 22, with inspected screenshots and geometry measurements.
- Stopped under the owner's conflict rule; all step-3 implementation remains local and uncommitted. No steps 4–5 work, new dependency, setting or original app-style change. Archived replaced next-assignment text verbatim; diagnostic browsers/servers closed.

## 2026-11-28 — Codex — Stage 2: option C implemented locally; footer movement report

- Recorded the owner's option C and Claude's specification under Note 19 with the requested 2026-11-27 answer date. Added synchronized responsive header/footer switches, the N3 extension and requested tests to the local draft.
- 34 unit tests and the build passed. A visible Japanese phone comparison shows unchanged header/main/footer dimensions and no additional wrapping, but Reset moves 99px right to accommodate the inserted switch. Saved and inspected before/after screenshots.
- Stopped under the owner's explicit movement condition and recorded Note 20 for confirmation of that displacement. Kept all step-3 code uncommitted; no full test run or later step started. Archived the replaced next-assignment line verbatim.

## 2026-11-27 — Codex — Stage 2: Note 18 answered; mobile visibility guard

- Recorded Claude's approved N3 scroll alignment, logging and added visibility guard under Note 18 and Test-harness additions. Implemented them in the local draft.
- The focused mobile Cards checkpoint failed the new guard before any normalisation: a 104.625 px button cannot fit in a 98.53125 px nav. Recorded Note 19 to request a permitted mobile switch-spacing adjustment; kept the guard strict and made no layout change.
- Closed the idle Settings window gracefully. Kept step-3 implementation uncommitted; no full test rerun or later step started. This documentation-only stop archives the replaced next-assignment line verbatim.

## 2026-11-27 — Codex — Stage 2: Note 17 answered; mobile scroll clarification

- Recorded Claude's Note-17 approval and standing test-input rule, relayed by the owner. Added the approved neutral-pointer setup and guard to the local draft; the guard passed throughout the full run.
- `npm test`: 34 unit tests and 2 build checks passed; browser 57 passed / 4 failed (25.7 min). One unchanged timeout and three mobile header-only pixel differences remain. A diagnostic proved the latter are nav horizontal offsets retained after N3; matching offsets passed all three complete checkpoints (39.7 s).
- Recorded Note 18 requesting an explicit N3 extension for that scroll normalisation. All step-3 code remains local and uncommitted; this is documentation only. Archived the replaced next-assignment line verbatim.

## 2026-11-26 — Codex — Stage 2: Note 16 answered; N3 hover clarification

- Recorded Claude's exact N5 comparison under Note 16, relayed by the owner, and resumed the saved step-3 draft.
- Draft validation: 34 unit tests and 2 build checks passed; all 25 new language browser tests passed. Japanese glyph parity exposed hover displacement when N3 hides the switch. A temporary probe proved a full matching glyph snapshot with both pointers at `(0, 0)` (1 test, 37.5 s).
- Recorded Note 17 to request explicit authorisation for that test-input setup under §8.2's strict helper-change boundary. Kept all step-3 code local and uncommitted; this is a documentation-only stop. Archived the replaced next-assignment line verbatim.

## 2026-11-26 — Codex — Stage 2: N5 clarification stop

- Recorded Open note 16: N5's wording says to normalise the new logo and descendant tags to DIV, but the unchanged baseline child is SPAN. Asked Claude to confirm root-only tag normalisation and subtree cursor exclusion, the current step-2 implementation.
- Step 2 is committed and pushed as `7e81d50`, with all 36 browser tests passing (17.1 min). Preserved the uncommitted step-3 implementation and tests locally; no step-3 code or new normalisation is included in this documentation-only stop. Archived the replaced next-assignment line verbatim.

## 2026-11-26 — Codex — Stage 2 step 2: i18n core

- Added approved en/ja/ko catalogs, language resolution, static markers and their strict build checks, deferred data loading, and the §8.2 Japanese parity normalisations. Applied architect Note 14's intermediate overview-key exemption and placeholder correction.
- `npm test` passed: 34 unit tests, 2 build checks and 36 browser tests (17.1 min). Build has zero warnings. The 114 original Japanese app values remain unchanged; no dependency or original app CSS changes.

## 2026-11-26 — Codex — Stage 2 step 1: module split

- Recorded Claude's answers to HANDOFF Notes 14–15, relayed by the owner, and resumed implementation.
- Split the app into shared state, model instance, view, UI, navigation, keyboard and footer modules. Made translated readings and labels late-bound and added a state-preserving re-render entry point. Renamed the Chinese reading token to avoid the inherited Stage 1 translation-helper collision, restoring app-v2 behavior.
- No tests, HTML, public assets, Vite files, original app styles or dependencies changed. Final `npm test`: 20 unit tests, 2 build checks and all 36 browser tests passed (browser: 16.6 min). An earlier run had one snapshot timeout; tests and limits stayed unchanged. Supplemental checks proved all 12,508 formatted word readings equal Stage 1 and Chinese passage/word-sheet parity equals app v2.

## 2026-11-26 — Codex — Stage 2: specification clarification stop

- Verified the requested branch setup at clean HEAD `6aa2a2d` and the required Git email in `kanjibridge-app`; left the sibling source repository unchanged.
- Read the assigned documents and recorded HANDOFF Open notes 14–15: the step-2 all-keys-used requirement precedes the step-4 overview, and the prescribed select markup lacks the placeholder required by the strict marker check.
- Stopped under the owner's explicit conflict rule before implementation. No app, test, dependency, setting or architect-owned specification changed. No tests or screenshots run. Archived the replaced HANDOFF next-assignment line verbatim.

## 2026-11-26 — Claude — Stage 2: owner's answers recorded (D22–D27, ★ strings)

- Recorded the owner's answers. P8–P13 are all (a), now D22–D27 (D19 superseded, D15 partly, D11 refined). The ★ strings are decided: 10 keys / 12 cells changed, listed in `docs/STAGE2_STRINGS.md` §5 ("Kanji Bridge" in en/ko, ko 거짓 짝, en Glyphs / ko 글자형, ko 힌트 표시). The other rows are reviewed on the screenshots at the gate. The STAGE2_SPEC start condition is met. HANDOFF: owner answers, status, and next assignment Codex — Stage 2; replaced text moved verbatim to the archive. Docs only.

## 2026-11-26 — Claude — Stage 2: specification, strings draft and proposals P8–P13

- New `docs/STAGE2_SPEC.md`, the Codex assignment. Step 1 is the module split with no visible change (Open note 10). Then come the run-time language system (bundled locale files, `data-i18n` markers, `kb_lang`, `?lang=`, data loaded after the language is applied), the switch, the logo link, the notice and the per-language overview pages with generated screenshots. Also: tests (ja parity against app v2 with the declared normalisations N1–N7, i18n behaviour, review screenshots, overview, build) and the Stage 2 Done-when list. Adding a language takes one locale file.
- New `docs/STAGE2_STRINGS.md`: the glossary, the style rules and all 130 keys in ja/en/ko for the owner's review (Open note 6 applied). The ja column was checked by script against `src/i18n/ja.json`.
- DECISIONS: D21 (the domain is not part of Stage 2; owner's assignment). Open proposals P8–P13 with Claude's recommendations.
- HANDOFF: status, rules, Open notes 6/10/12 annotated, new Open note 13 (`kb_lang` and `profiles.ui_lang`), the finished owner-steps section reduced to a pointer (A11 and A13 kept), and the next assignment. Replaced text was moved verbatim to `docs/HANDOFF_ARCHIVE.md`. Docs only.

## 2026-11-26 — Claude — Stage 1 gate 1B: item 13 PASS on production; Stage 1 complete

- Checked production from `main` at `fa4bc35` (the merge of PR #1; its tree equals `06e9518`). `build-and-test` and the Cloudflare Pages check run are green. `https://kanjibridge-app.pages.dev` serves `/` and `/app/` byte-identical to a local build, the `/app` → `/app/` 308, the pinned `data.js` and the four attribution files; no `{{`. 0 console and page errors in all five views (Chromium, network on). The temporary script was deleted.
- GATES: item 13 section, table row and "Stage 1 gate: PASS". HANDOFF: status and the owner's merge report. Replaced text was moved verbatim to `docs/HANDOFF_ARCHIVE.md`. Docs only.

## 2026-11-25 — Claude — Stage 1 gate 1B: items 11–12 PASS, item 13 after the merge

- Checked the Cloudflare Pages preview of `b54d8f0` (`https://stage1-foundation.kanjibridge-app.pages.dev`). Both pages, the `/app` → `/app/` 308 redirect, the pinned `data.js` hash and the four attribution files are correct. No `{{`. The served HTML is byte-identical to a local build. 0 console and page errors with the network on. All five views are byte-identical screenshots to the published kanji-bridge app, using the same seeded `Math.random`. Unseeded, only the random rules example differed. CI and the Cloudflare check run on `b54d8f0` were green (read from the public GitHub API). The temporary script was deleted. The screenshots stay outside the repository.
- GATES: the 1B section and table row. HANDOFF: new status, Open note 11 done, and the next assignment (owner merges PR #1, then Claude checks item 13 on production and writes the Stage 2 spec). Replaced text was moved verbatim to `docs/HANDOFF_ARCHIVE.md`. Docs only.

## 2026-11-25 — Claude — Stage 1 gate 1B: owner steps A and B recorded

- Recorded the owner's report in HANDOFF "Owner answers": CI green on `f58879b` and `a39dcfd` (gate 1A is now PASS in `docs/GATES.md`), Cloudflare Pages connected (step A), and `main` protected by the ruleset `protect-main` (step B). The placeholder line was moved verbatim to `docs/HANDOFF_ARCHIVE.md`. Docs only; this push also triggers the first `stage1-foundation` preview.

## 2026-11-25 — Claude — Stage 1 gate 1A, attempt 2: PASS pending CI

- Reviewed `stage1-foundation` at `f58879b` (PR #1). `git diff 4d57c88..f58879b` over `src`, `app/index.html`, `index.html` and `vite` is empty, so no app code changed.
- Verified F1–F5 one by one with Claude's own proofs:
  - the build checks fail (and do not skip) without `dist/`;
  - a hand-inserted `{{x}}` in `dist/index.html` and an extra nested HTML file are named in the failure;
  - a real-Chromium probe shows that a same-origin 404 is counted, while only the aborted Google Fonts request is exempt;
  - the P4-null, P1-reset-filled and gate assertions are present as specified.
- Re-ran on this PC, one job at a time: `npm ci` (0 vulnerabilities), then `npm test`, exit 0. Unit 20/20, build checks 2/2, browser 36/36 in 13.8 min, every screenshot pixel-exact. All servers and browsers were closed, and the temporary probe was deleted.
- Result: **PASS pending CI**. The CI run on `f58879b` was still running and no result reached the session. Green → PASS, then the owner does steps A and B, then Claude gate 1B. Red → a second FAIL, which the owner decides (options in HANDOFF).
- HANDOFF: new status and next assignment. Open note 12 records a non-blocking test nit (the 読解 assertion in P1-reset-filled is true before the click). Replaced text was moved verbatim to `docs/HANDOFF_ARCHIVE.md`.
- Docs only. No app code or tests changed.

## 2026-11-25 — Codex — Stage 1 gate 1A fixes F1–F5

- Moved mandatory production-build checks after the build in npm scripts and CI, scan all built HTML for unfilled placeholders, and fail when `dist/` is absent. Proved the check rejects a hand-inserted `{{x}}` in `dist/index.html`, recorded the exact failure in HANDOFF, and rebuilt cleanly.
- Restricted console-error exemptions to font-host URLs actually aborted by the test route, with regression cases for same-origin 404s and the other boundaries. Baseline fixture requests are blocked offline, and context cleanup runs even on assertion failure.
- Added the specified safe-null storage scenario and a filled-state reset scenario using the P3 seed and all four study actions; retained every existing checkpoint.
- Completed the named gate assertions through DOM/localStorage, including baseline-derived glyph quiz counts, immediate chunk limits, saved progress, false-friend round order, filters, usage links, focus, About and reset.
- Tests/scripts/CI and documentation only; app code, pages, imported data and dependencies are unchanged. `npm ci` passed (0 vulnerabilities), followed by the full sequential `npm test`: data check PASS, 20 unit tests PASS, build PASS, 2 build checks PASS, 36 browser tests PASS (17.3 min). All test servers and browsers were closed.
- HANDOFF records the proof and results, assigns Claude — Stage 1 gate 1A, attempt 2, and preserves replaced text verbatim in HANDOFF_ARCHIVE. CI on PR #1 awaits the owner's report.

## 2026-11-25 — Claude — Stage 1 gate 1A: FAIL (first attempt)

- Reviewed `stage1-foundation` at `4d57c88` (PR #1) and re-ran on this PC, one job at a time: `npm ci`, `check:data`, unit tests, build, import reproducibility, and the full Playwright suite (28 passed, 11.3 min, pixel-exact screenshots). Two read-only Chromium probes covered storage edge cases and raw placeholders. CI passed on PR #1 (owner's report).
- Result: **FAIL** on test coverage only (`docs/GATES.md`):
  - the build checks, including the `{{` check, never run in CI;
  - the console-error exemption is too broad;
  - P4 has no `null` values;
  - reset is not tested from a filled state;
  - `gate.spec.js` is incomplete.
  No app defect was found. Fix list F1–F5 in `docs/HANDOFF.md`; next: Codex.
- The raw `{{app.title}}` seen in Codex's preview comes only from opening a source HTML file unbuilt. Dev server, preview and `dist/` are clean.
- Recorded the owner-confirmed P1–P7 as D14–D20 in `docs/DECISIONS.md`.
- HANDOFF: two more retained v2 bugs (`null` in `kb_srs` and in `kb_rules`), a Stage 2 note on splitting the views, and a 1B check for `{{` on the deployed pages. Replaced text moved verbatim to `docs/HANDOFF_ARCHIVE.md`.
- Docs only. No app code or tests changed.

## 2026-11-25 — Codex — Stage 1: foundation

- Added the Vite multi-page foundation for `/` and `/app/`, pinned Node 24.19.0 and exact npm dependencies, and kept the app-v2 learner experience unchanged under owner-confirmed P1–P7.
- Added a byte-exact importer for the pinned `59156e1` git objects, stable data manifest, 11 upstream licence files, attribution files and imported reference baseline.
- Split the app into ES modules, added explicit initialization and a 115-key Japanese i18n layer, with pure logic modules for model adaptation, storage, DOM, judging, tones, results and false-friend scheduling.
- Added Vitest coverage and a serial Playwright gate/parity suite covering P1–P8, the imported v2 harness, production assets, offline requests, mobile styles, storage failures and speech behavior.
- Added SHA-pinned, least-privilege GitHub Actions CI. The branch was pushed as `stage1-foundation`; GitHub CLI was not authenticated, so the owner must open the pull request.

## 2026-11-24 — Claude — Stage 0: repository setup and Stage 1 specification

- Scaffolding: `LICENSE` (MIT), `public/app/DATA-LICENSE.md` (the imported data stays CC BY-SA 4.0), `.gitignore`, `.gitattributes` (LF everywhere; no line-ending changes to the hash-checked imported files), `README.md`.
- Docs: `docs/HANDOFF.md`, `docs/HANDOFF_ARCHIVE.md`, `docs/DECISIONS.md` (D1–D13 from PROMPT §9, and proposals P1–P7 awaiting the owner), `docs/GATES.md`, `docs/SECURITY.md`.
- `docs/STAGE1_INVENTORY.md`: a read-only inventory of kanji-bridge `app/index.html` at `59156e1`, covering the UI strings with counts and proposed i18n keys, the localStorage keys, the views and view states, the external requests and the way `data.js` is used.
- `docs/STAGE1_SPEC.md`: the Stage 1 assignment for Codex.
- No app code. No network requests. kanji-bridge was not modified.
