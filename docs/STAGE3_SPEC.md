# Stage 3 specification: the learning system (FSRS) (assignment for Codex)

Claude (architect), 2026-12-01. Read `PROMPT.md` and `docs/HANDOFF.md` first, then `docs/STAGE3_DESIGN_NOTES.md` (the owner's decisions **SRS-1 … SRS-23**; final), this file and `docs/STAGE3_STRINGS.md`. `docs/STAGE1_SPEC.md` and `docs/STAGE2_SPEC.md` stay valid where this file does not change them.

**Status: FINAL (2026-12-01).** The owner answered §19 on 2026-12-01: "all recommendations". The decisions are **D33–D45** (`docs/DECISIONS.md`); the proposals P14–P19 are accepted as D44 (§18). Only two string checks remain: the ★ rows of `docs/STAGE3_STRINGS.md` (the skipped-today section, D37, and the listening setting, D43), which the owner checks on the screenshots `skipped-list-*` and `listening-toggle-*`. Codex starts with §15 after that check.

**Every Codex prompt for Stage 3 starts with the working-folder check:** `<home>\kanjibridge-app`; `git rev-parse --show-toplevel`, `git remote -v`, `git status`; stop if the top level is wrong or the tree is not clean (D32 (6)).

**Baseline.** `main` at `5cb96b9` (Stage 2, in production). In Stage 3 the Cards view, the header count and the False friends learning mode change on purpose. Every other view keeps its Stage 2 look and behaviour (§13.3).

## Contents

1. Goal and scope
2. Measured facts (the trials behind this spec)
3. Data model and storage
4. Scheduling
5. Today's queue, per language
6. The Cards tab
7. False friends
8. Migration from `kb_srs`
9. Reset
10. The owner panel (developer layer)
11. Open note 25 (tab clipping) and Open note 31 (build quirk)
12. Strings
13. Tests
14. Done when (the Stage 3 gate)
15. Work order for Codex
16. CODEX DECISION RULES
17. Traceability: SRS-1 … SRS-23 and D33–D45
18. Proposals (accepted, D44)
19. Questions for the owner (answered 2026-12-01)

## 1. Goal and scope

**Goal (PROMPT §5 Stage 3, D28, D30).** Replace the Leitner boxes with FSRS. Record progress per **word × target language × card type**, with a review history, in a shape that Stage 4 can sync without another migration. Keep the app simple for learners and fully tunable for the owner.

**In scope:**
1. The FSRS scheduler (ts-fsrs) behind one grading API that code and the buttons both use (§4).
2. Separate systems for Chinese and Vietnamese: their own new cards per day, today's queue and "done"; "Together" interleaves the two (§5).
3. Reading cards (today's cards, now per language) and listening cards (new), with a per-language "Listening cards: On / Off" setting (D43) (§5.5, §5.6, §6.2, §6.5).
4. The Cards tab as today's study: rating buttons with the next interval, the one-time Hard note, the typed-answer difference, the other target language in small type, "Already know" and "Skip today" with the Already-known screen and its "Skipped today" section (D37), the completion screen with "5 more new cards" and practice mode, the minutes estimate (§6).
5. False friends learned in batches of 10 in their own tab, then reviewed in the Cards tab (§7).
6. The review log (UTC) and the derived values (last studied, mastered, learned in both) (§3).
7. Migration from `kb_srs` (§8); Reset clears the new records (§9).
8. A hidden owner panel with read-only FSRS facts, the desired retention and log export (§10).
9. The Open note 25 fix (D30), extended to first load, resize and header-width changes, which also fixes the ja 1280 nav overflow (D45) (§11).

**Out of scope (SRS-13, SRS-23, "Later"):**
- the optimiser (only the log is kept);
- returning after a break (fewer new cards, choosing the order of piled-up reviews, "welcome back");
- flashcards for the Glyphs tab;
- streaks, badges and similar;
- "relaxed / normal / intensive" presets;
- turning Sound-rules mistakes into cards (SRS-16);
- the future learning mode itself (only the shared parts of §4.2 are built);
- sign-in and sync (Stage 4).

> FSRS-specific rules and measurements are superseded by D79. See [Stage 3.3](STAGE3_3_SPEC.md) for SM-2, storage and migration.

## 2. Measured facts (the trials behind this spec)

All trials ran on 2026-12-01 in a throwaway clone outside the repository (`<home>\kb-stage3-scratch\kbapp`, scripts in `s3/`), built from `5cb96b9`. Mock screenshots: `<home>\kb-stage3-shots\` (legend in `README.txt`; file names `<name>-<lang>-<width>.png`, en/ja/ko at 390 and 1280 px). The mocks inject draft markup into the real app; their numbers (counts, minutes) are examples, and a dashed outline marks a new element. Practice mode has no mock.

### 2.1 ts-fsrs

| Fact | Value |
|---|---|
| Latest version | **6.0.1** (2026-11-22). The latest **5.x** is **5.4.2** (2026-09-01). |
| 6.x | Uses **FSRS-7** by default (34 weights, `stabilityFast`, fractional days). FSRS-6 must be selected explicitly. It depends on `@open-spaced-repetition/srs-kit` 1.0.1, licensed **BSD-3-Clause** (not MIT). Node ≥ 24. Async `DefaultScheduler()` factory. |
| 5.4.2 | `FSRSVersion` = "v5.4.2 using FSRS-6.0". **MIT** (`node_modules/ts-fsrs/LICENSE`, "Copyright (c) 2026 Open Spaced Repetition"). **No dependencies.** Node ≥ 20. |
| Bundle impact on the app JS (Vite build of `5cb96b9`) | baseline 64.06 kB (22.55 kB gzip); with 5.4.2: 85.07 kB (**+21.0 kB, +6.4 kB gzip**); with 6.0.1 + FSRS-6: 100.10 kB (+36.0 kB, +11.2 kB gzip). `data.js` is 6.6 MB, so both are small. |
| Default parameters (FSRS-6, 21) | `[0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542]` |
| Other defaults | request retention 0.9; maximum interval 36,500 days; fuzz off; short-term on; learning steps `['1m','10m']`; relearning steps `['10m']` |
| Grades | `Rating.Again` 1, `Hard` 2, `Good` 3, `Easy` 4 (`Rating.Manual` 0 is for imports). Same order as the app's buttons and keys 1–4. |
| A new card (steps 1m, 10m) | Again 1m · Hard 6m · Good 10m · Easy 8 d |
| Good every time | 10m → 2 d → 11 d → 46 d → 163 d → 498 d … |
| Hard on a learning card | stays at 6m each time (repeats the step) |
| A lapse (Again on a mature card) | relearning, next in 10m; then Good → 9 d |
| R and S at any time | `f.get_retrievability(card, now, false)` returns R (0–1); `card.stability` is S in days. R equals 0.90 when `now − last_review = S` days (checked). |
| Fuzz | With fuzz on, a mature card's Good interval of 3,299 d varied 3,223–3,466 d over 8 seeds. The seed comes from the review time, reps, D and S, so a fixed clock gives fixed results. |

**Decided (D44, was P14):** pin `ts-fsrs` **5.4.2** exactly (`"ts-fsrs": "5.4.2"` in `dependencies`; lockfile committed). Why: it is MIT with no dependencies (the brief's licence rule), it is the FSRS-6 model with the 21 parameters the owner's notes describe, and it is smaller. FSRS-7 (6.x) can be considered together with the optimiser after Stage 4, since moving a learned card to FSRS-7 needs its full history.

### 2.2 Load and storage (simulation, ts-fsrs 5.4.2, fuzz on, cap 200)

A simulated learner recalls with probability R and grades Hard 15 %, Good 77 %, Easy 8 % when recalling. One year, 10 new cards a day:

| Scenario | Review-log entries per day (months 1 / 2–3 / 4–6 / 7–12) | Log entries in a year |
|---|---|---|
| one language, reading cards only | 48 / 72 / 92 / 114 | 35,213 |
| one language, reading + listening cards | 87 / 143 / 181 / 227 | 69,448 |
| both languages, reading + listening | 176 / 291 / 367 / 453 (max 531) | 139,570 |
| one language, 5 new a day, reading only | 25 / 36 / 46 / 58 | 17,681 |

- The owner's rule of thumb holds for reading cards: **daily entries ≈ 10 × new cards per day** after about three months (including about 3 learning-step entries per new card). **Listening cards roughly double the load** (SRS-15).
- localStorage holds about **5.2 M characters** per origin (Chromium 10 MB of UTF-16). Sizes after one year of the heaviest scenario:

| Format | Card records | Review log |
|---|---|---|
| ts-fsrs objects as JSON | 3.26 M | 32.6 M |
| compact arrays (§3.3, §3.4) | **0.80 M** | **2.81 M** (key index 0.20 M + 13 monthly chunks 2.61 M; 18.7 characters per entry; the largest chunk 0.29 M) |

- So the compact format is required. Heaviest scenario: **3.6 M after one year** (about 70 % of the space). Typical scenario (one language, reading only): **0.89 M after one year**. §3.7 adds a guard.

### 2.3 Screen room (Chromium, network on; `s3/measure.mjs`)

- **Header:** `#topstat` is **hidden at ≤ 760 px** (app v2 CSS). Phones show no header count today. At 1280 px, with 4-digit numbers, the current text is 189 / 174 / 163 px wide (en/ja/ko). In **ja at 1280 the nav already overflows by 6 px** with "今日 20 枚　習得 1,234/6,983" (the ja bar is 980 px wide; en/ko are 1280). Fixed by D45 (§2.7, §11). Option H1 (both languages' counts) fits in ja (0 px); **H3 (H1 + "both" count) overflows the ja nav by 47 px** and wraps ミュート (`header-H3-ja-1280.png`). At 768 px the nav scrolls in every option (as today).
- **Rating buttons:** 4 × 128 px; one row at ≥ 768 px, two rows at 390 px. The longest interval labels (en "1.3mo", ja "1.3か月後", ko "1.3개월 후") fit on one line in every button; the rows do not change.
- **Hard note:** one line (21 px) at ≥ 768 px; at 390 px two lines in en and ja (42 px), one in ko.
- **Answer side:** one extra line of small readings is 21 px at every width, no horizontal overflow. The card front already shows the Japanese and Korean readings and stays visible on the back (`answer-side-en-390.png`), so only the other target language is new information.
- **Toolbar at 390 px:** the three language buttons with counts and the new-per-day control fit without horizontal overflow (`toolbar-togetherA-*-390.png`).
- **Settings line with the listening setting** (D43; `s3/mocks-final.mjs`, `listening-toggle-*.png`). The line "New a day [10 ▾] · About 25 min a day · Listening cards [On ▾]" needs 434 / 432 / 343 px (en/ja/ko); the content box is 358 px at 390 and 712 px at 1280.

| Width | One language selected (en / ja / ko) | Together, two selects per setting (en / ja / ko) |
|---|---|---|
| 390 | 2 rows / 2 rows / **1 row** (height 58 / 58 / 26 px) | 3 / 2 / 2 rows (85 / 58 / 58 px) |
| 1280 | 1 row in all | 1 row in all |

  No horizontal overflow and no item split in any case. So at 390 the setting does **not** fit on the same row as "New a day" in en and ja: it wraps to a second row of the same line, directly under "New a day", and adds 32 px. This wrapping is the placement specified in §6.2 (the smallest working one: no new control and no new place).

### 2.4 Word data for the new-card order (`data.js` pinned at `59156e1`)

- 12,508 words; **card deck 6,983** (`card_eligible` and two or more characters): Chinese (has `pinyin`) **6,769**, Vietnamese (has `vi`) **4,051**, both 3,837.
- **No Chinese frequency field exists.** `level` is the HSK 3.0 level 1–7 (7 = bands 7–9; source ivankra/hsk30). Vietnamese-only words got a level by `freq_vi` bands (kanji-bridge D27). Deck by level: 172 / 370 / 783 / 795 / 891 / 885 / 3,087.
- `freq_vi` exists for 4,049 of 4,051 Vietnamese cards (missing: 点綴, 忌諱). It is a **proxy**: the frequency of the word's rarest syllable (kanji-bridge D26).
- **The zh bug:** `src/app/data/model.js` sorts `WORDS` by `level`, then `freq_vi`, then `word_id`, and the Cards view uses this one order for every target. Inside each HSK level, Chinese cards with a `freq_vi` come first (level 1: 73 of 172; level 7: 1,297 of 3,028).
- **`freq_vi` alone is a poor order.** By `freq_vi` alone the Vietnamese deck starts 蒔蘿 事実 指事 徐徐 如意 一一 公布 公衆 工事 公公 …, mostly rare or literary words (800 Vietnamese cards carry `lit`). Today's Vietnamese order (level, then `freq_vi`) starts 工人 家人 在家 大学 同学 時間 学生 現在 …. Only 12 of the first 100 words are the same in the two orders. Q8 → D40 (§5.4).
- Known-kanji signal available in the data: a Japanese reading that is not rare (`ja`, `ja_use≠rare`) and a Korean reading that is not rare. Score 0/1/2. Chinese deck 1,208 / 850 / 4,711; Vietnamese deck 361 / 383 / 3,307.

### 2.5 Speech voices

`speechSynthesis.getVoices()` on this PC (Windows): Chromium headless and headed, Chrome and Edge each have **3 zh-CN voices** (Huihui, Kangkang, Yaoyao; local) and **1 vi-VN voice** (An; local). Linux CI has none, so browser tests stub voices (as P7 does today).

### 2.6 False friends today (`src/app/views/ff.js`, `src/app/lib/ff.js`)

- 1,242 words have `false_friend`. Traps by language: zh 959, vi 486 (ko 47; the flashcards offer zh and vi only). 814 of them are also in the card deck.
- "Flashcards" mode: a round is 20 words of one language, ordered by misses (most first), then unseen, then `word_id`. The front shows the non-trap meanings, the back the trap meaning, an example and two buttons ("Not yet" → back of the round, "Got it"). `kb_ffcard` = `{ "<wordId>:<lang>": {miss, ok} }`, with no dates.

### 2.7 Open note 25 and the ja 1280 nav (D45)

Reproduced at 390 px on `5cb96b9` (Glyphs → quiz → levels 1–7 → All → list → quiz): the selected Glyphs tab is clipped on the right by **9.94 px (ja), 8.92 (en), 8.75 (ko)**; no clipping at 1280. The prototype fix of §11 leaves **0.94 / 0 / 0 px** (inside the approved 1 px rounding limit of Note 21). Screenshots `note25-before-*-390.png`, `note25-after-*-390.png`.

**D45 re-measurement** (`s3/d45.mjs`, output `s3/d45.out.txt`). Before = the `5cb96b9` build; after = the §11 fix prototype (the Note 25 function, plus a `ResizeObserver` on `#nav` and its buttons, and the header text written before the count update). Header texts: app v2's text with 4-digit numbers ("今日 20 枚　習得 1,234/6,983"); the H2 text (D33) with typical numbers ("今日 8 枚　習得 1,234/4,051"); the H2 worst case (Together, "今日 420 枚　習得 10,820/10,820"); the same in en/ko. Tabs selected with `element.click()` (no scroll-into-view by the test tool). Numbers are px of the selected tab outside the nav.

| 1280 px | ja | en | ko |
|---|---|---|---|
| nav overflow: app v2 text / H2 typical / H2 worst | **6** / 0 / **25** | 0 / 0 / 0 | 0 / 0 / 0 |
| Glyphs selected, app v2 text: before → after | 6.2 → **0.2** | 0 → 0 | 0 → 0 |
| Glyphs selected, H2 worst: before → after | 25.33 → **0.33** | 0 → 0 | 0 → 0 |
| the other four tabs, every text | 0 → 0 | 0 → 0 | 0 → 0 |
| first load (Cards selected) | 0 → 0 | 0 → 0 | 0 → 0 |
| Glyphs selected at 390, then resized to 1280: before → after | 6.2 / 0 / 25.33 → 0.2 / 0 / 0.33 (by text) | 0 → 0 | 0 → 0 |

| 390 px (header count hidden, so every text gives the same) | ja | en | ko |
|---|---|---|---|
| nav overflow | 315 | 396 | 290 |
| after the fix, each tab selected (Cards / Rules / FF / Reading / Glyphs) | 0 / 0 / 0 / 0 / 0.94 | all 0 | all 0 |
| after the fix, the Note 25 sequence | 0.94 | 0 | 0 |
| Glyphs selected at 1280, then resized to 390: before → after | 315.94 → 0.94 | 395.92 → 0 | 289.75 → 0 |

- With the fix every value is ≤ 0.94 px, inside the unchanged 1 px guard (`NAV_VISIBILITY_OVERFLOW_PX`).
- The H2 text with typical numbers is narrower than app v2's, so ja 1280 does not overflow in the common case. The worst case (Together with 5-digit totals) overflows 25 px, which is why the fix must also run when the header text changes.
- First load never clips today because the app always opens on Cards, the leftmost tab; the fix still runs there.
- A trial where the header text was changed after the count update left 6.2 / 25.33 px after a view switch (the two size changes cancelled out inside one task, so no resize was observed). Hence §11 runs the fix after the header text is written, not only on resize.

## 3. Data model and storage

### 3.1 Card key

`<wordId>:<lang>:<type>`, for example `w00132:vi:r`.
- `lang` ∈ `zh`, `vi` (the target language).
- `type` ∈ `r` (reading card, SRS-15), `l` (listening card, SRS-15), `f` (false-friend card, SRS-16).
- The false-friend card is a third card type. SRS-16 sends learned false friends to the Cards tab as one FSRS; they show a different face (the meaning trap), so they need their own record. The sibling rule (§5.5) treats all cards of one word in one language as siblings.

### 3.2 New localStorage keys (Open note 1)

Every key the app writes after Stage 3. "Sync kind" is the proposal for Stage 4 (PROMPT §6 `progress.kind`).

| Key | Schema | Written when | Reset clears | Sync kind (Stage 4) |
|---|---|---|---|---|
| `kb_fsrs_zh`, `kb_fsrs_vi` | `{ "<wordId>:<type>": CardArray }` (§3.3), one object per language | after every grade, "already know", restore, migration | yes | `fsrs_card` (item = full card key) |
| `kb_revkeys` | `["<card key>", …]` append-only index; position = number used in the log | when a card is first logged | yes | part of `revlog` |
| `kb_revlog_<YYYY-MM>` | `[[offset, keyIndex, grade, duration], …]` (§3.4), one key per UTC month | after every grade | yes | `revlog` (item = month; merged by adding entries, SRS-11) |
| `kb_srs_known` | `["<card key>", …]` cards marked "Already know" | mark, restore | yes | `known` |
| `kb_srs_day` | `{ day:"YYYY-MM-DD", zh:{new:[wordId…], extra:n, base:n, skipped:[key…]}, vi:{…}, ff:{batches:n, items:[key…], new:[key…]} }`. `extra` = new cards added today with "+5"; `base` = the new cards learned without "+5" when the button was last pressed (D51); `ff.items` = every word of today's Learn batches, `ff.new` = those that were new when their batch started (D49). Missing fields count as 0 or empty. `skipped` is the "Skipped today" list (D37), in the order skipped; it empties when the day changes. | on start (new day) and on change | yes (rewritten empty) | `day` (like `kb_newtoday`, Open note 2: rewriting on load is not a change) |
| `kb_srs_cfg` | `{ v:1, newPerDay:{ main:{zh:10, vi:10} }, listening:{ zh:true, vi:true }, retention:0.9 }`. The future learning mode adds its own entry beside `main` (SRS-18). `listening` is the per-language "Listening cards: On / Off" setting (D43; a missing or non-boolean value means On). `retention` is changed only in the owner panel. | settings change | **no** (settings survive, like `kb_lang`), **except** that Reset sets `listening` back to On for both languages (D43) | `setting` |
| `kb_srs_ui` | `{ hardNote:n, logDropped:n }` (how many times the Hard note was shown; log writes lost, §3.7) | when changed | yes | `setting` |
| `kb_debug_log` (D88, 2026-12-22) | Last 200 `{at,event,reason}` diagnostic entries, bounded codes only; device-only and never sent | render reset, sync, runtime error (best effort) | no | not synced; new-key inventory covered by existing N10 |
| `kb_srs_meta` | `{ v:1, migratedFrom:"kb_srs", at:<unix s> }` | once, at migration (§8) | yes | not synced |

Existing keys after Stage 3:

| Key | Stage 3 |
|---|---|
| `kb_srs` | read once by the migration (§8), then **left unchanged** as a backup; never written again except by Reset (cleared). |
| `kb_newtoday` | read once by the migration (today's introduced cards), then no longer used; Reset still writes it empty (so the key keeps today's shape for old tabs). |
| `kb_target` | unchanged values `vi`, `zh`, `both`; `both` now means "Together" (§5.7). |
| `kb_ffcard` | still read to order false-friend batches (missed words first, §7.1). Learn keeps writing it (Again = a miss, the other grades = ok), so the order keeps working (D52). Reset clears it as today. |
| `kb_custom` | unchanged: words added from Reading join each language's deck where the word has that reading, at the end of the new-card order (as in app v2). |
| all others | unchanged. |

### 3.3 Card record (compact)

`CardArray = [dueMin, S, D, state, reps, lapses, step, lastMin]`:
- `dueMin`, `lastMin`: Unix time in **minutes** (UTC), integers; `lastMin` 0 when never reviewed. `dueMin` is rounded to the nearest minute, `lastMin` is rounded **down**, so it is never later than the review (G3-F5);
- `S` (stability, days) and `D` (difficulty) rounded to 4 decimals;
- `state`: ts-fsrs `State` (0 New, 1 Learning, 2 Review, 3 Relearning);
- `reps`, `lapses`, `step` (ts-fsrs `learning_steps`): integers.
- Optional 9th element `born` = 1 on a reading card whose listening card exists (so it is born only once).

Conversion to and from a ts-fsrs `Card` lives in one module with unit tests (round trip). `elapsed_days` and `scheduled_days` are recomputed from `lastMin` and `dueMin`. A card that is new and has never been shown has **no** record: it is a "new card" by absence.

### 3.4 Review log (UTC)

- One entry per grade, in the chunk of the **UTC month** of the review time: `[offset, keyIndex, grade, duration]`.
  - `offset`: seconds since the start of that UTC month (integer). The review time is `monthStart + offset` (UTC).
  - `keyIndex`: position in `kb_revkeys`.
  - `grade`: 1–4 (Again, Hard, Good, Easy); **0** = imported by the migration (`Rating.Manual`, one entry per migrated card at the migration time).
  - `duration`: seconds from showing the card to grading, capped at 120, integer. Used later to calibrate the minutes estimate (§6.8); not used in Stage 3.
- Entries are appended in time order. Practice mode writes nothing (SRS-5).
- **"Last studied"** (SRS notes) = the time of the newest entry of the newest chunk with grade ≥ 1. No separate record. It is shown only in the owner panel in Stage 3.

### 3.5 Derived values (computed, never stored)

- **Mastered** (SRS-17): a card whose S ≥ 21 days. The header counts mastered **reading** cards of the language(s) shown (§6.1).
- **Learned in both languages** (SRS-20): words whose `zh` and `vi` reading cards are both mastered. Shown at the bottom of the completion screen (D34, §6.7).
- **Today's numbers**: from `kb_srs_day` and the queue (§5).

### 3.6 Writing

- `S.set` stays the only writer. Each grade writes the language's card object, the month chunk and (if new) `kb_revkeys`. Expected cost after a heavy year: the card object ≈ 0.4 M characters per language, the month chunk ≤ 0.3 M; acceptable per grade.
- Order of writes: card first, then the log (a failed log write never loses a card state).

### 3.7 Storage guard (D44, was P15)

- After each write, if the total length of all `kb_` keys exceeds **4.0 M characters**, delete the **oldest** `kb_revlog_*` month until it is below 3.5 M, but never the current or previous month. Card records and `kb_revkeys` are never pruned.
- If a log write still fails, the grade stays applied (card written) and a counter `kb_srs_ui.logDropped` increases; the owner panel shows it. Nothing is shown to learners.
- Why: the heaviest scenario reaches 4.0 M after about 13 months. FSRS needs only the card records; the log is for the optimiser, which arrives after Stage 4, when signed-in users keep the full history on the server.
- **Stage 4 requirement (D44, the owner's amendment to P15):** once sync exists, the guard may delete **only log months that the server has confirmed as uploaded**. A month not yet confirmed is never deleted, even above 4.0 M; if space then runs out, the log write is dropped and counted in `logDropped` as above, and the card is still written. Stage 3 has no server, so in Stage 3 the guard works as written above. Recorded as HANDOFF Open note 32.

### 3.8 Reading stored values

- **No stored value may stop the app from starting (G3-F1, owner 2026-12-02).** If one record is bad, only that record is repaired or skipped; the rest is kept. The owner panel counts the skipped ones (§10).
- Unknown or malformed card entries (wrong type, length or state) are skipped, as today's `kb_srs` reader skips non-object values. An impossible number in a record is repaired: an impossible date means due now, S is kept within 0.001–36,500 and D within 1–10. A last review later than the time of grading (the clock was set back) counts as that time. Word ids not in the data are skipped (as today). Corrupt JSON of a whole key behaves as the key being absent (today's `S.get`). `null` values and wrong types throw neither for the new keys nor for the old ones (`kb_custom`, `kb_rules`; Open notes 7 and 9).

## 4. Scheduling

> The FSRS API and configuration below are superseded by D79.

### 4.1 Library and configuration

- `ts-fsrs` **5.4.2** exact pin (D44, was P14), `fsrs(generatorParameters({...}))` with:
  - `w`: the 21 default parameters (§2.1), stored nowhere (the library default), shown read-only in the owner panel;
  - `request_retention`: `kb_srs_cfg.retention` (default **0.90**), changed only in the owner panel (SRS-6, SRS-14);
  - `maximum_interval`: 36,500 (library default);
  - `enable_short_term`: true; `learning_steps`: `['1m','10m']`; `relearning_steps`: `['10m']` (SRS-4);
  - `enable_fuzz`: **true** (D44, was P16). Why: 10 new cards learned together otherwise keep identical intervals and come back on the same days forever, so daily loads come in spikes; Anki also spreads them. Fuzz applies only to intervals of 2.5 days or more; learning steps are exact. Tests stay deterministic because ts-fsrs seeds fuzz from the review time and the card's numbers, and tests use a fixed clock.
- One scheduler instance per retention value; it is recreated when the owner changes the retention.

### 4.2 The SRS module and its API (SRS-8, SRS-18)

New pure modules under `src/app/srs/` with **no DOM access** and the time passed in (`now` as a `Date`), so Vitest can drive them with a fake clock:

| Function | Does |
|---|---|
| `grade(key, rating, { now, duration })` | Applies FSRS to card `key` (creating it if new), writes the card and one log entry, runs the listening-card birth check (§5.6), returns `{ card, intervalMs }`. The four buttons call this; future code calls it the same way (for example with an automatic grade). |
| `preview(key, now)` | The four next intervals (ms) for the rating labels, without writing. |
| `retrievability(key, now)` | R (0–1); `null` for a card that has never been reviewed. |
| `stability(key)` | S in days; `null` for a new card. |
| `memory(key, now)` | `{ R, S, D, state, due, lastReview, reps, lapses }`. |
| `todayQueue(lang, { now, mode = 'main' })` | The ordered queue of §5 for one language. |
| `togetherQueue({ now, mode })` | The interleaved queue of §5.7. |
| `newPerDay(mode, lang)` / `setNewPerDay(mode, lang, n)` | The per-mode, per-language daily new-card number (SRS-18). |
| `listeningOn(lang)` / `setListening(lang, on)` | The per-language listening setting (D43; §5.5, §5.6). |
| `markKnown(key)`, `restoreKnown(key)`, `knownList(lang)`, `skipToday(key, now)`, `undoSkip(key, now)`, `skippedList(lang, now)` | §6.6 (D37). `undoSkip` works for the whole study day; `skippedList` is empty once the day has changed. |
| `addExtraNew(lang, n = 5, now)` | §6.7. |
| `dayKey(now)` | The study day (§4.3). |
| `lastStudied()` | §3.4. |
| `estimate(…)` | §6.8. |

**Preview and grade agree.** The labels under the buttons come from `preview(key, revealTime)`. Grading passes the same `revealTime` as `now`, so the result equals the label even with fuzz. The log time is `revealTime`; `duration` is measured to the click.

### 4.3 The study day (SRS-10)

- `dayKey(now)` = the local calendar date of `now − 4 hours` (device time zone, `Date` local fields). A day runs from 04:00 to 04:00 local time.
- A card is **due today** if its `due` is before the next 04:00 local boundary. Learning and relearning cards (minutes) are due when their time comes, within the day.
- All stored times are UTC (§3.3, §3.4).
- When the day changes while the app is open (checked on each render and on `visibilitychange`), the queue and `kb_srs_day` move to the new day.

### 4.4 Rating

Always the learner's choice after typing (SRS-12). Typing never decides the grade. Keys 1–4 as today.

## 5. Today's queue, per language (SRS-3, SRS-4, SRS-14, SRS-15, SRS-20, SRS-21, SRS-22)

Built by `todayQueue(lang)` for `zh` and `vi` separately.

### 5.1 Contents

1. **Learning and relearning cards** due now (minutes steps), and those due later today (they wait).
2. **Reviews due today**, after the filters of §5.5, **at most 200 per language per day** (SRS-14; per language, D44, was P17). If more are due, sort them by **R now, lowest first**, and take the first 200; the rest stay due (not rescheduled) and compete again the next day, again lowest R first.
3. **Born listening cards** (§5.6) count as reviews for the cap and come after the R-sorted reviews. None while the language's listening setting is Off (D43).
4. **False-friend cards** that graduated (§7) are reviews like the others.
5. **New reading cards**: up to `newPerDay('main', lang)` (default 10) **plus** `kb_srs_day[lang].extra`, minus those already introduced today (`kb_srs_day[lang].new`). Each press of "+5" adds 5 cards for today, also after the daily number was lowered below what was already learned: the places are max(daily number, `base`) + `extra` − introduced (D51). A new card is "introduced" when it is first shown; introduced cards stay in the queue after a reload until graded (as `kb_newtoday` did, kanji-bridge D20). An introduced card that is then skipped or marked "Already know" no longer uses a place (§5.5, D47).

### 5.2 Order while studying

- Learning steps first whenever one is due now; otherwise reviews (in the order above), then new cards. A new card is followed by its learning steps as they come due (1 min, 10 min).
- When nothing is due now but learning cards wait later today, show the next one early if nothing else is left (Anki's "learn ahead"; the 1 min / 10 min steps would otherwise block the end of the session).

### 5.3 "Done"

A language is **done for today** when its queue has nothing due now and no learning card waits for today. The completion screen (§6.7) appears per language.

### 5.4 New-card order (SRS-21; D40)

Decided (D40, Q8 (a)):
- **vi:** `level`, then `freq_vi` (missing last), then the known-kanji score (§2.4, higher first), then `word_id`. This is today's Vietnamese order with the known-kanji score added as a tie-break between equal `freq_vi` values.
- **zh:** `level`, then the highest HSK level among the word's characters (`chars.level`, matched by character; unknown = 99), then the known-kanji score (higher first), then `word_id`. `freq_vi` is not used for Chinese (the bug of §2.4).
- `kb_custom` words come after the deck, in the order they were added (unchanged from app v2).
- The order is computed once per language at start.
- **D113 (2026-12-24):** inside a level, the more common word comes first, before the keys above (`src/app/data/word-freq.json`, made by `scripts/word_freq.py`).
- **D89:** when new cards are chosen, words with no `:card` example in that language move behind all other words (custom words included); each group keeps the order above.

### 5.5 Filters

- **Already know** (`kb_srs_known`): never in any queue. A new card marked "Already know" does not use one of today's new-card places (the same as Skip today, D47): the daily number stays the number of words actually learned, and the note about more reviews (§6.7, D53) ignores it. If it is restored the same day it is shown again today, even when today's places are full.
- **Skip today** (`kb_srs_day[lang].skipped`, D37): not in today's queue; back the next day. It can be undone at any time during the same study day (from the toast, or from the "Skipped today" section, §6.6); an undone card returns to today's queue in its normal place. At the day boundary (§4.3) the list empties and the cards come back by themselves. A skipped new card does not use one of today's new-card places, and comes back as the first new card of the next day. If it is undone the same day it is shown again today even when today's new-card places are full (undoing never hides a card).
- **Siblings** (SRS-15): at most **one card per word and language per study day**. A card is held for the day if a sibling (same word, same language, other type) was graded today, or is also due today and comes earlier in the queue. A held card keeps its `due`; it comes back the next day. Learning steps of the card already started that day are not held.
- **Listening Off** (D43): while `kb_srs_cfg.listening[lang]` is false, every listening card of that language is left out of the queue and of every count (the language buttons, the header, Together, the estimate). Its record is kept unchanged (not deleted, not rescheduled). When the setting is turned On again, the listening cards that are due return to the queue at once, under the same rules as any due review (cap, siblings, lowest R first).
- **No voice** (SRS-15): a listening card of a language is left out of the queue (and out of every count) while `pickVoice(lang)` (`src/app/ui/speech.js`) finds no voice. The voices are read when the queue is built; if the voice list is still empty, the queue is rebuilt on the `voiceschanged` event or after 2 s, whichever comes first, and again whenever a later `voiceschanged` gives a language its voice (G3-F2). The rebuild never replaces a card that is open, so an answer being typed is not lost. A listening card left out stays due; it is not deleted.
- Target filter: a word joins the `zh` system only if it has `pinyin`, the `vi` system only if it has `vi` (as today's `targetOk`).

### 5.6 Listening card birth (SRS-15)

- After `grade()` on a **reading** card, if its S is now **≥ 7 days**, the card has no `born` flag **and the language's listening setting is On** (D43): create the listening card `<wordId>:<lang>:l` as an FSRS new card with `due` = the next study day's start, and set `born` = 1 on the reading card. It is born once; a later lapse of the reading card does not remove it or change it, and the two cards then run independently.
- Born listening cards are not "new cards" of the day (they do not use the new-card places); they go through the learning steps the first time they are shown.
- Migrated cards get their listening card only after their first successful review in Stage 3 (§8), so they are not all born at once.
- **While listening is Off** (D43) no listening card is born and no `born` flag is set. When it is turned On again nothing is created at once: a reading card with S ≥ 7 days and no `born` flag gets its listening card at its next grade, if its S is then ≥ 7 days (the normal rule above).

### 5.7 Together (SRS-20; D35)

- `kb_target = 'both'` becomes **Together**: the two languages' queues are interleaved, one card from each in turn (learning steps that are due go first, from either language). Each language keeps its own settings (new a day, listening), new-card places, cap and "done".
- Each card shows which language it asks for (a small tag above the word, as in `listening-front-*.png`) and has one input (that language).
- The Cards nav count in Together is the zh count plus the vi count (each language's deck), because the two are separate cards now.
- When one language is done, Together continues with the other; when both are done, the completion screen shows both languages.

## 6. The Cards tab

The look of each item is in the screenshots; the wording is in `docs/STAGE3_STRINGS.md`. The layout uses the existing classes (`.seg`, `.pill`, `.rate`, `.done`, `.sub small`, `.tag`).

### 6.1 Header count (SRS-17; D33)

- Decided (D33, option **H2**): `#topstat` keeps its place and shape, with the current language only: "Today {due} · Mastered {learned}/{total}", where `due` = what is left today in the selected language (Together: both), `learned` = mastered reading cards in that language (Together: both summed), `total` = reading cards available in that language (Together: summed).
- `#topstat` stays hidden at ≤ 760 px (app v2). On phones the counts are in the language buttons (§6.2).
- The header text changes width with its numbers (Together with 5-digit totals makes the ja nav overflow 25 px at 1280, §2.7); the nav fix of §11 runs after it is written (D45).

### 6.2 Toolbar (D33, D35, D42, D43)

Decided (D33 toolbar A, D35, D42, D43; `toolbar-togetherA-*.png`, `listening-toggle-*.png`):
- The three buttons of `#target` show today's remaining count: "Vietnamese 8", "Chinese 12", "Together 20" (count in the existing small grey style of the nav counts). A language that is done shows no number.
- `#queueinfo` (the right side): "{n} left · about {m} min" for the selected queue (§6.8).
- A second line, the **settings line**: "New a day [10 ▾] · About {m} min a day · Listening cards [On ▾]" (D42, D43).
  - The settings are those of the selected language. In Together each setting has two selects, one per language, each preceded by the short language label (`lang.short_zh` / `lang.short_vi`, as in `listening-toggle-*` measured in §2.3).
  - **New a day:** choices 0, 5, 10, 15, 20, 30. Changing it updates the estimate at once and today's queue (more places, or no more new cards today if lowered below what was introduced).
  - **Listening cards** (D43): a select with On / Off, default On, stored in `kb_srs_cfg.listening[lang]`. Changing it updates at once the queue (§5.5), the language button's count, the header, `#queueinfo` and the estimate (§6.8). The select is shown even when the language has no voice (the setting is kept for when a voice exists).
  - The settings line is one flex line that **wraps** at narrow widths (`flex-wrap`, row gap 6 px, column gap 14 px). Each item (label + select, the estimate, label + select) never splits. Measured (§2.3): at 390 px, en and ja take 2 rows (the listening setting directly under "New a day"), ko 1 row; in Together at most 3 rows (en); at 1280 px always 1 row; never horizontal overflow. This wrapping is the decided placement; Codex stops and asks only if a fourth row or any horizontal overflow appears.
- **The Already-known link** (D37): one small link at the end of the toolbar (`skipped-list-*`): "Already known ({n})" (`cards.known_link`) and "Skipped today ({n})" (`cards.skipped_link`), joined by `cards.lists_link` when both show. Each part shows only when its list for the selected language (Together: both languages) is non-empty; the link is hidden when both are empty. It opens the Already-known screen (§6.6).
- The progress bar (`#prog`) keeps working on the selected queue.

### 6.3 Front of a reading card

- As today (word, Korean hanja line, Japanese and Korean readings, one input for the card's language, tone hint, "Show answer").
- New: two small text buttons under it: **Already know · Skip today** (§6.6; `already-skip-front-*.png`; D37).

### 6.4 Back of a reading card (SRS-2, SRS-9, SRS-12)

- **Typed-answer difference:** under "You: …", the typed answer is compared with the correct one syllable by syllable, using the existing comparison keys (`viKey`, `pyKey` in `src/app/lib/judge.js`, tone marks optional as today): matching syllables in the existing "right" colour, others in the "wrong" colour and underlined; then "→" and the correct answer with the differing syllables in bold (`answer-side-*.png`). Nothing typed: "No answer" as today. The verdict line ("Correct", or the answer in red) stays.
- **The other target language** in small grey type under the answer: on a vi card "CN 国家 guójiā", on a zh card "VN quốc gia" (short labels `lang.short_*`, as in the False friends view). Only if the word has that reading. Not recorded (SRS-9). The Japanese and Korean readings are already on the card above (§2.3), so they are not repeated (D36).
- **Rating buttons:** the four buttons as today; the small line under each shows `preview()`'s interval (§12: < 60 min "6m", < 24 h "3h", < 30 days "8d", < 365 days "1.3mo", else "2.1y"; one decimal for months and years). The old "soon" label is no longer used.
- **Hard note** (SRS-2): under the buttons, one line in the small grey style, shown on the **first 5 card backs** the learner sees (counted in `kb_srs_ui.hardNote`, all languages together; D36). Reset starts the count again.
- Examples, rule tags, glyph tag, speech buttons and autoplay: unchanged.

### 6.5 Listening card (SRS-15; D38, D43)

- **Front** (`listening-front-*.png`): a tag "Listening · Vietnamese"; the word is played once on **every** showing, also when the same card comes back directly after Again, but not when a setting redraws the open front (the `speak()` of today, independent of autoplay; G3-F3); a large play button and "Play again" (key Space); the line "Listen. Which word is it, and what does it mean?"; "Show answer" (Enter); "Already know · Skip today". No input, no word shown.
- **Back** (`listening-back-*.png`): the reading card's back without the typed-answer lines: word, readings, the answer with its speech button, the other target language, the example, and the four rating buttons with intervals. The learner grades how well they recognised it.
- Mute (`kb_mute`) does not stop the listening card's sound (the learner pressed play or opened the card); it still stops autoplay elsewhere as today (D38).
- Listening cards appear only while the language's listening setting is On (D43, §5.5, §6.2).

### 6.6 Already know and Skip today (SRS-22; D37)

- **Already know**: the card leaves the queue at once and is added to `kb_srs_known`. Its FSRS record (if any) is kept unchanged. A toast "Moved to Already know. Undo" (5 s) offers undo.
- **Skip today**: the card leaves today's queue and is added to `kb_srs_day[lang].skipped`; toast "Skipped until tomorrow. Undo" (5 s) as a shortcut.
- **The Already-known screen** (`already-known-list-*.png`, `skipped-list-*.png`): the toolbar link of §6.2 (shown when either list is non-empty) opens it in place of the card. Two sections, each shown only when it has entries, for the selected language (Together: both):
  1. "Words you already know": word, the answer in that language, card type, and **Restore**. Restore removes the key from `kb_srs_known`; a restored new card is new again; a restored learned card keeps its record and is due if its date has passed.
  2. "Skipped today (N)", with the line "They come back tomorrow.": word, answer, card type, and **Undo** (the `common.undo` word of the toast). Undo is valid for the **whole study day**: it removes the key from the skipped list and the card returns to today's queue (§5.5). At the day boundary (§4.3) the list empties by itself and the cards are back in the queue.
  - "Back to cards" returns to the cards. If the last entry of both sections is restored or undone, the screen stays open with the button only, and the toolbar link disappears.
- Neither writes a log entry.

### 6.7 Completion screen (SRS-5; D34, D36)

Per language (`done-screen-*.png`):
- Title "{Language} is done for today" (Together: one line per language).
- The existing text about adding words from Reading.
- **5 more new cards** (dark pill): adds 5 to `kb_srs_day[lang].extra`; the cards follow at once, also after the daily number was lowered (D51). It can be pressed again and again. It counts for today only: the next study day goes back to the saved daily number of that language.
- **The note** (D53): one line in the "wrong" colour under the buttons, "Expect more reviews from tomorrow.", only when **both** are true: the learner used "+5" today in that language, **and** that day's new cards in that language are **over 20**. A daily number of 30 alone gives no note. Examples (setting, "+5" presses → new cards): 30, 0 → 30: no; 30, 1 → 35: yes; 20, 1 → 25: yes; 10, 2 → 20: no; 10, 3 → 25: yes. It never blocks, and it is counted per language (D44, was P17).
- **Practice mode** (pill): a round of up to 20 reading and listening cards of that language (D52; listening cards only while the listening setting is On and the language has a voice, as in §5.5): today's graded cards first, then the cards with the lowest R. Same front and back, with a tag "Practice · not recorded"; the rating row is two buttons, **Again** (back into the round) and **Good** (next), with no intervals. Nothing is written (no FSRS, no log, no `kb_srs_day`). "End practice" returns to the completion screen.
- "Learned in both languages: N" in small grey type at the bottom (D34; §3.5).

### 6.8 The minutes estimate (SRS-3, SRS-6, SRS-19)

Constants (D44, was P18; Claude may tune them after the owner's first weeks, recorded in HANDOFF):

| Constant | Value | Basis |
|---|---|---|
| `SEC_REVIEW_READING` | 10 s | look, type one reading, check, grade |
| `SEC_REVIEW_LISTEN` | 6 s | listen, show, grade |
| `SEC_REVIEW_FF` | 8 s | read, show, grade |
| `SEC_STEP` | 8 s | one learning-step showing |
| `STEPS_PER_NEW` | 3 | 1m and 10m steps plus the first showing |
| `REVIEWS_PER_NEW` | 7 | §2.2: about 10 log entries a day per daily new card after 3 months, minus 3 steps |
| `LISTEN_PER_NEW` | 7 | §2.2: listening cards roughly double the reviews; **0** if the language has no voice or its listening setting is Off (D43) |

- **"About {m} min a day"** (the setting): `m = newPerDay × (STEPS_PER_NEW×SEC_STEP + REVIEWS_PER_NEW×SEC_REVIEW_READING + LISTEN_PER_NEW×SEC_REVIEW_LISTEN) / 60 + ffPerDay × (STEPS_PER_NEW×SEC_STEP + REVIEWS_PER_NEW×SEC_REVIEW_FF) / 60`, where `ffPerDay` = false-friend cards first graded in the last 7 days ÷ 7 (that language). Rounded to the nearest 5, at least 5. Example: 10 new a day, with a voice, no false friends: 22.7 → **about 25 min**; without a voice, or with listening Off: 15.7 → **about 15 min**.
- **"{n} left · about {m} min"** (today): `(newLeft × STEPS_PER_NEW × SEC_STEP + readingLeft × SEC_REVIEW_READING + listenLeft × SEC_REVIEW_LISTEN + ffLeft × SEC_REVIEW_FF + learningLeft × SEC_STEP) / 60`, rounded up, at least 1. `listenLeft` is 0 while listening is Off (the cards are not in the queue, §5.5).
- The constants are one exported object (the owner panel shows them).

## 7. False friends (SRS-16, SRS-19; D39)

### 7.1 The tab

- `#ffmode` keeps "List" and changes "Flashcards" to **Learn** (`ff-start-*.png`). The language buttons (Chinese / Vietnamese) stay. List mode is unchanged.
- **Learn** start screen: "Today: N batches (M words)" and **Learn 10 words**. Starting a batch takes, up to 10 words (D49): first the unfinished words of that language that are **due now**, then false friends that have no `f` card yet and are not in "Already know", ordered as today's pool (`kb_ffcard` misses first, then unseen, then `word_id`). Unfinished words that still wait for their step are not taken, so a batch always has a card to show. When nothing is due and no new word is left but some words wait, the line "Back in a few minutes: N" stands in place of the button.
- **The card** (`ff-card-back-*.png`): the existing false-friend card face (front: the non-trap meanings; back: the trap meaning in the target language, its speech button and example). The back has the **four rating buttons with intervals** (D39). Grading calls `grade('<wordId>:<lang>:f', …)`, so the in-tab short practice uses the learning steps 1m and 10m.
- A progress line "Batch 1 · 3/10" above the card. "3/10" is the position in the batch (D50): the words of this batch already graded at least once in it, plus one, at most the size of the batch. A word that comes back for its step does not move the number back.
- **Graduation:** a card graduates when, after a grade, its next due is **1 day or more** away (FSRS state Review). It leaves the batch. From the next study day it is reviewed in the **Cards tab** like any other card (§5.1 item 4). Until it graduates it stays in the Learn tab (also on the next days: unfinished words that are due come first in the next batch).
- When the batch has no card due now but some wait for their 1m/10m step, **the batch is done** and the batch-done screen below says how many come back; a waiting card is **not** shown early (D48; unlike the Cards tab, §5.2). Waiting cards come first in the next batch that starts after they are due (D49).
- **Batch done** (`ff-batch-done-*.png`): "Batch done. Words you have learned move to Cards from tomorrow." and, if some wait, "N words come back in a few minutes." Then "Learn 10 words" again.
- **Warning** (SRS-19, D49): when the words newly learned in that language that day (`kb_srs_day.ff.new`, graded at least once) go **over 20**, one line under the button: "Over 2 batches today. Expect more reviews from tomorrow." It never blocks. Batches are not counted for it; `kb_srs_day.ff.batches` is only the number in the progress line.
- False-friend cards in the Cards tab show the same face and count in the estimate (§6.8).
- Sound rules: unchanged. Their mistakes do not create cards.

## 8. Migration from `kb_srs` (SRS-14; D41)

Runs once on start when `kb_srs_meta` is absent and `kb_srs` has at least one valid entry. Pure function `migrateV2(kbSrs, kbTarget, kbNewtoday, now)` with unit tests. A `kb_srs` that is `null`, not an object or unreadable counts as absent: no migration, and the app starts normally. (App v2 stops with an error on `kb_srs = null`, Open note 9; the Cards view no longer reads `kb_srs`, so that crash ends for this key. The other keys of Open note 9 no longer stop the app either, §3.8.)

- **Languages** (D41): `kb_target` `vi` → the `vi` system; `zh` → `zh`; `both` → both. A word is migrated only to a language it has.
- **Mapping** (box `b`, v2 intervals `IV = [0,1,3,7,14,30]` days):

| Box | state | S | D | due | lastReview | reps |
|---|---|---|---|---|---|---|
| 0 | Relearning (3) | 0.212 (w[0]) | 6.41 (initial D of Again) | the old `due` | old `due` − 1 min | 1 |
| 1–5 | Review (2) | `IV[b]` | **5** (neutral; v2 has no grade history) | the old `due` | old `due` − (`IV[b]` days − 1 h) | `b` |

`lapses` = 0, `step` = 0. A missing or impossible `due` means now: anything that is not a number (or a number as text), before 2020, or more than 31 days ahead. App v2 itself writes `due: 0` when the last card of the queue is graded Again (G3-F1). A record whose box is not 0–5 is skipped and counted in the owner panel. The migration never throws, and a repeated run never overwrites an existing card.
- **Resulting next intervals** (simulation `s3/migrate-d5.mjs`, reviewed on the due day; Again / Hard / Good / Easy): box 0: 10m / 15m / 1 d / 1 d; box 1: 10m / 5 d / 7 d / 13 d; box 2: 10m / 8 d / 11 d / 18 d; box 3: 10m / 17 d / 23 d / 38 d; box 4: 10m / 32 d / 45 d / 71 d; box 5: 10m / 63 d / 85 d / 133 d. A box-5 card 40 days overdue: R 83 %, Good → 125 d. With D = 2.12 (the initial D of Good) the intervals would be about 40 % longer (for example box 1 Good 10 d); D = 5 is the safer choice.
- **Mastered** after migration: only box 5 (S = 30) counts. Today's "Learned" counts box ≥ 3, so the header number goes **down** for existing learners. The owner accepted this (D41).
- **Today**: `kb_newtoday.ids` of today become `kb_srs_day[lang].new` for the migrated language(s).
- **Log**: one entry with grade 0 per migrated card, at the migration time.
- `kb_srs_meta` is written last. `kb_srs` and `kb_newtoday` are left as they are.

## 9. Reset

- The Reset button keeps its look and its two-step confirm ("Press again to reset"); `reset-confirm-unchanged-*.png`.
- It clears, in addition to today's keys (`docs/STAGE1_INVENTORY.md`): `kb_fsrs_zh`, `kb_fsrs_vi`, `kb_revkeys`, every `kb_revlog_*`, `kb_srs_known`, `kb_srs_ui`, `kb_srs_meta`, and writes an empty `kb_srs_day` for today. It also writes `kb_srs` = `{}` (as today), so the migration does not run again.
- It keeps `kb_lang`, `kb_srs_cfg` (settings), `kb_target`, `kb_mute`, `kb_auto`. **Exception (D43):** Reset writes `kb_srs_cfg.listening` = `{ zh:true, vi:true }` (listening back to On); `newPerDay` and `retention` stay.
- The skipped list is part of `kb_srs_day`, so Reset empties it too.

## 10. The owner panel (developer layer; SRS-6, SRS-23)

Decided (D44, was P19): `/app/#owner` opens an extra panel at the top of the main area; no link, no button and no string anywhere else. It is English only (it is not part of the learner UI and its text is not in the i18n catalog; the key-use and hard-coded-text checks exclude `src/app/owner/`). Everything it changes is local to this browser.

Stage 3 content:
- ts-fsrs version and model (`FSRSVersion`), the 21 parameters (read-only), learning and relearning steps, fuzz, maximum interval.
- **Desired retention**: a number field 0.70–0.99 (default 0.90), saved in `kb_srs_cfg.retention`.
- Per language: cards by state, mastered, due today, held by the cap, known, skipped today, **the listening setting (On / Off, D43; read-only here, changed in the Cards toolbar)**, listening cards (born, hidden because the setting is Off, hidden for no voice).
- A card lookup by word (kanji) and language: R, S, D, state, due, last review, reps, lapses, and its log entries.
- The minutes-estimate constants (§6.8).
- Storage: characters used by `kb_` keys, the log months, `logDropped`, the migration (when, how many `kb_srs` records, how many skipped) and the number of skipped card records per language (§3.8).
- "Last studied" (§3.4).
- **Export the review log** (a JSON file download of `kb_revkeys` and all chunks). No import, no optimiser (SRS-23).

The PROMPT §8 owner screen with sign-in protection comes with Stage 4/5.

## 11. Open note 25 and D45 (tab clipping) and Open note 31 (build quirk)

- **Note 25 (D30) and D45:** one function, `keepSelectedTabVisible()`, keeps the selected nav tab fully visible inside `#nav`: if its right edge is more than 0.5 px beyond the nav's right edge, increase `nav.scrollLeft` by the overflow rounded up; if its left edge is more than 0.5 px before the nav's left edge, decrease it likewise. Only `#nav.scrollLeft` changes (never the window scroll, never `scrollIntoView`). It runs:
  1. after `updateCounts()` writes the counts (Note 25);
  2. after the header count (`#topstat`) is written, so `render()` writes the header **before** `updateCounts()` (as today) and the function runs after both (D45);
  3. on first load, after the first render (D45);
  4. whenever `#nav` or one of its buttons changes size: a `ResizeObserver` on `#nav` and on each nav button (window resize, phone rotation, web fonts arriving) (D45). Adjusting `scrollLeft` changes no size, so it cannot loop.
  - Prototype result (§2.7): every case ≤ 0.94 px at 390 and 1280 in ja/en/ko, including the ja 1280 overflow (6.2 → 0.2 px with app v2's text; 25.33 → 0.33 px with the worst-case H2 text).
- **Note 31:** Codex may make the build's app-page check compare the file path relative to the Vite root (`app/index.html`), so a clone folder named `app` builds. No visible effect; record it in HANDOFF.

## 12. Strings

All new and changed visible strings, with keys and en/ja/ko drafts: `docs/STAGE3_STRINGS.md`. Codex copies them into `src/i18n/{en,ja,ko}.json` without changing a character. All rows are approved (D33–D45) except the ★ rows of the new D37 and D43 keys, which the owner checks on the screenshots `skipped-list-*` and `listening-toggle-*` before Codex reaches step 5 (§15). Every row is seen again on the review screenshots at the gate (§13.4). The owner panel (§10) is not in the catalog.

## 13. Tests

Machine safety as before: one worker; never a build and a headless browser at the same time; close what you start.

### 13.1 Vitest (new files under `tests/unit/srs/`)

All with an injected clock (`now` arguments) and, where code reads the clock, `vi.useFakeTimers()` + `vi.setSystemTime()`; a local-time-zone fixture (`process.env.TZ` set per test file, at least `America/New_York` and `Asia/Tokyo`).

| Area | Cases (each a separate test) |
|---|---|
| Record format | CardArray ↔ ts-fsrs Card round trip; malformed entries skipped; log chunk append and month change at the UTC month boundary; `kb_revkeys` indices stable |
| Scheduler | grades 1–4 on new, learning, review and relearning cards give the ts-fsrs results; `preview` equals `grade` for the same `now` with fuzz on; R = 0.90 at `lastReview + S`; `retrievability`/`stability` of a new card are `null` |
| Day boundary | 03:59 and 04:00 local belong to different days; a card due 03:30 tomorrow is due today; DST change days in New York |
| Cap | 250 due → 200 in the queue, the lowest R first; the next day the rest compete again, lowest R first; learning cards and new cards are not capped |
| Siblings | reading and listening of one word due the same day → one shown, the other held to the next day; a sibling graded today holds the other; the learning steps of the started card are not held; different languages are independent |
| Birth | S crossing 7 d creates one listening card due the next study day; a lapse and a second crossing do not create another; migrated cards do not create one until their next review |
| New cards | 10 per language; `extra` adds 5 each time, also after the number was lowered (D51); the five examples of D53; introduced cards survive a reload; lowering the setting below the introduced number shows no more new cards; per-mode values (`main`, a test mode) are independent |
| Order | the zh order has no `freq_vi` influence (a fixture where `freq_vi` would reorder); vi order as §5.4; the known-kanji score only breaks ties; custom words last |
| Already know / Skip (D37, D47) | known never queued, restore returns it; a new card marked Already know does not use a new-card place (D47); skip returns the next day; a skipped new card does not use a place; `skippedList` lists today's skipped cards per language in skip order; `undoSkip` at 09:00 and at 03:59 the next calendar day (same study day) returns the card to today's queue; `undoSkip` after 04:00 does nothing and the card is in the queue anyway; the skipped list is empty after the day boundary; an undone new card is shown even when today's places are full; Reset empties the list |
| No voice | listening cards absent from the queue and the counts when `pickVoice` returns nothing; present again when it does |
| Listening setting (D43) | default On (missing `listening` key, missing language, non-boolean value); Off → that language's listening cards absent from the queue, the counts and Together, the other language unaffected; Off → no birth and no `born` flag when a reading card reaches S ≥ 7 d; Off keeps every listening record byte-identical; On again → due listening cards back in the queue the same moment; On again → a reading card with S ≥ 7 d and no `born` flag gets its listening card at its next grade, not before; estimate with Off uses `LISTEN_PER_NEW` = 0 (10 new: 15 min); Reset → On for both languages, `newPerDay` and `retention` kept |
| Together | strict alternation when both have cards; learning steps first; one language done → the other continues; settings stay per language |
| False friends | batch of 10; waiting cards are not shown early; a new batch takes the words due now first, then new words, never the waiting ones (D49); the position moves forward with each word (D50); graduation at next due ≥ 1 d; graduated cards appear in the Cards queue from the next day, not the same day; over 20 newly learned words in one language flags the warning |
| Migration | every box, missing `due`, `kb_target` vi/zh/both, a word without the target reading, `kb_newtoday` carried, grade-0 log entries, runs once |
| Reset | every key of §9 cleared or kept as listed |
| Estimate | the §6.8 formulas with the examples (25 min, 15 min) |
| Storage guard | pruning above 4.0 M keeps the current and previous months and all cards |

### 13.2 Playwright (browser)

- **Cards** (new `tests/browser/cards.spec.js`): with a fixed clock (`page.clock`) and seeded storage: the four labels match `preview`; typed-answer difference; other-language line; Hard note on the first 5 backs only; grade → next card; reload keeps today's state; completion screen; "5 more" and the note of D53; practice mode writes nothing (storage equal before and after); Already know / Skip / Undo / list / Restore; Together alternation and tags; the toolbar counts; the header (≥ 761 px) and its absence at 390 px; listening card with a stubbed voice, and no listening card with no voice; day change at 04:00 with the clock moved.
- **False friends** (extend the existing spec): Learn batch, 4 buttons, graduation, Cards tab review the next day, the warning over 20 new words (D49), the next batch while all words wait, the progress line (D50).
- **Migration** in the browser: seeded `kb_srs` + `kb_target` → expected `kb_fsrs_*` and the header numbers.
- **Skipped list** (D37, in `cards.spec.js`): skip two cards → the toolbar link shows "Skipped today (2)" → the screen lists them under "Skipped today" with Undo → Undo returns the card to the queue → move the clock past 04:00 → the list and the link part are gone and the cards are in the queue; the link is hidden when both lists are empty; the toast's Undo still works.
- **Listening setting** (D43, in `cards.spec.js`, stubbed voice): the select shows On by default per language; Off → no listening card shown, the language button count and the estimate drop, `kb_srs_cfg.listening` is written; On → the due listening card comes back; Together shows two selects; Reset → On. Layout at 390 px in en/ja/ko: the settings line has no horizontal overflow, at most 2 rows with one language and at most 3 in Together, and no item split (§6.2).
- **Note 25 and D45** (nav visibility; the unchanged guard `NAV_VISIBILITY_OVERFLOW_PX` = 1):
  - the Note 24 sequence at 390 px in ja/en/ko passes the guard **after** the count changes;
  - at 1280 and 390 px in ja/en/ko, each of the five tabs selected with `element.click()` (no scroll by the test tool) passes the guard, with the header set to the worst-case H2 text of §2.7 (seeded storage giving 5-digit totals, or a fixture);
  - first load at 1280 and 390 passes the guard;
  - Glyphs selected at 1280, viewport resized to 390 (and back): the guard passes after the resize;
  - ja 1280: with Glyphs selected and the nav overflowing, `#nav.scrollLeft` > 0 and the window scroll unchanged.
- **Together nav count** (D46, in `cards.spec.js`): the Cards nav count in Together equals the zh count plus the vi count (10,820 with the current data). **Already know** (D47): marking 3 of today's new cards "Already know" leaves 10 new words to learn.
- **Console errors**: 0 in every new test (existing helper).
- Existing i18n and site tests stay; update only the ones whose Cards text or counts change, and list each change in HANDOFF.

### 13.3 Parity with app v2

- The **Cards view** no longer needs a pixel match with app v2 (SRS notes, "Fix together"). Every parity checkpoint taken while the Cards view is shown is no longer compared. Tests made only of Cards checkpoints (P1-01..07, P3, P8, the Cards parts of P6 and P7) are replaced by §13.2 tests. Tests that start on the Cards view and then move on (P1-08 onward, P2, P4, P5, P1-reset-filled) keep all their other checkpoints. For P4/P5 (corrupt or unavailable storage), §13.2 adds a Cards check: the app starts, shows a card or the completion screen, and has 0 page errors.
- Keep the parity suite for **Sound rules, False friends (List mode), Reading and Glyphs**, the footer and About, with these normalisations only:
  - **N8** `#topstat`: text ignored (its wording and numbers change), geometry still compared;
  - **N9** the False friends mode button label ("Flashcards" → "Learn"; text only);
  - **N10** storage snapshots ignore the keys of §3.2 (new) and `kb_newtoday`;
  - **N11** the nav's `scrollLeft` (Note 25 and D45 fix), at every width; the guard of §13.2 replaces the comparison.
  - **N12** (D46) the text of `#count-cards` when `kb_target` is `both`: on both pages it is set to the same text (the new app's) before measuring, with the technique of N8, because in Together the nav count is the zh count plus the vi count (§5.7: 10,820; app v2: 3,837). Geometry is still compared. The value is tested by a separate non-parity browser test (§13.2).
  - **N14** (D91) the highlight in a Japanese example translation: on the new page, only the `mark[data-ja]` inside `.example .translation` is unwrapped (its text stays) while measuring, and the same mark is put back around the same nodes afterwards, because app v2 has no such mark. The source-sentence `<mark>` and every other element are compared as before. The highlight is tested by `tests/browser/ja-highlight.spec.js`. (N13 is in `STAGE3_1_SPEC.md`.)
- False friends **Learn** mode is not compared (new behaviour). P1-17..27 keeps the List-mode checkpoints; its flashcard checkpoints move to the §13.2 tests.
- Any other difference found is a defect or a question (§16), never a new normalisation by Codex.

### 13.4 Review screenshots

Extend `tests/browser/i18n-shots.spec.js` (or a new `stage3-shots.spec.js`) to capture, in en/ja/ko at 390 and 1280: the header, the toolbar, a card front, a card back with intervals and the Hard note, a listening front and back, the completion screen with the warning, the Already-known screen with the "Skipped today" section, the toolbar settings line with the listening setting (one language and Together), practice mode, the False friends Learn start, card and batch-done screens. Saved under `test-results/stage3-shots/` and attached to the report. The owner reviews them at the gate.

### 13.5 Time budget

CI `build-and-test` has a 30-minute limit and the browser step takes about 16 min today. New browser tests must add **≤ 6 min** in CI. If more is needed, stop and ask (§16) before changing CI.

## 14. Done when (the Stage 3 gate checks each item with evidence)

Comparisons prefer "the same as before" over absolute numbers (D32).

1. Commits follow §15; only the files listed per step change; `package.json` adds exactly `"ts-fsrs": "5.4.2"`.
2. Fresh `npm ci && npm test` passes locally; CI green on the last commit.
3. Vitest covers every row of §13.1.
4. Parity: every non-Cards checkpoint is equal to app v2 under N1–N12 only (no other normalisation added).
5. The §13.2 browser tests pass; 0 console errors.
6. Note 25 and D45: the 390 px sequence passes the unchanged 1 px guard after the count changes; every tab at 390 and 1280 px in ja/en/ko passes it with the worst-case header text, on first load and after a resize (§13.2). The measured values are recorded in HANDOFF next to §2.7's.
7. Migration: a copy of the owner's real `kb_srs` (exported by the owner from the browser, not committed) migrates with the §8 numbers; the header count before and after is recorded.
8. Storage: a generated one-year heavy history (§2.2) fits, and the guard behaves as §3.7 (unit test + one browser check).
9. D37 and D43 behave as §5.5, §5.6, §6.2 and §6.6 say (unit and browser tests of §13.1–§13.2); the settings line meets the §6.2 bounds at 390 px.
10. All strings come from `docs/STAGE3_STRINGS.md` as approved (including the owner's answer on the two ★ groups); key-use and hard-coded-text checks pass; the owner panel is the only English-only exception.
11. Review screenshots (§13.4) inspected by Claude; approved by the owner on the preview.
12. Preview: the branch preview equals a local build of the last commit (as Stage 2 item 13).
13. Production after merge (as Stage 2 item 15).

## 15. Work order for Codex (small commits; `[Codex] Stage 3:` prefix; push `stage3-learning` only)

Each step ends with `npm test` passing (or the part of it the step touches plus `npm run test:unit`, with the full suite at steps 4, 7 and 9) and a HANDOFF entry.

1. **Dependency and records:** add `ts-fsrs` 5.4.2; `src/app/srs/store.js` (keys, CardArray, log chunks, guard) and unit tests. No UI change.
2. **Scheduler core:** `src/app/srs/scheduler.js` (§4), `day.js` (§4.3), unit tests. No UI change.
3. **Queues:** `queue.js` (§5: cap, siblings, birth, new cards, order, filters including Skip today for the whole day (D37) and Listening Off (D43), Together), `order.js` (§5.4), `estimate.js` (§6.8, with `LISTEN_PER_NEW` = 0 when Off), the `kb_srs_cfg.listening` setting, unit tests. No UI change.
4. **Migration and reset:** `migrate.js` (§8), Reset (§9, including listening back to On), unit tests; full `npm test`.
5. **Cards tab, reading cards:** wire `src/app/views/cards.js` to the SRS module; header (§6.1), toolbar with the settings line (§6.2; the listening select is wired in step 6), front/back (§6.3, §6.4), Already know / Skip and the Already-known screen with the "Skipped today" section (§6.6), completion and practice (§6.7); strings; parity changes N8, N10 and the Cards removal; browser tests.
6. **Listening cards** (§6.5) with voice stubs, and the listening setting in the settings line (§6.2, D43); tests.
7. **False friends** (§7) and N9; tests; full `npm test`.
8. **Owner panel** (§10); **Note 25 and D45** fix (§11) and N11; Note 31 if done; tests.
9. **Review screenshots** (§13.4), HANDOFF evidence, full `npm test`, CI green; then Claude's gate.

## 16. CODEX DECISION RULES

Every Codex prompt starts with the working-folder check (top of this file).

**Codex decides alone, then records the decision in HANDOFF ("Test-harness additions" or the step's entry) and continues:**
- test waits, retries, timeouts within the existing limits, logging, fixtures, test data, seeded storage and test setup that do not change what learners see or how the app behaves;
- internal module names, file splits and helper functions inside `src/app/srs/` and `src/app/owner/`, as long as the API of §4.2 exists;
- the exact markup structure of new elements, as long as it uses the existing classes and matches the approved screenshots;
- the build-only fix of Open note 31.

**Codex stops and asks (writes the question in HANDOFF, then stops that part of the work) only for:**
- anything learners can see that this spec or the approved screenshots do not fix (layout, colour, order, a new element);
- app behaviour not fixed by this spec;
- wording (any string not in `docs/STAGE3_STRINGS.md`, or a change to one);
- a parity exception or normalisation beyond N1–N12;
- any tolerance value;
- removing or weakening any check;
- a conflict between this spec, the design notes (SRS-1 … SRS-23), the decisions D33–D45 and the code.

**Non-urgent questions** (they block nothing now) are written under "Open notes" and asked together at the end of the step or at the gate. Codex continues with the rest.

## 17. Traceability: SRS-1 … SRS-23 and D33–D53

| Decision | Implemented in |
|---|---|
| SRS-1 FSRS with ts-fsrs (MIT) | §2.1, §4.1 (P14: 5.4.2, MIT) |
| SRS-2 Four buttons, "next in N" under each, one-time Hard note | §4.4, §6.4 |
| SRS-3 Daily goal = new cards, 10, "about N min a day" | §5.1 item 5, §6.2, §6.8 |
| SRS-4 Cards tab is today's study; reviews (cap) + new; done; Again returns 1m/10m | §4.1 steps, §5.1–§5.3, §6.7 |
| SRS-5 After done: "+5" (repeatable; the note as in D53), practice not recorded; other tabs as before | §6.7, §3.4 |
| SRS-6 Layers: learners see "N left · about N min", change new/day; owner tunes FSRS | §6.2, §6.8, §10 |
| SRS-7 Review history in localStorage, to the server in Stage 4 | §3.2, §3.4, §3.7 |
| SRS-8 Future learning mode on the same system | §4.2, §3.2 (`kb_srs_cfg.newPerDay` per mode) |
| SRS-9 Records per target language; key word × language × type; passive exposure not recorded | §3.1, §3.2, §6.4 |
| SRS-10 Day starts 04:00 local; UTC times | §4.3, §3.3, §3.4 |
| SRS-11 One device at a time; full history kept and merged by adding | §3.2 (sync kinds), §3.4 |
| SRS-12 Always self-graded; show the typed difference | §4.4, §6.4 |
| SRS-13 No streaks or badges | §1 (out of scope) |
| SRS-14 No presets; retention owner-only (90 %); cap 200, lowest R first; box → S migration | §4.1, §5.1 item 2, §8, §10 |
| SRS-15 Reading and listening cards; separate records; listening born once at S ≥ 7 d; independent after; never same day; no voice → none | §3.1, §5.5, §5.6, §6.5 |
| SRS-16 Cards tab collects reviews; FF learned in batches of 10, graduate at ≥ 1 d; `kb_ffcard` becomes the learning place; sound-rule mistakes not cards | §3.1 (type `f`), §5.1 item 4, §7 |
| SRS-17 Mastered = S ≥ 21 d; header count | §3.5, §6.1, §8 |
| SRS-18 Grading API from code; R and S functions; new/day per mode | §4.2 |
| SRS-19 FF: no fixed number; warning over 20 new words (D49); counted in the estimate | §7.1, §6.8 |
| SRS-20 zh and vi separate systems; own new/day, today, done; "Both" = opt-in "Together"; "learned in both" shown if the owner chooses | §5, §5.7, §6.1, §6.2, §3.5, Q2 |
| SRS-21 Frequency in the target language first; zh bug fixed; known kanji only as a weak tie-break | §2.4, §5.4, Q8 |
| SRS-22 Already know (list, restorable) and Skip today (undoable, back next day) | §5.5, §6.6 |
| SRS-23 No optimiser in Stage 3; log only | §1, §10 |
| "Fix together": Open note 25 | §11, §13.2, §13.3 N11 |
| "Remember": visible items asked first; Reset clears new records; key list; last studied from the log | §19, `docs/STAGE3_STRINGS.md`; §9; §3.2; §3.4 |
| "How we work" (D32) | §2 (measured first), §16, §19 |
| "Later": optimiser, break-aware return, Glyphs flashcards | §1 (out of scope) |

**The owner's decisions of 2026-12-01 (D33–D45):**

| Decision | Implemented in |
|---|---|
| D33 Header: selected language only; each language button shows its count (Q1 (a)) | §6.1, §6.2, §13.2 |
| D34 "Learned in both languages: N" at the bottom of the completion screen (Q2 (b)) | §3.5, §6.7 |
| D35 "Both" becomes "Together" (Q3 (a)) | §5.7, §6.2, `docs/STAGE3_STRINGS.md` §2 |
| D36 Card back and completion screen as drafted (Q4 (a)) | §6.4, §6.7 |
| D37 "Skipped today" section with Undo all day; link when either list is non-empty; toast stays; empties at the day boundary (Q5 (b)) | §3.2 (`kb_srs_day`), §4.2, §5.5, §6.2, §6.6, §9, §13.1, §13.2, §14 item 9, `skipped-list-*` |
| D38 Listening card as drafted; Mute does not silence it (Q6 (a)) | §6.5 |
| D39 "Flashcards" becomes "Learn"; batches of 10; four buttons (Q7 (a)) | §7 |
| D40 New-card order as §5.4 (Q8 (a)) | §5.4, §13.1 (Order) |
| D41 Migration to the selected language(s); Mastered goes down at first (Q9 (a)) | §8 |
| D42 "New a day [10 ▾] · About N min a day" in the toolbar (Q10 (a)) | §6.2, §6.8 |
| D43 "Listening cards: On / Off" per language, default On (Q11 (b)) | §2.3 (fit), §3.2 (`kb_srs_cfg`), §4.2, §5.1, §5.5, §5.6, §6.2, §6.5, §6.8, §9, §10, §13.1, §13.2, §14 item 9, `listening-toggle-*` |
| D44 P14–P19 accepted; P15 amended for Stage 4 | §2.1, §3.7, §4.1, §5.1, §6.7, §6.8, §10, §18; HANDOFF Open note 32 |
| D45 ja 1280 nav overflow fixed with the Note 25 method, also on first load and resize | §2.3, §2.7, §6.1, §11, §13.2, §13.3 N11, §14 item 6 |
| D46 N12: the Together nav count is ignored in parity when `kb_target` is `both`; its value has its own test (QB3) | §5.7, §13.2, §13.3 N12 |
| D47 "Already know" uses no new-card place, as Skip today (QB1) | §5.1 item 5, §5.5, §13.1, §13.2 |
| D48 Learn keeps the batch-done screen; waiting cards come first in the next batch (QB2) | §7.1 |
| D49 "Learn 10 words": due words first, then new ones; the warning counts newly learned words per language, not batches (GQ1) | §3.2, §7.1 |
| D50 The progress line is the position in the batch (GQ2) | §7.1 |
| D51 "+5" always adds 5 for today (GQ3) | §3.2, §5.1 item 5, §6.7 |
| D52 Practice includes listening cards; Learn keeps writing `kb_ffcard` (GQ4) | §3.2, §6.7 |
| D53 The note about more reviews: only with "+5" and over 20 new cards (replaces the fixed rule of SRS-5 in Cards) | §6.7 |

## 18. Proposals: accepted (D44)

The owner accepted P14–P19 on 2026-12-01 as **D44**, with one amendment to P15: in Stage 4 the storage guard may delete only log months that the server has confirmed as uploaded (§3.7; HANDOFF Open note 32). The table stays as the record of the proposals.

| # | Proposal | Why |
|---|---|---|
| P14 | `ts-fsrs` **5.4.2**, exact pin (FSRS-6, 21 parameters). | MIT, no dependencies, smaller; 6.x defaults to FSRS-7 and pulls in a BSD-3-Clause package (§2.1). |
| P15 | Compact storage (§3.3, §3.4) with the storage guard (§3.7). | The verbose format overflows localStorage in weeks; the compact one fits a heavy year in 3.6 M of 5.2 M (§2.2). |
| P16 | Fuzz **on**. | Spreads cards learned together; deterministic with a fixed clock (§4.1). |
| P17 | The review cap (200) and the "> 20 new" warning count **per language**. | SRS-20 makes the two languages separate systems. |
| P18 | The minutes-estimate constants of §6.8. | From the §2.2 simulation; the log's `duration` allows calibration later. |
| P19 | The owner panel at `/app/#owner`, English only, not linked. | Owner-only tuning without sign-in (Stage 4/5 adds protection). |

## 19. Questions for the owner: answered 2026-12-01

**The owner's answer (2026-12-01): "all recommendations".** The app chat (architect) reviewed the draft before the answer, recommended (b) for Q5 instead of the draft's (a), and added Q11. The answers:

| Question | Answer | Decision |
|---|---|---|
| Q1 Where today's counts are shown | (a) header: selected language only; counts in the language buttons | D33 |
| Q2 "Learned in both languages" | (b) bottom of the completion screen | D34 |
| Q3 How "do together" looks | (a) "Together" button | D35 |
| Q4 Card back and completion screen | (a) as drafted | D36 |
| Q5 Already know and Skip today | **(b)** the list also has a "Skipped today" section with Undo all day (the architect's recommendation) | D37 |
| Q6 Listening card | (a) as drafted; Mute does not silence it | D38 |
| Q7 Learning false friends | (a) "Learn", batches of 10, four buttons | D39 |
| Q8 New-card order | (a) as §5.4 | D40 |
| Q9 Moving existing progress | (a) to the selected language(s) | D41 |
| Q10 New cards a day and minutes | (a) in the toolbar | D42 |
| Q11 (added by the architect) Can listening cards be turned off? | **(b)** yes: "Listening cards: On / Off" per language, default On | D43 |
| P14–P19 | accepted; P15 amended for Stage 4 | D44 |
| The ja 1280 nav overflow (6 px, app v2) | fixed with the Note 25 method | D45 |

The questions as they were asked stay below as the record. Each points to the screenshots in `<home>\kb-stage3-shots\` (each name exists for en/ja/ko at 390 and 1280).

**Q1 (VISIBLE) — Where today's counts are shown.**
- (a) **Header shows the selected language only** ("Today 8 · Mastered 1,234/4,051", same shape as now), and each language button in the Cards tab shows its own count ("Vietnamese 8 · Chinese 12 · Together 20"). Files: `header-H2-*`, `toolbar-togetherA-*`.
- (b) Header shows both languages at once ("Today CN 12 · VN 8 · Mastered 1,234"). Files: `header-H1-*`.
- (c) Like (b) plus "Both 456". Files: `header-H3-*` (in Japanese at 1280 it cuts off the Glyphs tab and wraps ミュート).
- **Rec. (a).** Phones hide the header count anyway (since app v2), so the language buttons are the only place that works on every screen. Showing one language in the header avoids "you must do both every day" (SRS-20), and it fits in every language.

**Q2 (VISIBLE) — The "learned in both languages: N" count.**
- (a) Do not show it.
- (b) Show it in small grey type at the bottom of the completion screen. File: `done-screen-*`.
- (c) Show it in the header (Q1 (c)).
- **Rec. (b).** It is encouraging after finishing, costs no header space, and is computed from the two records (no new data).

**Q3 (VISIBLE) — How "do together" looks.**
- (a) The third language button "Both" becomes **"Together"** (まとめて / 함께). Choosing it mixes the two queues; each card shows a small language tag. File: `toolbar-togetherA-*`.
- (b) Two language buttons only, plus a separate button "Do both together". File: `toolbar-togetherB-*`.
- **Rec. (a).** One control, as today; the stored setting (`kb_target = both`) carries over.

**Q4 (VISIBLE) — The card back and the completion screen** (wording in `docs/STAGE3_STRINGS.md` §3.2–§3.4).
- The interval under each button: en "6m / 8d / 1.3mo / 2.1y", ja "6分後 / 8日後 / 1.3か月後 / 2.1年後", ko "6분 후 / 8일 후 / 1.3개월 후 / 2.1년 후". Files: `rating-days-hardnote-*`.
- The Hard note, shown on the **first 5** card backs. Files: same.
- The answer side adds only the **other target language** (the Japanese and Korean readings are already on the card above). File: `answer-side-*`.
- The completion screen: "5 more new cards", "Practice mode" (practice uses two buttons, Again / Good, and records nothing). File: `done-screen-*`.
- (a) as drafted; (b) your changes. **Rec. (a).**

**Q5 (VISIBLE) — Where "Already know" and "Skip today" live.**
- (a) Two small text buttons under the input on the card front; "Undo" in a short message at the bottom; the "Already known (N)" list opens from a small link in the Cards toolbar, with a Restore button per word. Files: `already-skip-front-*`, `already-known-list-*`.
- (b) As (a), but the list also shows today's skipped cards (so Skip can be undone later in the day, not only from the message).
- (c) Both actions in a "⋯" menu on the card instead of visible buttons.
- **Rec. (a).** Visible but quiet, one tap; the list only appears once something is in it.
- **Answered (b)**, on the architect's recommendation: SRS-22 lets Skip today be undone until the next day, so a toast alone is not enough (D37).

**Q6 (VISIBLE + BEHAVIOUR) — The listening card.**
- (a) The word plays by itself when the card appears; a play button and "Play again"; no typing; "Show answer" shows the word, readings, the example and the four buttons. A born listening card is first shown the next day, after the due reviews. Mute does not silence listening cards. Files: `listening-front-*`, `listening-back-*`.
- (b) As (a), but the learner types the reading they heard before showing the answer.
- (c) As (a), but with Mute on, listening cards are not shown (like having no voice).
- **Rec. (a).** Listening is about recognising the sound; typing makes it a second reading card. Note: listening cards roughly **double** the daily reviews in the long run (§2.2); the minutes estimate includes them.

**Q7 (VISIBLE + BEHAVIOUR) — Learning false friends.**
- (a) "Flashcards" becomes **"Learn"**; batches of 10; the card uses the **four** rating buttons with intervals (the same as the Cards tab), so the 1m/10m practice works and Hard/Easy help FSRS. Files: `ff-start-*`, `ff-card-back-*`, `ff-batch-done-*`.
- (b) As (a), but keep the two buttons "Not yet / Got it" (mapped to Again / Good).
- **Rec. (a).** The same buttons everywhere, and the cards later reviewed in the Cards tab use four buttons anyway.

**Q8 (BEHAVIOUR) — New-card order.** The data has no Chinese frequency, and `freq_vi` is a rough proxy (§2.4).
- (a) **vi:** HSK/frequency level first, then `freq_vi` (today's order). **zh:** HSK level, then words made of easier characters first (character HSK level). Known kanji only breaks ties. First Vietnamese words: 工人 家人 在家 大学 同学 時間 学生 現在 …
- (b) **vi:** `freq_vi` first, as SRS-21 reads literally. First Vietnamese words: 蒔蘿 事実 指事 徐徐 如意 一一 公布 公衆 … (rare and literary words first).
- **Rec. (a).** It keeps "frequent in the target language first" (the level bands for Vietnamese-only words come from `freq_vi`), without the proxy's bad picks. The zh bug is fixed in both options.

**Q9 (BEHAVIOUR) — Moving existing progress.**
- (a) Old records go to the language selected now (`Vietnamese` → Vietnamese only; `Chinese` → Chinese; `Both` → both), with S = the old interval and a neutral difficulty (§8). Your "Mastered" number will go **down** at first: only box 5 (30-day cards) counts as mastered with the new rule (S ≥ 21 days), while today box 3 and up count.
- (b) As (a), but copy every old record to both languages.
- **Rec. (a).** The selected language is the best evidence of what was studied; (b) would schedule Chinese reviews for words only practised in Vietnamese.

**Q10 (VISIBLE) — The "new cards a day" setting and the minutes.**
- (a) A small line in the Cards toolbar: "New a day [10 ▾] · About 25 min a day" (choices 0, 5, 10, 15, 20, 30), and "8 left · about 6 min" where "8 left" is today. File: `toolbar-togetherA-*`.
- (b) The setting only on the completion screen; the toolbar keeps "8 left · about 6 min".
- **Rec. (a).** The setting and its cost are visible together, which is the point of SRS-3. Note the estimate for 10 new cards a day: about 25 min a day per language with listening cards, about 15 without (§6.8).

**Q11 (VISIBLE + BEHAVIOUR; added by the architect) — Can listening cards be turned off?**
- (a) No setting: listening cards are always made (SRS-15).
- (b) A per-language setting "Listening cards: On / Off", default On, next to "New a day". Off hides that language's listening cards and stops new ones; nothing is deleted. File: `listening-toggle-*`.
- **Answered (b)** (D43).
