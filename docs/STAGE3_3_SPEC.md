# Stage 3.3 — Anki scheduler (SM-2, v3) replaces FSRS (spec v1, 2026-12-21)

Owner decision 2026-12-21 (mandatory): "Anki's system is the system I wanted." Owner answers: all recommended (D79–D86 below).
**Update 2026-12-21: D86 is superseded by D87 (archive and restart).** The original migration requirements below are historical where they conflict with D87. FSRS-era progress is test data; it is archived on-device and reset, without conversion. Live SM-2 storage names stay unchanged.

Rules: `AGENTS.md`. Builder: Codex. Gate: Claude Code. Branch: `stage3-3` from `main` **after Stage 3.2 is merged**.

## 1. Goal

Every review in the app is scheduled exactly like Anki's v3 scheduler with Anki's default deck options. The study flow stays the same: the learner types (or recalls) the answer, sees it, and **chooses one of four buttons** (Again / Hard / Good / Easy), with the next interval shown under each button. FSRS (ts-fsrs) is removed. D87 archives existing FSRS test progress and starts empty with SM-2; already-versioned SM-2 progress stays unchanged.

## 2. Reference implementation (read-only)

The gift-edition repository (sibling folder ../kanjibridge-vi-prep) already ported Anki's scheduler (its X7, commit `8cd27c4`):
- `../kanjibridge-vi-prep/xmas/src/sched/sm2.ts` and its tests
- `../kanjibridge-vi-prep/docs/vi-edition/x7-report.md`

Read only those files. **Never read or copy anything under `xmas/private/`**, and never write in that repository. Port the logic to this app (plain JS, `src/srs/`) so that **the same inputs give the same outputs**; reuse its test vectors (same numbers). Where the two apps must differ (below), document it in the code header.

Differences from the gift edition (on purpose):
- Grading is always the learner's choice of 4 buttons (no automatic Again).
- Fuzz must be **deterministic** (D84). If the gift edition's fuzz is not deterministic, implement the deterministic version here and list it under "Open notes for the other chat" in the report.

## 3. Decisions (append to `docs/DECISIONS.md`)

- **D79 — Anki v3 scheduler (SM-2) replaces FSRS.** Supersedes the FSRS-specific parts of D1–D54 (R/S, desired retention, parameters, optimizer). Card key `<wordId>:<lang>:<type>` unchanged.
- **D80 — All deck options are editable in Settings** (owner answer Q1). A section 「復習の設定（Anki と同じ）」 lists every option of §4 with a 「初期設定に戻す」 button. In Stage 5 the advanced ones move under 「くわしい設定」.
- **D81 — Leech: threshold 8 lapses, action "tag only"** (owner answer Q2). The card keeps coming; it shows a small 「リーチ」 badge; leeches can be listed (filter in the existing lists screen if it has filters; otherwise a count in Settings).
- **D82 — SM-2 only; FSRS is not offered as an option** (owner answer Q3). Review logs keep everything needed to add FSRS later.
- **D83 — Replacements for FSRS-based rules:** "mastered" = interval ≥ 21 days (Anki "mature"); a listening card is born once, when the reading card's interval first reaches ≥ 7 days; review order = Anki v3 default (due date, then random; overdue cards beyond the daily limit wait); the day still starts at 04:00 local time.
- **D84 — Deterministic fuzz:** the fuzz for a review is computed from a seed made of the card key and the card's review count, so two devices replaying the same logs get the same intervals (needed by Stage 4 sync).
- **D85 — Review log = Anki revlog shape**, aligned with the gift edition: id (ms epoch, unique), card key, button (1–4), interval after, last interval, ease factor after, time taken (ms), type (0 learn, 1 review, 2 relearn), plus the device-local undo needs. Existing log rows are converted, never dropped.
- **D86 — Superseded by D87. Migration of existing progress:** on first load after the update, copy every FSRS card state into a `legacyFsrs` store (kept on the device and in export/backup), then rebuild each card by replaying its non-undone logs in time order with SM-2 and the current deck options. Idempotent (version flag). The undo history is cleared once at migration (its snapshots have the old shape). Daily counters and "already know"/"skip today" data stay as they are.

- **D87 — Archive and restart:** see `docs/DECISIONS.md`. Archive exact FSRS-era study values in `kb_archive_fsrs` with a timestamp, verify before reset, preserve settings and all live key names, and stop startup/grading on any failure with the approved Japanese reload message. Roll back failed updates and retry on the next load. `kb_sm2_version = 1` identifies live SM-2 format; `kb_fsrs_archive_version = 1` records D87 completion. The archive stays device-only, outside study, exports and sync. Keep SM-2 replay for Stage 4.

### Storage contract after D87

Empty study values may be absent until the learner starts. No live key is renamed.

