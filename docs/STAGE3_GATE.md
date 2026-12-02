# Stage 3 gate

- **Result: FAIL** (attempt 1)
- **Date / reviewer:** 2026-12-02, Claude (fresh session, not the builder)
- **Commit checked:** `fb05b55` (branch `stage3-learning`, 2026-12-02), against `main` = `5cb96b9`
- **Reason:** existing learners can have saved progress that stops the app from starting after the update (G3-F1). Two listening rules of the spec are not met (G3-F2, G3-F3), and "Learn 10 words" can start batches with nothing to learn (G3-F4). Most of the rest works as specified.

No app code and no test was changed by the gate. The check scripts, logs and pictures named here are in the gate's scratch folder and are not committed.

| Check | Result |
|---|---|
| A. Full `npm test`, twice | **NOT MET locally.** Run 1: 122 of 127 browser tests passed, 5 hit the 3-minute limit. The same 5 pass with a longer limit. Run 2 was not done |
| B. CI on the draft PR | **PASS** |
| C. Spec §14 and §17 | **FAIL** (G3-F1 to G3-F5, G3-F9) |
| D. Strings | **PASS** |
| E. Parity with app v2 | **PASS** |
| F. Review screenshots, Note 25, D45 | **PASS with two small fixes** (G3-F7, G3-F8) |
| G. Hygiene | **PASS with one docs fix** (G3-F10) |
| H. Short real session | **PASS** |

## Fix list for the builder

**Must be fixed before PASS: G3-F1 to G3-F5.** G3-F6 to G3-F10 are small; fix them in the same round. Questions GQ1 to GQ4 below need an answer from the owner or the architect; G3-F4 and G3-F6 wait for GQ1 and GQ2.

### G3-F1 (blocker): saved progress with `due: 0` stops the app

- **Problem.** `boxToCard()` (`src/app/srs/migrate.js`) turns `due: 0` into a negative last-review minute. `putCards()` then throws `invalid card …`. The migration runs at start, so the start stops: no card, no completion screen, an empty header, Sound rules without rules, and Reset does not react. `kb_srs_meta` is never written, so every reload fails again. The learner cannot repair this in the app.
- **It can really happen.** App v2 and production write `due = 0` when the last card of the queue is graded "Again" (`rate()` in `src/app/views/cards.js` on `main`), and it is saved with the next grade. Reproduced end to end with the deployed production files and then the Stage 3 build at the same address: Again on the last Chinese card, switch to Vietnamese, Good on a card, switch back to Chinese, load Stage 3 → `invalid card w00002:zh:r` on both loads. The storage before that (20 used new cards and two due words) was prepared; the `due: 0` was written by production itself. It needs `kb_target` to include the language of that card. If it does not, the app starts normally (also tested), so this does not hit every learner.
- The unit functions also throw for `due` = −5 and 1000. App v2 starts normally with the same data.
- **Spec:** §8 (existing progress is migrated once; the app starts normally), §3.8.
- **Fix idea:** treat a `due` that gives an impossible date as "now". One bad record must never stop the start: skip it or repair it and go on.
- **Verify:** unit tests for `due` 0, −5, 1000 and a very large number, in boxes 0 and 1–5; a browser test with `kb_srs` containing `{box:0,due:0}` for a card of the selected language: 0 page errors, a card or the completion screen, `kb_srs_meta` written, the other records migrated.

### G3-F2: voices that load late are ignored

- **Problem.** Browsers often give the voice list some time after the page load. `voiceschanged` only calls `loadVoices()` (`src/app/ui/speech.js`); nothing rebuilds the queue and there is no 2-second fallback.
- **Evidence.** With voices that arrive after 1.2 s and one listening card due: 4.5 s later still the completion screen and "Today 0". The card appears only after leaving the tab and returning. With the real voices of this PC, the line stays "About 15 min a day" 3 s after the load although a Vietnamese voice is there (25 is expected).
- **Spec:** §5.5 "No voice": the queue is rebuilt once on `voiceschanged` or after 2 s.
- **Verify:** a browser test with a stub whose voices arrive late: the listening card, the counts and the minutes appear without any click, and an answer being typed is not lost by the rebuild.

### G3-F3: a listening card shown again directly does not play

- **Problem.** If the only card left is a listening card and it is graded "Again", the same card is shown again in silence. `state.shownPlayed` (`src/app/views/cards.js`) still holds the same key.
- **Evidence.** Spoken 1 on the first showing, 2 with the back, still 2 on the second showing (3 expected).
- **Spec:** §6.5 and D38: the word is played once on showing.
- **Verify:** browser test: one listening card, Again, the front is shown again and `speak` was called once more. Changing a setting while the front is open must not play it again.

