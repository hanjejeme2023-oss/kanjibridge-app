# Stage 3.1 specification: Undo and Sound pairs

Claude (architect), 2026-12-16. Read `PROMPT.md` and `docs/HANDOFF.md` first, then this file and `docs/STAGE3_1_STRINGS.md`. `docs/STAGE3_SPEC.md` stays valid where this file does not change it.

**Status: FINAL (answers recorded 2026-12-18).** The owner answered §15 with "all recommendations" (D59–D66) and approved the ★ strings. The text describes the chosen option (a) of every question. Options (b) and (c) stay in the text only as the record of what was not chosen. D67 (the typed-answer fix for the 11 `běiōu`-type words) is added to the scope, see §4.9.

**Every builder prompt starts with the working-folder check:** `<home>\kanjibridge-app`; `git rev-parse --show-toplevel`, `git status`, `git branch --show-current`; stop if the top level is wrong or the tree is not clean (D32 (6)).

**Baseline.** `main` at `95c640f` (Stage 3 merged). Work branch `stage3-1`.

## 1. Goal and scope

**Goal.** Two additions to the learning system of Stage 3:
1. **Undo** (D55): take back grades of the current study day, as many steps as wanted.
2. **Sound pairs** (D56): a practice place that uses the sound likeness of the Chinese and Vietnamese readings. Nothing is recorded.

3. **Typed-answer fix (D67):** the Cards typed-answer difference compares each syllable of the 11 words like `běiōu` correctly (§4.9).

**Out of scope:** redo; undo across the 4:00 boundary; undo of anything that is not a grade or (Q3) Already know / Skip today; any change to FSRS scheduling; merged review cards (D58); a "pair" card type (D58, future); changes to "Together" (D57); sync.

## 2. Decisions

| # | Decision (full text in `docs/DECISIONS.md`) |
|---|---|
| D55 | Undo any grade made in the current study day, as many steps back as wanted (like Anki). A ↶ button is always visible while studying (Cards tab and False friends Learn). ⌘Z on Mac, Ctrl+Z elsewhere. Not across the 4:00 day boundary. |
| D56 | Sound pairs: the learner sees a word and one reading and recalls the other. Not recorded in FSRS: no card state, no review log, no daily counts. |
| D57 | "Together" stays as it is. |
| D58 | Review cards are never merged across languages. A separate "pair" card type with its own record is a possible later step (note only). |

## 3. Measured facts (the trials behind this spec)

