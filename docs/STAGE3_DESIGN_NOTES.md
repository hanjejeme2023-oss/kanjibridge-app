# Stage 3 design notes: the learning system (SRS)

These are the owner's decisions for Stage 3, made with Claude (claude.ai) between 2026-11-26 and 2026-12-01. This file is an English translation of the owner's design notes (`claude/srs-design-notes.md` in the owner's claude.ai project, version of 2026-12-01 14:35; D28). Only the parts needed to build the app are included, and planning details that are not about this app are left out.

**These decisions are final.** `docs/STAGE3_SPEC.md` implements them; its traceability table maps each SRS number to the section that builds it. A change to any of them needs a new owner decision.

**Stage order (D28):** Stage 2 (languages) → **Stage 3 = learning system (this file)** → Stage 4 = sign-in and sync → Stage 5 = security and launch. Sync is built once the record shape is fixed, so nothing is rebuilt and no data is migrated twice.

**The future learning mode.** A separate mode of the app is planned for later, for learners who know Vietnamese. In it, the learner answers by choosing from options, grading is automatic, it has its own number of new words per day, and it uses each card's R and S on screen. It is not built in Stage 3. Stage 3 only makes the shared parts ready for it (SRS-8, SRS-18).

## Purpose

- **Combine Anki's strength (a system that makes you remember well) with ease of use.** Kanji Bridge does not bring over the things that make Anki feel hard: managing decks, flags, suspending, too many options.
- Kanji Bridge's advantage: **the app builds the card content from the dictionary.** Learners never create or manage decks or cards.
- The developer (the owner) understands the system completely and can tune it in detail.

## The current system (app v2, unchanged in Stages 1 and 2)

- Leitner boxes 0–5. Again → box 0 (in 1 minute); Hard → stay in the current box (at least 1); Good → one box up; Easy → two boxes up.
- Intervals per box: 0, 1, 3, 7, 14, 30 days. Nothing goes beyond 30 days.
- At most 20 new cards per day. A card in box 3 or higher counts as "learned" (the header's "Learned N/N").
- New-card order: HSK level, then Vietnamese frequency (`freq_vi`). Chinese cards are also ordered by the Vietnamese frequency.
- Card form: see the word in kanji, type the readings (pinyin, Vietnamese). The learner grades with four buttons.
- Records: localStorage `kb_srs` (`{word_id: {box, due}}`). **There is one record per word, shared by Chinese and Vietnamese.** The target-language switch `kb_target` only chooses which cards are shown. → Changed by SRS-9 and SRS-20.
- The False friends tab has its own flashcards (`kb_ffcard`). → Its role changes with SRS-16.

## How FSRS works (summary of the explanation to the owner)

- Each card has three numbers: **R** (retrievability: the probability of recalling it now), **S** (stability: the number of days until R falls to 90%) and **D** (difficulty, 1–10).
- A card is due on the day R falls to the desired retention (90%). At 90%, that is S days after the review.
- Recalling a card increases S. The increase is smaller for harder cards and for cards whose S is already large, and larger when the card was nearly forgotten. The increase grows in the order Hard < Good < Easy.
- Forgetting (Again) makes S smaller (never zero) and raises D.
- FSRS computes correctly after a break: it calculates R from the real number of days since the previous review.
- FSRS has parameters that shape how S grows (21 in FSRS-6). At first they are averages from many people's data. Once enough review history exists, they can be re-fitted to one learner (optimisation).

## Decisions (owner, 2026-11-26 to 2026-12-01)

**SRS-1. Scheduling uses FSRS** (the same idea as today's Anki). The library is **ts-fsrs** (TypeScript, MIT licence). It grades with Again / Hard / Good / Easy, the same four as the app's buttons.

**SRS-2. Four rating buttons** (Again / Hard / Good / Easy). Why: Hard and Easy let FSRS measure a card's difficulty accurately.
- Under each button, show "next in N days" (as Anki does).
- For the first few times only, show a short explanation: "Hard = you remembered, but it was difficult. If you forgot, use Again." Many people press Hard to mean "I got it wrong", which skews FSRS.

**SRS-3. The daily goal is set as a number of new cards. It starts at 10.** The screen shows an estimate: "with this setting, about N minutes a day".
- Why: all due reviews are meant to be done, so new cards are the control. More new cards mean more reviews later (rule of thumb: new cards × 10 ≈ daily reviews).

**SRS-4. No new "today's study" screen. The Cards tab is today's study.**
- Content: today's due reviews (all of them, up to the cap of SRS-14) plus new cards (up to the chosen number). When everything is done: "Today's cards are done".
- A card graded Again comes back the same day after short intervals (for example 1 minute and 10 minutes).

**SRS-5. The learner can keep going after finishing.** The completion screen has:
- **"5 more new cards"**: can be pressed any number of times; the cards follow at once. When the day's total goes over 20, show one line: "Expect more reviews from tomorrow" (it does not block).
- **"Practice mode"**: go through any cards freely. **Not recorded in FSRS** (like Anki's custom study).
- The other tabs (Sound rules, the False friends quiz, Reading, Glyphs) stay as they are: usable at any time, as much as the learner likes.

**SRS-6. Separate layers.**
- Ordinary learners: in the Cards tab they only press buttons. They see "N left · about N minutes". In settings they can change little more than "new cards per day".
- **The developer (the owner only):** all FSRS parameters, the desired retention, optimisation and statistics, on the owner screen of PROMPT §8 (not shown to users).

**SRS-7. Keep a review history** (when, which card, which button). From Stage 3 in localStorage; from Stage 4 also sent to the server. Used for optimisation and for "how to return after a break".

**SRS-8. The future learning mode (answers chosen from options) uses the same system.**

**SRS-9. Records are separate per target language.** Chinese 国家 and Vietnamese 国家 are different cards with different memories. The record key is **word × target language × card type**.
- No combined record for the two languages.
- **Passive exposure:** the answer side shows the answer in the target language and, in small type, the other target language (Vietnamese or Chinese) and the Japanese and Korean readings. Seeing them is not recorded.

**SRS-10. The day starts at 4:00 a.m., by the device's current local time** (as in Anki). All record times are stored in UTC.

**SRS-11. Sync is designed for "study on one device → sync → continue on another".** For safety, in case two devices review at the same time, the whole history is kept and merged by adding both.

**SRS-12. After typing the answer, the learner always chooses the grade.** It never becomes Again automatically. The difference between the typed answer and the correct one is shown.
- The future learning mode answers by choice and grades automatically (SRS-18). That is a deliberate difference between the modes.

**SRS-13. No streaks, badges or similar in the main app.**

**SRS-14. No small extras.** No "relaxed / normal / intensive" setting (only the developer changes the desired retention; it starts at 90%).
- **A daily review cap** (200, Anki's default). Reviews over the cap are shown on the following days, starting with the ones closest to being forgotten (lowest R).
- Migration: the current records (boxes 0–5) are converted with a few lines that turn a box into S (days).

**SRS-15. Two card types.**
- **Reading card (the current one):** see the kanji, type the readings, choose the grade.
- **Listening card (new):** hear the word, recall which word it is and its meaning.
- The two are **separate records** (separate FSRS cards).
- **A listening card is created once, automatically, when the reading card's S reaches 7 days or more.**
- **After that, each of the two follows its own schedule.** Again on one card does not remove or pause the other.
- The two cards of one word are never shown on the same day. A language with no speech voice on the device gets no listening cards.

**SRS-16. The Cards tab collects all reviews. New things are learned in their own tabs.**
- What is learned in the False friends tab is also **reviewed in the Cards tab** (one FSRS).
- **Every false friend that has been learned** enters the Cards tab (not only the ones answered wrongly).
- **It enters the Cards tab after it "graduates".** In the False friends tab it is first learned in batches of 10. The same-day short practice (1 minute, 10 minutes and so on) happens inside that tab. **When its next review is 1 day or more away (graduation), it can be reviewed in the Cards tab from the next day.**
- The False friends tab's current flashcards (`kb_ffcard`) become this "place to learn new ones". There is no second schedule.
- **Sound rules stay as they are. Example words answered wrongly in Sound rules do not become cards for now.**

**SRS-17. "Mastered" means the next interval (FSRS S) is 21 days or more** (Anki's "mature"). The header's "Learned N/N" count changes to this rule.

**SRS-18. Built for the future learning mode.**
- Grades can be **passed in from code, not only from the buttons on screen.** The main app's four buttons use the same entry point.
- **A function that computes and returns each card's R and S at any time.**
- **New cards per day can be set per mode** (main 10; the future mode its own number).

**SRS-19. False friends per day: no fixed number.** The learner decides how many batches (1 batch = 10) to do that day. **Over 2 batches (20) in one day**, show one line: "Expect more reviews from tomorrow" (it does not block). Learned false friends count in the "about N minutes a day" estimate.

**SRS-20. Chinese and Vietnamese are recorded as separate systems.**
- Only Chinese, only Vietnamese, or both separately: people learn differently. Nothing should suggest that both must be done every day.
- Each language has its own "new cards per day" (10 at first), its own "today", and its own "done".
- **The "Both" mode stays, as "do together".** Only when the learner chooses it, the two languages' today queues are mixed into one queue. Each language's settings stay as they are.
- Claude's proposal (visible, so the owner decides it when the spec is written, after seeing it): a count "learned in both languages: N". No new record; it is computed from the two records.

**SRS-21. New-card order: the words most used in the target language come first.**
- Chinese: HSK level (and Chinese frequency, if the data has it). Vietnamese: `freq_vi`. Fix the current "Chinese is also ordered by Vietnamese frequency".
- "Words with kanji the learner already knows first" **never ranks above frequency.** It is used only weakly, to reorder words of about the same rank.

**SRS-22. "Already know" and "Skip today". Both can be undone.**
- "Already know": the card is not shown again. It is listed, and can be **restored** from the list.
- "Skip today": it comes back the next day by itself, and can be **undone** before then.

**SRS-23. No optimisation in Stage 3. Only the history is kept.** After Stage 4, an "Optimise" button is added to the developer screen.

## Fix together in Stage 3

- **A small bug inherited from the previous app** (DECISIONS D30, HANDOFF Open note 25): on phones, after a count changes, the selected tab is partly cut off. When a count changes, scroll again so that the selected tab is fully visible. From Stage 3 on, the Japanese screens no longer need to match the previous app pixel for pixel.

## Remember in the specification

- **Everything that looks different** (the header counts, how "learned" is counted, the days under the buttons, the completion-screen buttons, "already know" and "skip today" and their list, the per-language counts, the "do together" of "Both", and so on) gets its wording in en, ja and ko, and is shown to the owner before it is decided.
- **The Reset button** also clears the new records (FSRS cards, the review history, the "already know" list).
- **List the new localStorage keys**, so that Stage 4 sync knows every kind (HANDOFF Open note 1).
- **"Last studied"** can be read from the review history (no new record).

## How we work in Stage 3 (D32)

- **Measure and run small trials before writing the specification.**
- **Give Codex its decision limits from the start.** Test matters with no visible effect: Codex decides, writes them in HANDOFF and continues. Codex stops and asks only about the look, app behaviour, wording, comparison exceptions, tolerance values, weakening a check, or a conflict with the specification.
- **Write down questions that are not urgent, continue the other work, and ask them together at the end.**
- **Use fewer absolute-number checks; compare with "the same as before".**
- **The first line of every agent prompt names the working folder.**
- Anything that changes what the learner sees is always decided by the owner, who is asked first.

## Later (not in Stage 3)

- **Optimisation** (SRS-23).
- **Returning after a break**: fewer new cards depending on the length of the break, choosing the order of the piled-up reviews, spreading them over several days, a "welcome back, it has been N days" message, and so on. Decided together with optimisation.
- Flashcards for the Glyphs tab as well (after launch).