### G3-F4: "Learn 10 words" starts batches with nothing to learn (needs GQ1)

- **Problem.** After a batch graded "Good" 10 times, all 10 words wait 10 minutes. Pressing "Learn 10 words" then takes the same 10 waiting words, shows "Batch done. Back in a few minutes: 10" at once, and adds one to the number of batches. After the second press: 3 batches and the warning "Over 2 batches today", with only 10 words started. No new word can be learned until a step is due (it worked again 11 minutes later).
- **Where:** `startBatch()` and `batchWarning()` in `src/app/srs/learn.js`.
- **Spec:** §7.1: the warning is for a third batch "(over 20 words)"; D48: waiting cards come first in the next batch, and are not shown early; SRS-19: no fixed number a day.
- **Verify:** unit and browser test for the answer to GQ1; at least: a press that shows no card does not count as a batch and never causes the warning.

### G3-F5: a grade can fail around midnight UTC

- **Problem.** `toMin()` (`src/app/srs/store.js`) rounds the last-review time to the nearest minute, so it can be up to 30 s in the future. If a card is graded in the last 30 s before 00:00 UTC (09:00 in Japan and Korea) and again within seconds, ts-fsrs throws `Invalid delta_t "-1"` and the grade is not saved. Rare, but it loses a grade.
- **Evidence:** grade at 23:59:40Z and again 5 s later throws (Node).
- **Spec:** §3.3, §4.2.
- **Verify:** unit test with these two times. Round the last review down.

### G3-F6 (small): the Learn progress line does not move (needs GQ2)

Pressing "Good" on 10 cards shows "Batch 1 · 1/10" ten times, because the line counts graduated words (`src/app/views/ff.js`). The approved mock `ff-card-back-*` and §7.1 show "Batch 1 · 3/10". **Verify:** browser test of the line over the first three cards, following the answer to GQ2.

### G3-F7 (small): "Play again" button, space before the key name

On the listening front, "もう一度聞く" and "Space" touch each other, with an empty space to the right of the key (en/ja/ko, 390 and 1280). In the approved mock `listening-front-*` there is a gap between them. Cause: `.key` has only a right margin outside `.pill.dark`. §6.5. **Verify:** compare the picture with the mock.

### G3-F8 (small, tests only): review screenshots are cut off

`stage3-shots.spec.js` saves only the visible part of the window. `card-back-hard-note` shows neither the rating buttons nor the Hard note at 390 or 1280 px, and the 390 px `listening-back` shows no rating buttons. §13.4 asks for "a card back with intervals and the Hard note". **Verify:** use `fullPage: true` (the gate did this in a throwaway copy; it works).

### G3-F9 (tests only): missing tests

- §14 item 8 asks for one **browser** test of the storage guard. There is only a unit test. (The gate checked it by hand: it works, see C.)
- Tests for G3-F1 to G3-F5 as described above. The existing voice stubs have their voices ready at once, so G3-F2 could not be seen.

### G3-F10 (docs only): the name of the Windows user folder is in the docs

The full path of the owner's user folder is in `docs/STAGE3_SPEC.md` and `docs/STAGE3_STRINGS.md` (new in this branch) and in `docs/HANDOFF.md`, `docs/HANDOFF_ARCHIVE.md` and `docs/GATES.md` (partly already on `main`, so already public). The repository is public. **Fix:** write `%USERPROFILE%\…` instead in the docs. The archive rule says "verbatim", so the owner decides about the archive and `main`'s lines. Git history keeps the old text; nothing needs to be rewritten. **Verify:** search the docs for the folder name.

## Questions (owner or architect)

- **GQ1 (for G3-F4): what should "Learn 10 words" do while all words of the batch are still waiting?** Recommendation: first the waiting words that are due now, then fill up to 10 with new words; waiting words that are not due come back later by themselves. Count words for the warning (over 20 new words), not presses.
- **GQ2 (for G3-F6): what should "3/10" count?** Recommendation: the number of words already graded at least once in this batch, plus one, up to 10.
- **GQ3: "5 more new cards" after lowering "New a day".** Done with 10, then the setting 10 → 5, then "5 more": nothing appears on the first press (5 + 5 − 10 = 0, as §5.1 item 5 calculates), but §6.7 says "the cards follow at once". The second press gives 5. Recommendation: the button always gives 5 more than now.
- **GQ4: two places where the build and the text differ.** (a) Practice mode uses reading cards only; if only a listening card was studied today, the button does nothing (§6.7: "today's graded cards first"). Recommendation: include listening cards. (b) Learn still writes `kb_ffcard`, but §3.2 says this counting stops. The builder recorded it as a decision. Recommendation: keep it and correct §3.2.