All trials ran on 2026-12-16 in a throwaway clone, `<home>\kb-stage3-1-scratch\app` (from `95c640f`), with measuring scripts in `…\kb-stage3-1-scratch\measure`. No scratch code goes into the repository. Mock screenshots: `<home>\kb-stage3-1-shots\` (legend in `README.txt`).

### 3.1 Undo prototype

A throwaway module (snapshot before the grade, restore on undo) and 12 unit tests; all passed, together with the existing SRS unit tests (203 in that run).

| Case proven | Result |
|---|---|
| New card: grade, undo | every stored value equals the value before; queue and `preview()` intervals equal |
| Lapse on a review card | S, D, due, reps, lapses, step equal |
| A grade that bore a listening card | the listening card is gone, the `born` flag is off |
| A later grade of an already-born card | its listening card stays |
| False-friend graduation in Learn | card back in learning, `kb_ffcard` row restored, "over 20" count and pool follow |
| 40 grades + Already know + Skip, across a UTC month boundary, after a cache reset (= reload) | 42 undos return to the start |
| Again, then Good, then two undos | the learning-step queue is as before |
| Grade at 03:59, undo at 04:00 | nothing happens |
| The card changed by someone else after the grade | history cleared, nothing changed |
| History cannot be written | the grade stays, the history is dropped |
| Estimate cache after removing false-friend log entries | the estimate returns to its value |
| Size | 162 characters per step; 300 grades ≈ 49,000; the heaviest day of STAGE3_SPEC §2.2 (531) ≈ 86,000 |

Compared values: every stored key except the history itself and `kb_revkeys` (§4.2 row 4). Two harmless differences: `kb_ffcard` can remain as `{}` where no key existed, and `kb_srs_known` as `[]`.

### 3.2 Layout (Chromium on a Mac, network on)

| Fact | Value |
|---|---|
| ↶ at the top left of the card (option A) | no layout shift (the word keeps its y position); ≥ 560 px above the rating buttons at 390 and 1280 |
| ↶ in the Cards toolbar (option B) | the toolbar grows 20 px at 390 en (7–8 px ja, ko) and 48 px at 1280 en; the autoplay label breaks into two lines at 390 en |
| Toolbar ↶ while the learner is at the rating buttons | scrolled out of view in every measured case; the card ↶ stays visible at 390 × 844 and 1280 × 800 |
| Front of the next card after grading, 375 × 667 | the page stays scrolled (y 318–417); the card ↶ would sit at −21 px, under the 61 px header (ja, en, ko). Hence the scroll rule of §4.6 |
| A sixth nav tab (Sound pairs option B) | at 1280: ja overflows by **91 px**, en and ko fit. At 390 the nav (which already scrolls) grows by 108–144 px. No page overflow |
| A mode inside Sound rules (option A) | nav unchanged, no page overflow at 390 or 1280 |

### 3.3 Sound-pair data (`data.js` in `public/app/`)

| Fact | Value |
|---|---|
| Words with both `pinyin` and `vi` | **5,243** of 12,508 (1,076 of them single characters) |
| In the card deck (`card_eligible`, two or more characters) | **3,837** (HSK level 1–7: 73 / 221 / 578 / 517 / 609 / 540 / 1,299) |
| Vietnamese: syllables split at spaces = number of characters | 3,837 of 3,837 |
| Pinyin: the existing `syllables(text,'zh')` of `src/app/lib/diff.js` | 3,826 of 3,837. The 11 others have a vowel-initial syllable with no apostrophe in the data (`běiōu`, `tíàn`, `gūéryuàn`, `yīshíèrniǎo`, …) |
| Pinyin with one added rule: "a second tone mark starts a new syllable" | **3,837 of 3,837** (all words: 5,243 of 5,243); tone numbers agree with the data field `pt` in every word that has it (34 single characters have none) |
| So: words whose two readings align syllable by syllable, character by character | **3,837 of 3,837 (100 %)** |

**The Sound rules tab's data** (`data.js` `rules`, 6 rules): each maps a Korean batchim (`jong`) to Vietnamese finals (`vi`). The Chinese side is only a sentence of Japanese text (`zh`: 「-n のまま」…), so it cannot drive Chinese ↔ Vietnamese highlighting. The existing `ruleTags(w)` (the Korean → Vietnamese tags on the card back) works unchanged for 3,774 of the 3,837 words (`syl_aligned`).

For a possible later step, the measured final sounds, Vietnamese → pinyin, over the 3,837 words: `-c`, `-ch`, `-p` → no final (100 %); `-t` → no final (99.8 %); `-n` → `-n` (97.7 %); `-m` → `-n` (98.1 %); `-ng` → `-ng` (99.6 %); `-nh` → `-ng` (99.3 %). Stage 3.1 does not use this table.

## 4. Undo (D55)

### 4.1 What ↶ covers

| Action | In the history? |
|---|---|
| A rating button or key 1–4 on a reading, listening or false-friend card in the Cards tab | **yes** |
| A rating in False friends → Learn | **yes** |
| "Already know" and "Skip today" on a card front (Q3 (a)) | **yes** |
| "Show answer", typing, speech | no |
| "5 more new cards", "Learn {n} words" (batch start) | no |
| Settings (new a day, listening, language, autoplay, mute) | no |
| "Restore" and "Undo" in the Already-known screen; the toast's "Undo" | no (they are undos; they remove the matching history step) |
| Practice mode, Sound pairs, Sound rules, Reading, Glyphs, the False friends list | no (nothing is graded) |
| Reset | cannot be undone; it clears the history |

"Already know" and "Skip today" keep their own toast and lists (D37); ↶ is one more way back.

### 4.2 What one grade changes, and how ↶ restores it

| # | What one grade touches | Where | ↶ |
|---|---|---|---|
| 1 | The card record: state, S, D, due, reps, lapses, step, last review, `born` | `kb_fsrs_<lang>` | writes the previous CardArray back; deletes the record if the card had none |
| 2 | A listening card born by this grade | `kb_fsrs_<lang>`, `<id>:l` | deletes it, only if **this** grade created it |
| 3 | The review-log entry | `kb_revlog_<month>` | **removes** that entry (§4.4); removes the month key if it is then empty |
| 4 | The card key appended to the index | `kb_revkeys` | not touched: positions must never move; an unused entry is harmless and is used again |
| 5 | Old log months deleted by the storage guard; `logDropped` | | not restored |
| 6 | New cards introduced today | `kb_srs_day[lang].new` | unchanged: a card is introduced when it is **shown**, not graded. The restored new card keeps its place and counts once |
| 7 | "+5" places (`extra`, `base`) | `kb_srs_day` | a grade does not change them |
| 8 | False-friend batch counts (`batches`, `items`, `new`) | `kb_srs_day.ff` | a grade does not change them; "newly learned today" is read from the records and follows |
| 9 | The miss / ok counts (Learn only) | `kb_ffcard` | restores the previous row, or deletes the row if there was none |
| 10 | False-friend graduation | derived from the record | follows |
| 11 | Learning-step queue, sibling holds, review cap, "done", counts in buttons and header, mastered, "learned in both", the D53 note | derived | follow |
| 12 | The minutes estimate | cache over the log | cache cleared |
| 13 | The progress bar count | memory | minus 1 if the grade was not Again, never below 0 |
| 14 | The Learn batch and its "3/10" | memory | the batch as it was before the grade is restored from the step (works after a reload too) |
| 15 | "Already know" / "Skip today" (steps of their own) | `kb_srs_known`, `kb_srs_day[lang].skipped` | `restoreKnown` / `undoSkip` |

The Hard-note counter (`kb_srs_ui.hardNote`) and the removal from `kb_unknown` happen at "Show answer", not at the grade, and are not undone.

**The exactness rule:** after ↶, every stored value of rows 1–3 and 9 is what it was before the grade, so `preview()` at the same moment gives the same four intervals. Grading again writes a new record and a new log entry with the new time.

### 4.3 The history

New key `kb_srs_undo`:

```
{ "v": 1, "day": "YYYY-MM-DD", "steps": [ step, … ] }        // newest last
grade:  { "t":"g", "k":"<card key>", "g":1-4,
          "p": CardArray | null,          // before the grade
          "a": CardArray,                 // as the grade wrote it
          "l": 1,                         // only if this grade created the listening card
          "m": "YYYY-MM", "e": [offset,keyIndex,grade,duration],   // absent if the log write was dropped
          "ff": { "row": {miss,ok} | null, "b": {lang,keys,b,graded} } }   // Learn only; "b" = the batch before