| Role | Keys |
|---|---|
| Live SM-2 cards and logs | `kb_fsrs_zh`, `kb_fsrs_vi`, `kb_revkeys`, `kb_revlog_YYYY-MM` |
| Live day, lists, undo and metadata | `kb_srs_day`, `kb_srs_known`, `kb_srs_undo`, `kb_srs_ui`, `kb_srs_meta` |
| Settings and display preferences (kept) | `kb_srs_cfg`, `kb_auto`, `kb_mute`, `kb_target`, `kb_ex_open`, `kb_pairs_dir`; frozen `kb_lang` is also kept |
| Other study values (archived/reset with FSRS, then reused) | `kb_custom`, `kb_ffcard`, `kb_rules`, `kb_ruletest`, `kb_glyph`, `kb_glyphquiz`, `kb_read`, `kb_unknown`, legacy v2 `kb_srs`, `kb_newtoday` |
| Format / completion flags | `kb_sm2_version = 1`, `kb_fsrs_archive_version = 1` |
| Device-only archive | `kb_archive_fsrs` (timestamp and exact raw old study values; no study reads, export or sync) |
| Removed from active storage | `kb_legacyFsrs` (archived if present; never recreated) |

## 4. Deck options (defaults = Anki v3 defaults; all editable)

| Option | Default |
|---|---|
| New cards per day | **the app's current value** (unchanged) |
| Maximum reviews per day | **the app's current value** (unchanged) |
| Learning steps | 1m 10m |
| Graduating interval | 1 day |
| Easy interval | 4 days |
| Relearning steps | 10m |
| Minimum interval (after a lapse) | 1 day |
| New interval after a lapse | 0% |
| Starting ease | 250% |
| Easy bonus | 130% |
| Interval modifier | 100% |
| Hard interval | 120% |
| Maximum interval | 36500 days |
| Ease change | Again −20%, Hard −15%, Easy +15%, minimum 130% |
| Leech threshold / action | 8 / tag only |
| Next day starts at | 04:00 |

Follow Anki's rules exactly for learning/relearning steps (including Hard on the first step), graduation, lapses, the Hard/Good/Easy interval formulas with the "at least previous + 1 day" rules, and fuzz ranges. Validate inputs (positive numbers, steps list format). Options are stored like other settings (Stage 4 will sync them as kind `setting`).

## 5. Screens (Japanese only, D71)

- Grade buttons: unchanged labels; the interval under each button now comes from SM-2 (e.g. a new card: 1分 / 6分 / 10分 / 4日).
- Settings: the new section of §4 with Japanese labels (the builder drafts them; the owner checks on the preview). Inline styles / existing classes only (no new CSS file).
- 「リーチ」 badge (D81). Header 「習得」 count uses D83.
- Any text that mentions FSRS, R or S is updated.

## 6. Code

- `src/srs/sm2.js` (pure scheduler, no DOM), replacing the ts-fsrs wrapper. One entry point to grade a card and one to preview the four next intervals.
- Every caller of the old FSRS functions (scheduling, ordering, mastered count, listening-card birth, false-friend graduation, daily limits, undo snapshots, stats) switches to SM-2.
- Remove `ts-fsrs` from dependencies when nothing imports it.
- Keep public helpers that other code or Stage 4 relies on (`grade()` etc.) with the same names where possible; document any rename in HANDOFF.

## 7. Tests

- **Unit**: the gift edition's test vectors give the same numbers; the all-Good table for a new card (1 day → 3 days → 8 days → 20 days with fuzz off); learning and relearning steps; Hard on the first step; lapses and ease bounds; maximum interval; deterministic fuzz (same seed → same interval, different review count → may differ, always inside Anki's fuzz range); leech at 8; mastered = ivl ≥ 21; listening birth at ivl ≥ 7 (once); review limit and ordering; archive/restart (FSRS fixture archived and cleared, versioned SM-2 untouched, settings kept, running twice changes nothing, failed writes/removals/verification restore storage and block grading); undo of an SM-2 review restores the exact previous state and removes the log row.
- **Browser** (ports 4401–4419, targeted specs only): button intervals for a new card; grading and undo; Settings edit, persist, reset; archive/restart on load from a saved FSRS fixture, including a failed archive and reload retry; leech badge.
- Do **not** run the full `npm test` locally; CI runs it on the PR. Keep the CI time budget.

## 8. Docs to update in the same branch

`docs/DECISIONS.md` (D79–D86), `PROMPT.md` (architecture row "Learning engine": Anki v3 scheduler / SM-2), a short "superseded by D79" note at the top of the FSRS parts of the Stage 3 spec, `docs/STAGE4_SPEC.md` (replace with the v2 file from the pack), HANDOFF, CHANGELOG.

## 9. Done when (gate)

1. No import of ts-fsrs remains; scheduling matches the gift edition's vectors and Anki's rules.
2. D87 archive/restart works on a real-shaped FSRS fixture, keeps settings and live storage names, preserves SM-2 data and is idempotent; failure blocks grading and allows retry.
3. Unit, targeted browser and CI tests pass.
4. The owner, on the preview: grades a few cards, sees Anki-like intervals, edits an option, and sees empty SM-2 progress after FSRS test data is archived.