## A. Full `npm test`: not met locally

- **Run 1** on `fb05b55`, clean tree, 10:37–11:55 (77 min 59 s), exit 1: data check passed, **174 unit tests passed** (19 files), build passed, **4 build checks passed**, browser **122 passed, 5 failed**. All 5 failures are `Test timeout of 180000ms exceeded`; no comparison failed.
  - `i18n.spec.js:89` at 1280 and at 390; `parity.spec.js:100` (P1-35..40); `parity.spec.js:113` (P1-41..48); `parity.spec.js:251` (P1-reset-filled).
- **The same 5 alone, normal limit:** 5 timeouts again (15 min 53 s).
- **The same 5 alone, limit raised to 15 minutes on the command line only:** **5 passed** (3.4, 3.4, 5.9, 3.7 and 5.3 min).
- **Reading:** the PC ran on battery with a 1.0 GHz clock the whole time. The builder reported 32.7 min for the browser step on this PC; run 1 needed more than twice as long. So the tests were too slow for the limit here, and their checks pass. This was not shown with the PC on power.
- **Run 2 was not done.** The battery was at 25 % and another run needs about 80 minutes. So "run twice to catch flaky tests" is **open**. The next gate attempt must run `npm test` twice with the charger connected.

## B. CI: PASS

Read from the public GitHub API. The owner's draft PR is <https://github.com/hanjejeme2023-oss/kanjibridge-app/pull/3>, head `fb05b55`. `build-and-test`: success, 15:36:36Z–16:00:24Z (limit 30 min). The browser step took 18.6 min (about 16 before; §13.5 allows 6 more). "Cloudflare Pages": success.

The branch preview serves `/`, `/ja/`, `/ko/`, `/app/`, `data.js` and all three hashed assets with the same SHA-256 (first 16 characters compared) as the local build of `fb05b55`.

## C. Spec

Checked by reading the code, by Node scripts that call the real modules with fixed times, and in Chromium.

### §14 "Done when"

| Item | Result | Evidence |
|---|---|---|
| 1 Commits, files, dependency | PASS | See G |
| 2 `npm test` and CI | **Open** | CI green (B); local run not green (A) |
| 3 Vitest covers §13.1 | PASS with gaps | 174 unit tests; no test for odd `due` values or for UTC midnight (G3-F9) |
| 4 Parity N1–N12 only | PASS | See E |
| 5 Browser tests of §13.2, no console errors | **Open** | All tests of the Stage 3 files passed locally and in CI; the 5 timeouts are in older files (A) |
| 6 Note 25 and D45 | PASS | See F |
| 7 The owner's real `kb_srs` | **NOT DONE** | Needs an export from the owner's browser. Do it after G3-F1 |
| 8 Storage and guard | PASS, test missing | In Chromium: 4,494,265 characters before one grade, 2,604,381 after it; the oldest log months were removed, the card was kept, 0 errors. Browser test missing (G3-F9) |
| 9 D37 and D43 | PASS except G3-F2, G3-F3 | See the table below |
| 10 Strings | PASS | See D |
| 11 Review screenshots | PASS by Claude with G3-F7, G3-F8 | See F; the owner has not yet approved them |
| 12 Preview equals the local build | PASS | See B |
| 13 Production after the merge | Not yet | After the merge |

### §17: SRS-1 to SRS-23