known:  { "t":"k", "k":"<card key>" }
skip:   { "t":"s", "k":"<card key>" }
```

- **No limit** on the number of steps within the day (D55).
- **Stored, so it survives a reload** and is shared by two tabs of the same browser. It is read from storage at each press, not from a cache.
- **Order of writes on a grade:** card, log, `kb_ffcard`, then the history. **If the history cannot be written, it is removed** (never a history with a hole); the grade stays.
- **Day boundary:** `day` is the study day (§4.3 of Stage 3) at the moment the button is pressed. A history of another day counts as empty and is removed at the first load or render of the new day. A press after 04:00 with a page still open does nothing and greys the button.
- **Safety check:** before a grade step is applied, the stored record must still equal `a` (and a listening card born by it must still be unreviewed). Otherwise something else has changed the data (another tab, an edit of storage): the history is removed and nothing else changes.
- A known or skip step whose card is no longer in that list is dropped, and the next step is taken.
- The history counts toward the storage guard's size. It is not exported and, in Stage 4, not synced.

### 4.4 The review log: remove, do not mark

The undone entry is **removed** from the log.
- The future optimiser must not learn from a mistaken tap, and the history of a card must match its record. Anki also removes the review-log row on undo.
- The compact entry has no spare field. A mark would change the format, and every reader (last studied, the estimate, the owner panel, export, optimiser, sync) would have to skip marked entries.
- The entry is found by value (month and the four numbers), newest first. Migration entries (grade 0) are never in the history.

**Stage 4 requirement (HANDOFF Open note 33):** sync merges logs by adding entries (SRS-11), so an entry that was uploaded and then undone would come back. Proposal for Stage 4: upload log entries only for **finished** study days (card records still sync at once). Then a removal never has to reach the server.

### 4.5 After ↶

- **The card of the step is shown**, whatever the queue order is, with the tag "↶ Undone" above the word until it is graded or left.
- **A grade step shows the answer side** with the four buttons and fresh intervals (Q2 (a)). No "You: …", verdict or "No answer" lines (the typed text is not kept). Nothing is played automatically. The Hard note is shown only while its counter is below 5, and is not counted again. `duration` is measured from this showing.
- **A known or skip step shows the front** (the answer was never seen).
- A new card shown by ↶ that is not in today's `new` list is added to it.
- **Language:** if the Cards selection does not include the card's language, the selection changes to that language (stored, as a click would). Together stays Together.
- **Where (Q4 (a)):** there is one history for both places. A Learn step opens False friends → Learn → that language, with the batch of that moment and the card's answer side. A Cards step opens the Cards tab.
- If the card cannot be shown now (a listening card while that language's listening setting is Off or it has no voice), the data is restored, the current screen stays, and a toast says "Undone".
- Pressing ↶ again goes one step further back. The card left ungraded simply holds its earlier state and comes back in its turn. A card that was introduced but not graded when ↶ was pressed stays introduced and comes back.
- An open Already-know / Skip toast is closed.

### 4.6 The button (Q1 (a))

- A round button with a ↶ icon (inline SVG), 36 × 36 px, `title` and `aria-label` = `common.undo_title`.
- **Cards tab:** at the left edge, in the space between the progress bar and the card (`undo-C-front-*`). It takes no height of its own: the word does not move. **Learn:** at the left of the "Batch 1 · 3/10" line; on the Learn start and batch-done screens at the same left edge (`undo-C-ff-*`).
- **Always visible** on every screen of the Cards tab and of Learn (also the completion and batch-done screens, so the last grade can be undone). **Greyed and disabled** when there is nothing to undo, in practice mode and on the Already-known screen.
- **Scroll rule:** after a grade or a ↶, if the button would be under the sticky header, the page scrolls up just enough to show it 8 px below the header. It never scrolls down.

### 4.7 Keyboard

- **⌘Z** on Apple devices (Mac, iPad, iPhone), **Ctrl+Z** elsewhere. Without Shift or Alt. Only on the Cards tab and in Learn. Key auto-repeat and IME composition are ignored.
- **A text field that the learner has typed in since the card appeared keeps its own text undo.** In an untouched field (the usual state right after a grade) the key undoes the grade.
- `preventDefault` only when the key is used. With an empty history the browser's default stays.
- The handler of `src/app/keyboard.js` returns early for Ctrl/Meta and inputs today; the undo branch goes before those returns.

### 4.8 Code shape

- New pure module `src/app/srs/undo.js`, the only writer of `kb_srs_undo`: grade-with-history, known-with-history, skip-with-history, `undo(now)`, `canUndo(now)`, `removeStep(type, key)`. The four buttons of both places go through it. `grade()` of §4.2 keeps its meaning and additionally returns the log entry it wrote.
- `store.js` gains `deleteCard(key)` and a function that removes one log entry (and keeps the cached chunk right). `appendLog` keeps returning a boolean (existing tests).

### 4.9 Typed-answer difference fix (D67, Open note 34)

- `syllables(text,'zh')` in `src/app/lib/diff.js` reads two syllables as one in 11 deck words that have no apostrophe in the data (`běiōu`, `tíàn`, `gūéryuàn`, `yīshíèrniǎo`, …).
- The rule "within one chunk, a second tone mark starts a new syllable" is added to the splitter used by the Cards typed-answer difference, so each syllable is compared correctly. The same function serves Sound pairs (§5.2). Every other word keeps today's result (the 3,826 other deck words are unchanged; a unit test compares old and new output on all pinyin of `data.js` and lists the words that differ).
- A regression test covers the 11 words (unit) and one typed-answer case in the browser.
- This is a visible change of the Cards view, approved as D67. It adds no parity normalisation: the Cards view is not compared with app v2 since Stage 3 (§10).

## 5. Sound pairs (D56)

### 5.1 Where it lives (Q5 = (a), D63)

**Option A (chosen, D63): a mode inside the Sound rules tab** (`pairs-a-*`).
- Under the tab's explanation line, a two-part switch **Rules | Sound pairs** (`.seg`). The tab opens on Rules after each load; the choice is kept in memory.
- In pairs mode the explanation line shows `pairs.explain`, the rule bar and rule detail are hidden, and the rule quiz's keys are inactive.
- The nav count stays the number of examples of the selected rule.

**Option B (not chosen): a new top tab "Sound pairs"** after Sound rules (`pairs-b-*`).
- Nav button with the number of pair words ("3,837"); section `v-pairs`; no switch.
- Costs: the ja header overflows by 91 px at 1280 (§3.2; the Note 25 function keeps the selected tab visible, so Glyphs is off-screen when another tab is selected); the overview's "Five views" becomes six and needs a sixth screenshot.

Everything below is the same in both.

### 5.2 Data

- **Words:** the card deck (`card_eligible`, two or more characters) that has both `pinyin` and `vi`: **3,837**, plus words added from Reading that have both.
- **Syllables:** Vietnamese at spaces. Pinyin with `syllables(text,'zh')`, then: within one chunk, a second tone mark starts a new syllable. This lives in the pairs module; `diff.js` keeps its behaviour (HANDOFF Open note 34).
- If the number of syllables of either reading differs from the number of characters (possible only for added or future data), the word is shown without colours and without rule tags.

### 5.3 A round (Q7 (a))

- A round is **20 words**, fewer only if fewer exist.
- **Studied words first:** a word is studied if it has a reviewed card of any type in either language, or is in "Already know". Up to 20 of them are taken at random.
- **Then the rest**, in the Vietnamese new-card order (level, then `freq_vi`; STAGE3_SPEC §5.4).
- Words already shown since the page was opened are not taken again until every word of their group has been shown. Nothing about this is stored, so after a reload the unstudied words start from the top of the order again.
- The round is chosen when it starts; studied words come before the others inside it. It survives a tab or language switch and is lost on reload.

### 5.4 Flow

1. **Direction**, three buttons at the top: VN → CN, CN → VN, Mixed. Default Mixed. The choice is remembered (`kb_pairs_dir`). Mixed draws a direction for each word of the round. Changing it keeps the round: the current word returns to its front in the new direction.
2. **Front** (`pairs-a-front-*`, `pairs-a-front-cn-*`): the word (Japanese form, as on the cards), the given reading with its language name and speech button, one input for the other reading (`cards.guess_placeholder`), "Show answer" (Enter), "You can type without tone marks". No Japanese or Korean reading and no tone hint: the given reading is the only cue. The learner may type or just recall.
3. **Back** (`pairs-a-back-*`): both readings side by side (one above the other on a phone), the given one first, each with a speech button; the simplified form beside the Chinese label when it differs. **Character i, its Vietnamese syllable and its Chinese syllable have the same background colour** (four colours in turn: `#dfe3f8`, `#d8efe3`, `#fbe8cc`, `#eedff7`). If something was typed: the "You: …" difference and verdict of the cards, under the recalled reading. If nothing was typed: no line. Below: the Korean batchim tags of the card back (`ruleTags`, Q6 (a)), then **Again** (key 1) and **Good** (key 3), then "Practice is not recorded."
4. **Again** puts the word at the end of the round; **Good** finishes it. The counter "3 / 20" is finished words + 1; the bar is finished / 20.
5. **End** (`pairs-a-done-*`): "Round done", "Practice is not recorded.", and a button "{n} more words" that starts the next round.

### 5.5 Speech and keys

- With "Play the answer automatically" on (Q8 (a)): the front plays the given reading, the back plays the recalled one. Mute applies. A missing voice never shows a toast for automatic playing more than once (`speak` with `quiet`).
- Speech buttons for both readings on the back; `V` plays Vietnamese, `C` Chinese (on the front only the given one).
- Enter or Space = "Show answer"; 1 = Again; 3 = Good.

### 5.6 Nothing is recorded

No card record, no log entry, no daily count, no undo step, no change of `kb_unknown` or `kb_srs_ui`. The only write is `kb_pairs_dir` when the learner changes the direction. A test compares storage before and after a whole round. Code: the round logic is a pure module (words, order, syllables) that never calls the store's writers.

## 6. New localStorage keys (Open note 1)

| Key | Schema | Written when | Reset | Sync kind (Stage 4) |
|---|---|---|---|---|
| `kb_srs_undo` | §4.3 | after each grade, Already know, Skip today and ↶; removed when empty or on a new day | **cleared** | not synced |
| `kb_pairs_dir` | `"vi-zh"` (VN → CN), `"zh-vi"` (CN → VN) or `"mix"`; anything else means `"mix"` | when the learner changes the direction | **kept** (a setting) | `setting` |

No existing key changes its schema.