| Row | Result | Evidence |
|---|---|---|
| SRS-1 ts-fsrs | PASS | 5.4.2, MIT; the owner panel shows FSRS-6.0 |
| SRS-2 Four buttons, intervals, Hard note | PASS | 1m / 6m / 10m / 8d in the pictures of all languages; the note on the first 5 backs |
| SRS-3 Goal of 10 and minutes | PASS except G3-F2 | 25 min with listening, 15 with Off or without a voice |
| SRS-4 Today's study | PASS | Cap: 250 due → the 200 with the lowest R, lowest first; after 30 grades 170 are left; the other language is not changed. Again and Good return after 1m and 10m |
| SRS-5 After "done" | PASS, GQ3, GQ4 | "5 more", the warning over 20, practice writes nothing |
| SRS-6 Layers | PASS | Learner: toolbar. Owner: panel |
| SRS-7 Local history | PASS | `kb_revlog_<month>` |
| SRS-8 New a day per mode | PASS | `newPerDay.main` per language |
| SRS-9 Records per language | PASS | `kb_fsrs_zh`, `kb_fsrs_vi` with keys word and type |
| SRS-10 Day starts at 04:00 | PASS | 03:59:59 is still the day before, 04:00:00 the new day; correct on both clock-change days; also seen in H |
| SRS-11 Full history kept | PASS | One log entry per grade; the export in the panel works |
| SRS-12 Self-graded, difference shown | PASS | "zzz → công nhân" in the pictures |
| SRS-13 No streaks | PASS | None in the code |
| SRS-14 No presets, 90 %, cap, migration | **FAIL** | G3-F1. Otherwise: boxes 0–5 have the §8 values for vi, zh and both; runs once; `kb_srs` is kept |
| SRS-15 Listening cards | **FAIL** | G3-F2, G3-F3. Otherwise: born once at S ≥ 7 (seen at S 8.30), due the next day at 04:00, not born a second time after a lapse; two cards of one word never on the same day (reading, listening and false-friend card all due: one is shown, 0 more after it, the next one the next day) |
| SRS-16 False friends in batches | PASS except G3-F4, G3-F6 | Batch of 10, graduation, review in Cards the next study day with the same face |
| SRS-17 Mastered = S ≥ 21 d | PASS | Code and unit test; the header uses it |
| SRS-18 `grade()` API, R and S readers | PASS except G3-F5 | Called directly from Node |
| SRS-19 Warning over 2 batches, estimate | **FAIL** | G3-F4 |
| SRS-20 Two systems, Together | PASS | Counts 10 / 10 / 20; Together alternates zh, vi, zh, vi with tags (H) |
| SRS-21 Frequency of the target language | PASS | The zh order does not change when `freq_vi` is changed; levels never go down; vi starts 工人, 在家, 家人, 大學 |
| SRS-22 Already know, Skip today | PASS | Restore works; Undo works at 03:59; the skipped list is empty at 04:00 |
| SRS-23 No optimiser | PASS | None; log only |

The four last rows of the first table in §17 ("Fix together", "Remember", "How we work", "Later"): Note 25 is fixed (F); Reset clears and keeps exactly the keys of §9 (listening goes back to On; new a day and retention stay); nothing from "Later" was built.

### §17: D33 to D48

| Decision | Result | Evidence |
|---|---|---|
| D33 Header and counts | PASS | F, H |
| D34 "Learned in both languages" | PASS | Completion screen only |
| D35 Together | PASS | H |
| D36 Card back, completion screen | PASS, GQ3 | F |
| D37 Skipped today, Undo all day | PASS | Both lists, the link with both numbers, Undo at 03:59, empty at 04:00 |
| D38 Listening card | **FAIL** | G3-F3; small: G3-F7. Mute does not stop it: PASS |
| D39 Learn | PASS except G3-F4, G3-F6 | F |
| D40 New-card order | PASS | SRS-21 |
| D41 Migration | **FAIL** | G3-F1 |
| D42 New a day and minutes | PASS | Choices and minutes as in the spec |
| D43 Listening On / Off | PASS | Off: none shown, none born, the estimate drops, records kept. On again: the due cards return; a missing one is born at the next grade |
| D44 Proposals P14–P19 | PASS | Guard (§14 item 8), constants in the panel, cap per language |
| D45 Navigation | PASS | F |
| D46 N12 | PASS | E; the Together count 10,820 has its own test |
| D47 Already know uses no place | PASS | 3 marked → still 10 new words |
| D48 Batch done, waiting first | As decided, but G3-F4 | Waiting words are not shown early and come first |

**Owner panel (§10):** without `#owner` there is no panel and no link to it. With `/app/#owner` it opens; retention 0.85 is saved, 0.5 is refused with a message; the export downloads a file; without the hash the panel is gone again.

**Broken storage:** `kb_srs = null` and `kb_fsrs_vi = null` start normally.

## D. Strings: PASS