## 7. Reset

- Also removes `kb_srs_undo` (add it to `resetSrs`); the button greys at once.
- Drops the Sound pairs round in memory.
- Keeps `kb_pairs_dir`, like the other settings.
- ↶ cannot undo a Reset.

## 8. Strings

All in `docs/STAGE3_1_STRINGS.md` (10 new keys, 185 in the catalog; `overview.views_heading` does not change under Q5 (a)). All are approved (2026-12-18). `tests/unit/i18n.test.js` reads the Stage 2 and Stage 3 string documents and expects 175 keys: the builder extends it to read this document too and expects the new count. No existing value changes.

## 9. Tests

Machine safety as before: one worker; never a build and a headless browser at the same time; close what you start.

### 9.1 Vitest

| File | Cases (each a separate test) |
|---|---|
| `tests/unit/srs/undo.test.js` | every row of §3.1; also: Already know and Skip steps (Cards, including a false-friend card); toast Undo / Restore removes the step; a stale known step is skipped; a listening card born and then reviewed by someone else → history cleared; Reset removes the key; two time zones (`Asia/Tokyo`, `America/New_York`) for the 04:00 rule; a grade revealed 03:59 and clicked 04:01 belongs to the new day; storage equality helper compares all keys but `kb_srs_undo` and `kb_revkeys` |
| `tests/unit/diff.test.js` (extended) | D67: the 11 words of §3.3 compare syllable by syllable; every other pinyin of `data.js` gives the same result as before |
| `tests/unit/pairs.test.js` | the splitter on the 11 words of §3.3; over the real `data.js`: 3,837 pair words, each with one syllable of each reading per character; round: studied first, fill order, no repeat within the visit, fewer than 20 studied, direction values and the default; no store writer is called |
| `tests/unit/i18n.test.js` | §8 |

### 9.2 Playwright (browser; `page.clock`, seeded storage, stubbed voices)

- **Undo, Cards** (`tests/browser/undo.spec.js`): grade → ↶ → the same card's answer side with the same four intervals; storage equals the state before; several steps back; ↶ works after a reload; greyed at the start, in practice and on the Already-known screen; enabled on the completion screen; moving the clock past 04:00 greys it; Already know and Skip come back on their front; Together and language switching; a born listening card disappears; 0 console errors.
- **Undo, Learn:** grade → ↶ → the batch and its number as before; graduation undone; ↶ from the other tab opens the right place; after a reload.
- **Keyboard:** Ctrl+Z, and ⌘Z with the platform reported as Mac (both set in the test); a typed input keeps its text undo; an untouched input undoes the grade; nothing on other tabs.
- **Layout:** at 390 and 1280 in en/ja/ko the word's position is the same with and without the button; no horizontal overflow; at 375 × 667 the button is below the header after a grade.
- **Sound pairs** (`tests/browser/pairs.spec.js`): each direction; typed difference; Again returns, the counter and the end screen; keys; automatic speech on and off; storage unchanged by a round; language switch keeps the round; a 4-character word with long readings has no horizontal overflow at 390; option A: the Rules mode is as before and its keys do not act in pairs mode.
- **Time budget:** the CI job limit is 45 min (D54) and the last Stage 3 run took about 22. New browser tests add **≤ 6 min** in CI; if more is needed, stop and ask.

## 10. Parity notes

- Cards and Learn are not compared with app v2 since Stage 3, so the ↶ button adds no normalisation there. **It must not appear in the False friends list mode**, which is compared.
- **N10** (ignored storage keys) gets `kb_srs_undo`. `kb_pairs_dir` is never written by the parity steps and needs no entry.
- **N13 (new, test method; D32).** Option A: in the parity suite the Rules / Sound pairs switch is set to `display:none` on the new page before measuring, so the Sound rules view is compared as today. Option B: the same for the sixth nav button. No other normalisation is added.
- The Note 25 / D45 nav tests stay; under option B they cover six tabs.
- Explanation line, rule bar, quiz and table of the Sound rules view are unchanged in Rules mode.