- A separate script (not the repo's own test) built the expected files from `main`'s JSON plus the rows of `docs/STAGE3_STRINGS.md` and compared them character by character: 175 keys in each of en, ja and ko, 48 new rows, **0 differences**.
- The builder changed only the approval marks in `docs/STAGE3_STRINGS.md` (★ → approved).
- No Japanese, Chinese or Korean text literals in `src/app`. Fixed visible text outside the owner panel: only the key names Enter and Space.

## E. Parity: PASS

- The parity helper has N1–N12 as in §13.3 and nothing else. The checkpoints of the Cards tab are skipped with a note, as the spec says. All parity tests pass (in CI; locally as in A).
- **Setup change 1 in P1-reset-filled (False friends back to List).** Only Learn mode differs on purpose (D39). The gate pressed Reset in the flashcards / Learn mode of both apps: both stay in that mode, both clear `kb_ffcard`, and after a click on List both show the same first word and the same count (1,242). The change hides no difference in List mode.
- **Setup change 2 (scroll to the top after Reset).** The gate scrolled to the bottom, pressed Reset and read the scroll position, in all five views, at 1280 and 390 px, in both apps. Neither app moves the page on Reset:

| View | App v2, before → after | New app, before → after |
|---|---|---|
| Sound rules 1280 / 390 | 182 → 182 / 353 → 353 | 182 → 182 / 353 → 353 |
| Reading 1280 / 390 | 31 → 31 / 447 → 447 | 31 → 31 / 447 → 447 |
| Cards 1280 / 390 | 62 → 62 / 11 → 11 | 168 → 168 / 150 → 150 |
| False friends 1280 / 390 | 38569 → 38569 / 70468 → 70468 | 29854 → 29854 / 74770 → 74770 |
| Glyphs 1280 / 390 | 86926 → 86926 / 108472 → 104739 | 126590 → 94796 / 90388 → 90388 |

  Sound rules and Reading are equal in every number. Cards is taller in the new app (the new toolbar line), as specified. False friends and Glyphs add their tiles little by little, so the page height depends on the moment. Glyphs moved once in each app, because the page became shorter and the old position no longer existed. So the setup change hides only the height of the Cards tab.

## F. Screenshots, Note 25 and D45: PASS with G3-F7 and G3-F8

- All 12 scenes in en, ja and ko at 390 and 1280 px were looked at (72 pictures) as full pages and compared with the approved mocks by scene. The order of the parts, the colours and the texts are right. The approved wording differs from some older mocks; the strings table decides.
- No clipped text and no horizontal overflow in the new parts. At 390 px the settings line has at most 2 rows, and 3 in Together, as §6.2 allows.
- Small differences: G3-F7 and G3-F6. The review pictures themselves are cut off: G3-F8.
- The word "ミュート" still breaks into two lines at 390 px in ja: inherited, Open note 27.
- **Note 25 / D45, measured with the longest header text** ("Mastered 10,820/10,820"), in en, ja and ko at 390 and 1280 px, on load, after a click on every tab, and after a resize and back: the selected tab is cut by at most **0.23 px** (limit 1 px), and the page overflow is 0 px. The sequence with the changed Glyphs count is measured by `nav-owner.spec.js`, which passed locally and in CI. Before the fix it was 8.8 px in ja at 390.

## G. Hygiene: PASS with G3-F10

- `package.json` adds only `"ts-fsrs": "5.4.2"` (exact). The lockfile adds only this package, MIT, without dependencies.
- Outside `docs`, `tests` and `src`, only `app/index.html`, `package.json` and `package-lock.json` changed. `public`, the app v2 baseline, CI, CSS, the Vite config and the scripts are unchanged.
- The added lines of the whole difference from `main` contain no secrets. Personal data: only the folder name of G3-F10.
- During the session of H the app contacted only the preview itself and the two Google Fonts hosts.

## H. Short real session: PASS

On the branch preview (equal to `fb05b55`), in ja, at 1280 and at 390 px, with a fixed clock and real fonts. Both widths gave the same numbers.

| Step | Seen |
|---|---|
| Start, 20:00 | 10 left, about 4 min; buttons 10 / 10 / 20 |
| 11 grades on 10 new words | 8 left |
| Reload | The same card, the same count, all `kb_` records identical |
| Grade the rest (9 more) | Completion screen; Chinese still 10 |
| Next day 03:59 | Still the completion screen |
| Next day 04:00 | 14 left: 10 new and 4 due |
| Two days later | 20 left |
| Together | 30 left; zh, vi, zh, vi, zh, vi, each with its language tag |
| Chinese only | 7 left, and Vietnamese 17 after three grades each |
| Reset (two clicks) | 10 / 10 / 20 again; only empty or default records are left |
| Errors | 0 |

## Notes (no fix needed)

- With the keyboard focus on "Already know", Enter shows the answer instead. The key handling comes from app v2.
- "Learned today" on the Learn start screen counts all words of a batch when the batch starts.
- Text typed in the answer field is lost when the interface language is changed. Production does the same.
- On the phone, the About panel is no longer compared with app v2, because that checkpoint was inside the Cards tab. It is still compared on the desktop.