## 11. Done when (the Stage 3.1 gate checks each item with evidence)

1. Commits follow §12; `package.json` and the data are unchanged.
2. `npm ci && npm test` passes locally; CI is green on the last commit.
3. Every case of §9 exists and passes; 0 console errors.
4. Parity: equal to app v2 under N1–N13 only.
5. The ★ strings are approved and copied without change.
6. Undo on a copy of realistic data: a session of at least 50 grades with births and a graduation, fully undone, leaves storage as at the start.
7. A Sound pairs round leaves storage as it was (except `kb_pairs_dir`).
8. Review screenshots (undo button, after ↶, pairs front, back, end; en/ja/ko at 390 and 1280) inspected by Claude and approved by the owner on the preview.
9. The preview equals a local build of the last commit; production is checked after the merge.

## 12. Work order for the builder (small commits; `[<builder>] Stage 3.1:`; push `stage3-1` only; no merge)

Before step 1 the architect records the answers to §15, marks the strings approved and sets this file to FINAL.

1. **Engine:** `deleteCard`, log-entry removal, `grade()` returns its entry; `src/app/srs/undo.js`; unit tests. No UI.
2. **Reset and parity storage:** `kb_srs_undo` in `resetSrs` and in N10; unit tests.
3. **↶ in the Cards tab:** button, states, scroll rule, after-undo screen, keyboard, the toast and list undos remove their steps; strings `common.*`; browser tests.
4. **↶ in Learn**, including the switch between the two places; tests. Full `npm test`.
5. **Pairs data:** splitter and round module; unit tests.
6. **Pairs UI** (per Q5): views, direction, speech, keys, `pairs.*` strings, i18n test, N13; browser tests.
7. **Review screenshots**, `docs/HANDOFF.md` evidence, full `npm test`, CI green. Then Claude's gate.

Each step ends with `npm run test:unit` passing and the parts of `npm test` it touches; a HANDOFF entry.

## 13. Builder decision rules (as `docs/STAGE3_SPEC.md` §16)

**The builder decides alone, then records it in HANDOFF, and continues:**
- test waits, retries, timeouts within the existing limits, logging, fixtures, test data, seeded storage and test setup that do not change what learners see or how the app behaves;
- internal module names, file splits and helper functions inside `src/app/srs/` and the pairs module, as long as the behaviour of §4 and §5 holds;
- the exact markup of new elements, as long as it uses the existing classes and matches the approved screenshots.

**The builder stops and asks (writes the question in HANDOFF, then stops that part) only for:**
- anything learners can see that this spec or the approved screenshots do not fix;
- app behaviour not fixed by this spec;
- wording (any string not in `docs/STAGE3_1_STRINGS.md`, or a change to one);
- a parity exception or normalisation beyond N1–N13;
- any tolerance value;
- removing or weakening any check;
- a conflict between this spec, the earlier specs, the decisions and the code.

Non-urgent questions go under "Open notes" and are asked together at the end of a step or at the gate.

## 14. Traceability

| Item | Implemented in |
|---|---|
| D55 any grade of the study day, many steps | §4.1–§4.3 |
| D55 ↶ always visible while studying (Cards, Learn) | §4.6 |
| D55 ⌘Z / Ctrl+Z | §4.7 |
| D55 not across 04:00 | §4.3 (day boundary), §9 |
| D56 both readings, one shown, the other recalled | §5.2, §5.4 |
| D56 not recorded in FSRS (no state, log, counts) | §5.6, §9 |
| D57 "Together" unchanged | §1 (out of scope) |
| D58 no merged cards; pair card type later | §1; HANDOFF Open note 35 |
| Task: card record, log, day counters, listening birth, graduation, step queue | §4.2 rows 1–15 |
| Task: Already know / Skip also under ↶? | §4.1, Q3 |
| Task: history stored, survives reload, cleared at the boundary | §4.3 |
| Task: log entry removed or marked | §4.4 |
| Task: button place at 390 / 1280 in en/ja/ko | §3.2, §4.6, Q1 |
| Task: pair counts, alignment, order, rule data | §3.3, §5.2, §5.3 |
| Task: two UI options and the flow | §5.1, §5.4 |
| Open note 1 (keys) | §6 |
| Reset | §7 |

## 15. Questions for the owner

**Answered 2026-12-18: all recommendations, (a) for Q1–Q8 (D59–D66).** Recorded in `docs/DECISIONS.md`. The question text below is kept as the record.

Screenshots are in `<home>\kb-stage3-1-shots\`; each name exists for en/ja/ko at 390 and 1280 (`<name>-<lang>-<width>.png`).

**Q1 (VISIBLE): Where is the ↶ button?**
- (a) At the top left of the card, under the progress bar. On a small phone the page scrolls up a little after a grade so that the button stays visible. Files: `undo-C-front`, `undo-C-back`, `undo-C-done`, `undo-C-ff`.
- (b) In the Cards toolbar, before "Play the answer automatically". Files: `undo-T-front`, `undo-T-back`.
- **Recommendation: (a).** Nothing moves, it stays in view while you study, it is far from the rating buttons, and it has the same place in Learn. (b) makes the toolbar taller and scrolls out of view.

**Q2 (BEHAVIOUR, VISIBLE): After ↶ takes back a grade, which side of the card do you see?**
- (a) The answer side, ready to grade again. File: `undo-after`.
- (b) The question side, as Anki does. No separate file: it looks like `undo-C-front` with the "Undone" tag.
- **Recommendation: (a).** The usual reason for ↶ is a wrong tap; then one tap repairs it. You have just seen the answer anyway.

**Q3 (BEHAVIOUR): Does ↶ also take back "Already know" and "Skip today"?**
- (a) Yes. Files: the two links are at the bottom of `undo-C-front`.
- (b) No, only grades. Their message and lists still undo them.
- **Recommendation: (a).** A wrong tap on these is the same kind of mistake, and Anki's undo covers such actions too.

**Q4 (BEHAVIOUR): Cards and False friends Learn: one history or two?**
- (a) One. ↶ takes back your latest grade wherever it was, and opens that place. Files: `undo-C-ff`, `undo-C-front`.
- (b) Two. ↶ in Cards takes back only Cards grades, ↶ in Learn only Learn grades.
- **Recommendation: (a).** "The last thing I did" is what undo means, as in Anki. (b) never changes the screen, if you prefer that.

**Q5 (VISIBLE): Where are Sound pairs?**
- (a) Inside the Sound rules tab, with a switch "Rules | Sound pairs". Files: `pairs-a-front`, `pairs-a-back`, `pairs-a-done`.
- (b) A new tab at the top. Files: `pairs-b-front`, `pairs-b-back`.
- **Recommendation: (a).** Both are about sound. A sixth tab does not fit in Japanese on a PC (91 px over) and makes the phone's tab row longer.

**Q6 (VISIBLE): What helps you see the likeness on the answer side?**
- (a) One colour per character in the word and in both readings, plus the Korean batchim tags that the card back already has. File: `pairs-a-back`.
- (b) Colours only. File: `pairs-a-back-colour-only`.
- **Recommendation: (a).** The tags need no new words and show why the Vietnamese ending is what it is. (b) is calmer.

**Q7 (BEHAVIOUR): Which words come in a round of 20?** (In every option: the words of the Cards deck with both readings, 3,837; studied words first.)
- (a) Studied words at random; then new ones from the most basic level. A word does not come twice until you reload the page. File: `pairs-a-front`.
- (b) Studied words whose memory is weakest first; then as (a). (Reads the card records, writes nothing.)
- (c) A fixed order by level and frequency. Every visit starts with the same 20 words.
- **Recommendation: (a).** It varies without saving anything. (c) repeats itself; (b) mixes this practice with the review schedule, which already brings weak words back.

**Q8 (BEHAVIOUR): Is the given reading spoken when the question appears?**
- (a) Yes, when "Play the answer automatically" is on. Files: `pairs-a-front`, `pairs-a-front-cn`.
- (b) Only when you press the speaker button.
- **Recommendation: (a).** The sound is the clue, so hearing it helps. The same switch and Mute turn it off.
