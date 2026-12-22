# Stage 4 — Sign-in and sync for the owner (spec v2, 2026-12-21)

v2: the learning engine is now Anki's v3 scheduler (SM-2, D79–D87, Stage 3.3). Card replay (§4.2) uses SM-2 with deterministic fuzz (D84). Owner setup (§2) is mostly done. D87 supersedes D86: archive FSRS-era raw values locally and restart; do not convert or sync them.

Decisions: D3, D4, D70–D87. Rules: `AGENTS.md`. Builder: Codex. Gate: Claude Code.
Branch: `stage4` from `main` **after Stage 3.3 (SM-2) is merged**.

## 1. Goal

The owner signs in with Google on his Mac and his iPhone and sees **the same progress on both**, including reviews done offline. Nothing is ever lost. Without signing in, the app behaves exactly as before.

Backup export/import is now authorized by D93–D103; see `docs/BACKUP.md`.

Out of scope (Stage 5): privacy policy, account deletion, security headers, open sign-up, other languages.

## 2. What the owner prepares (agents never do these)

Done by the owner with the architect's help, outside the repository:

1. **Dev project** `kanjibridge-dev`: restore it from pause. In Auth settings for **dev only**: enable the Email provider and turn off "Confirm email" (for automated test users). Put the dev URL and anon key in `.env.local` (git-ignored):
   `VITE_SUPABASE_URL=…`, `VITE_SUPABASE_ANON_KEY=…`
2. **Prod project** `kanjibridge-prod` (free plan). Email provider off; Google provider on.
3. **Google Cloud** (owner's personal account, D73): a new project, OAuth consent screen (External, Testing mode, owner as test user), a Web OAuth client. Its redirect URI is the Supabase callback of each project. Client ID and secret are pasted by the owner into Supabase only.
4. **Supabase Auth URL settings** (both projects): Site URL `https://kanjibridge.app`; redirect allow list: `https://kanjibridge.app/**`, `https://*.kanjibridge-app.pages.dev/**`, `http://localhost:4401/**` … `http://localhost:4419/**`, `http://localhost:4450/**` … `http://localhost:4459/**`.
5. **Cloudflare Pages env vars**: Production → prod URL and anon key; Preview → dev URL and anon key.
6. The owner applies each migration file by pasting it into the SQL editor: first dev, then prod.
7. After his first successful sign-in on prod: add himself to `members` (one SQL line from §3.4), then turn off "Allow new users to sign up".

The builder writes `docs/STAGE4_OWNER_SETUP.md` with these steps in simple Japanese, including the exact SQL lines.

**Status 2026-12-21 (done by the owner with the architect):**
- Supabase org "Hanje Unesaki" (Free). Dev `kanjibridge-dev` restored (ref `arruozqwkrvjeenpympe`, us-east-1). Prod `kanjibridge-prod` created (ref `lwzrqfnnppsglvbjvwzg`, Americas, RLS on new tables automatically).
- Google Cloud project `kanjibridge-auth` on the owner's personal account: consent screen External, Testing, test user = owner. Web OAuth client `kanjibridge-supabase` with both Supabase callbacks. Client ID and secret pasted by the owner into both projects; Google provider enabled in both.
- Prod: Email provider **off**; Site URL `https://kanjibridge.app`; redirect allow list `https://kanjibridge.app/**` only (previews and localhost use dev).
- Dev: Email provider on, "Confirm email" off; Site URL `http://localhost:4401`; redirect allow list `https://*.kanjibridge-app.pages.dev/**`, `http://localhost:*/**`.
- Still to do by the owner: `.env.local` (after Stage 3.2 merges), Cloudflare Pages env vars, applying migrations, `members` row, turning off sign-ups after first prod sign-in.

## 3. Database (migration `supabase/migrations/<timestamp>_stage4_sync.sql`)

### 3.1 Tables

```sql
members(user_id uuid primary key references auth.users on delete cascade,
        added_at timestamptz not null default now())

profiles(user_id uuid primary key references auth.users on delete cascade,
         known_langs text[] not null default '{ja,ko}',
         target_langs text[] not null default '{zh,vi}',
         created_at timestamptz not null default now())

-- one row per synced item (latest value)
items(user_id uuid not null references auth.users on delete cascade,
      kind text not null,          -- see §4.1
      item_id text not null,
      value jsonb not null,
      deleted boolean not null default false,
      updated_at timestamptz not null default now(),   -- server time, set by trigger
      primary key (user_id, kind, item_id))

-- review history, append-only
review_logs(user_id uuid not null references auth.users on delete cascade,
            log_id uuid not null,            -- generated on the device
            card_key text not null,          -- <wordId>:<lang>:<type>
            reviewed_at timestamptz not null,-- device time of the review
            payload jsonb not null,          -- the local revlog row as is (D85)
            deleted boolean not null default false,   -- undo tombstone (D77)
            updated_at timestamptz not null default now(),
            primary key (user_id, log_id))
```

Indexes: `items(user_id, updated_at)`, `review_logs(user_id, updated_at)`, `review_logs(user_id, card_key)`.

### 3.2 Server time
A trigger sets `updated_at = now()` on every insert and update of `items` and `review_logs`. The client value is ignored.

### 3.3 Row Level Security (all four tables, RLS on)
- `members`: a user may `select` only their own row. No insert/update/delete from clients.
- `profiles`, `items`: `select`, `insert`, `update` only when `user_id = auth.uid()` **and** `exists (select 1 from members where user_id = auth.uid())`. No delete from clients.
- `review_logs`: same `select`/`insert`. `update` allowed only to set `deleted = true` (enforce with a trigger that rejects any other column change, or column-level grants). No delete.

### 3.4 Owner SQL (documented, not run by agents)
`insert into members(user_id) select id from auth.users where email = '<owner e-mail>';`

## 4. What is synced

### 4.1 Inventory first
Before writing sync code, list **every** `localStorage` key the app writes today (search the source for all live keys and D87 bookkeeping, including SM-2 cards, review logs, deck options, daily counters, settings, Stage 3.1 data). Put the table in this spec as **Appendix A** (key, what it holds, size, synced or device-only, `kind` name, `item_id` rule) and commit it before the sync code. Rules:

| Kind of data | Sync? | How |
|---|---|---|
| Cards (r/l/f, SM-2 state) | yes | `items`, kind `card`, `item_id` = card key; merge per D77 |
| Review logs | yes | `review_logs`, union; undo = tombstone |
| Other study progress (glyph quiz, rule tests, false-friend learning, "already know", read passages, daily new-card counters) | yes | `items`, one kind each; newer server write wins |
| User settings (deck options of D80, auto-play, mute, …) | yes | `items`, kind `setting`, `item_id` = setting name |
| FSRS archive (D87) | no | `kb_archive_fsrs`, device-only; never read for study, replay or sync; opaque raw backup only (D93) |
| Undo history (↶) | **no** | device-only (D78) |
| Sound pairs round state | no | memory only (Stage 3.1) |
| UI language | no | Japanese only (D71) |
| Sync bookkeeping (cursor, outbox, owner id) | no | device-only |

### 4.2 Merge rules (D77)
- **Review logs**: union by `log_id`. A tombstone (`deleted = true`) wins over a live row and is never revived.
- **Cards**: if only one side changed since the last sync, take that side. If **both** changed, rebuild the card: take all non-deleted logs for that `card_key` from both sides, sort by `reviewed_at` (then log id), replay them from a new card with the app's SM-2 scheduler, the current deck options and deterministic fuzz (D84). The result is written locally and pushed. Keep the shared pure SM-2 replay function from Stage 3.3 (D87); it does not convert FSRS or read the archive. Add unit tests (include a case where it must equal the stored state when nothing conflicts). Note: replay uses the current deck options, like Anki; this is accepted.
- **Everything else**: the newer `updated_at` (server time) wins.
- Same-day counters (new cards today) are merged so that the higher count wins for the same study day; never let a merge allow more new cards than the limit.

## 5. Sync engine (`src/sync/`)

- **Local-first.** Every change is written to the browser at once, as today, and also appended to an **outbox** (device-only).
- **Push**: debounced (about 2 s after the last change), on `visibilitychange` to hidden, on `pagehide`, and on 「今すぐ同期」. Batches of at most 500 rows. Retry with backoff when offline or on errors; never drop outbox rows until the server confirms.
- **Pull**: on start, on focus, every 5 minutes while visible, and after each push. Use a cursor = the latest server `updated_at` seen (device-only), per table.
- **Signed out or not a member**: the engine is off; the app works locally exactly as before.
- **First sign-in on this browser** (D4, D76):
  - server empty, local has data → upload all;
  - local empty, server has data → download all;
  - both empty → nothing;
  - both have data → dialog (§6), then the chosen side replaces the other completely; after that, normal merging.
- **Owner of local data**: remember which user id the local data belongs to. Signing in as a **different** user never mixes data: show the dialog and require a choice. Sign-out keeps the local copy, marked as belonging to nobody.
- Use `@supabase/supabase-js` (pin the version; MIT). Session persists in the browser. Google sign-in uses the redirect flow; after the redirect the app returns to the page the user was on.
- The client code is the only place that knows table names; views call `sync.status()`, `sync.signIn()`, `sync.signOut()`, `sync.syncNow()`.

## 6. Screens (Japanese only; the owner checks wording on the preview)

Header, right end (D75):
- Signed out: button 「ログイン」.
- Signed in: a small status, then an account button that opens a menu.

| State | Status text |
|---|---|
| synced | 「同期済み」 |
| syncing | 「同期中…」 |
| offline with pending changes | 「オフライン（あとで同期します）」 |
| error | 「同期できませんでした」 (tap → retry) |

Account menu: the e-mail address; 「今すぐ同期」; 「最後の同期：<time>」; 「ログアウト」.

First-sign-in dialog (both sides have data):
- Title 「どちらの記録を使いますか？」
- Body: 「この端末とサーバーの両方に記録があります。片方を選ぶと、もう片方は置きかわります。」 followed by both summaries: number of cards and date of the last review.
- Buttons 「この端末の記録を使う」 / 「サーバーの記録を使う」 / 「キャンセル」 (cancel = stay signed in, sync off until chosen).

Not a member (D74): 「今は、招待した人だけが同期を使えます。このまま、この端末で勉強できます。」 + 「ログアウト」.

Sign-out confirm: 「ログアウトしますか？この端末の記録はそのまま残ります。」 / 「ログアウト」 / 「キャンセル」.

Style: existing header style, inline styles or existing classes, no new CSS file (N6). Works at phone width.

## 7. Tests

- **Unit** (Vitest): merge rules (§4.2), card replay, counters, outbox retry, cursor, first-sign-in decision table, user-switch guard.
- **Browser** (Playwright, ports 4401–4419) with a **fake backend**: an in-memory implementation of the same client interface, so CI needs no network or secrets. Two browser contexts = two devices:
  1. review on A → appears on B;
  2. offline reviews on A and B of the **same** card → both logs kept, card rebuilt, same state on both;
  3. undo on A of a synced review → tombstone reaches B; review count correct on both;
  4. the four first-sign-in cases, including the dialog;
  5. sign-out keeps data; signing in as another user shows the dialog and never mixes;
  6. not-a-member notice;
  7. signed-out app unchanged (existing tests still pass).
- **RLS** (`npm run test:rls`, **not in CI**, runs against **dev** with two test users the script creates through the anon key): user A cannot read or write user B's rows; a non-member cannot read or write anything; `review_logs` rows cannot be deleted or changed except `deleted = true`; `updated_at` is server time.
- Keep the CI time budget; the new browser specs should add at most about 3 minutes.

## 8. Done when (gate)

1. Appendix A exists and every key is accounted for.
2. Unit, browser and RLS tests pass (RLS on dev, output pasted into the gate report).
3. No secret in the repository; `.env.local` git-ignored; no `service_role` anywhere.
4. Signed-out behaviour unchanged.
5. `docs/STAGE4_OWNER_SETUP.md` is complete and in simple Japanese.
6. **The owner**, on prod: signs in on the Mac (local progress uploads), signs in on the iPhone, reviews offline on the iPhone, comes back online, and sees the same counts and next-due dates on both.

## 9. Order of work for the builder

1. Inventory → Appendix A (commit).
2. Migration + RLS + `test:rls` against dev (the owner pastes the migration into dev first; ask in the report if it is not applied yet).
3. Sync engine + unit tests.
4. Fake backend + browser tests.
5. Screens.
6. `docs/STAGE4_OWNER_SETUP.md`, HANDOFF, CHANGELOG, PR from `stage4`.


## Appendix A — localStorage inventory (Stage 4, updated 2026-12-22)

Source audit: all reads/writes in `src/app/`, including dynamic keys in
`srs/store.js`, reset-only legacy writes in `footer.js`, and the frozen language
preference. Sizes below describe JSON text (UTF-16 characters), not measurements
of anyone's browser. `n` = entries, `r` = reviews, `k` = interned card keys.
The existing storage guard starts at 4,000,000 characters and prunes old logs
back toward 3,500,000. Sync metadata needs separate quota/error handling.

| Key | Contents / approximate size | Sync | kind | item_id rule |
|---|---|---|---|---|
| `kb_fsrs_zh`, `kb_fsrs_vi` | SM-2 arrays, 8–10 numbers; O(n), roughly 80–160 chars/card | yes | `card` | `<wordId>:<lang>:<r/l/f>` (local map key is `<wordId>:<type>`) |
| `kb_revlog_YYYY-MM` | D85 eight-number rows; O(r), roughly 60–120 chars/review | yes, separate table | `review_logs` | device-generated UUID; resolve row[1] through `kb_revkeys`; reviewed_at = row[0] |
| `kb_revkeys` | Interned card-key list, O(k), roughly 20 chars/key | derived locally | — | rebuild indices on pull; never copy another device's index |
| `kb_srs_known` | Already-known card keys, O(n) | yes | `known` | card key, boolean membership |
| `kb_srs_day` | Study-day key, per-language introduced IDs / extra / base / skipped; ff batches/items/new, O(n/day) | yes | `daily` | study-day string; union new IDs and max counters on same day |
| `kb_srs_cfg` | Version, per-language limits/listening and D80 deck options, roughly 1–3 KB | yes | `setting` | `srs_cfg` (includes deck options) |
| `kb_srs_ui` | Device notices: dropped logs / storage guard, small object | device-only | — | — |
| `kb_srs_meta` | V2 migration marker, small object | device-only | — | — |
| `kb_sm2_version` | SM-2 migration flag, one number | device-only | — | — |
| `kb_archive_fsrs` | D87 timestamped archive of exact raw FSRS-era values, including corrupt/partial data; O(old study data) | device-only; never read or synced | — | — |
| `kb_fsrs_archive_version` | D87 completion marker, one number | device-only | — | — |
| `kb_debug_log` | Last 200 diagnostic events (timestamp + bounded event/reason codes only), roughly 15 KB; no answers, account data, URLs or error messages; best-effort writes | device-only; never synced or sent anywhere | — | — |
| `kb_backup_recovery` | Unused. Written only by the unreleased first version of PR #10; still excluded from export | device-only; never synced | — | — |
| `kb_records_epoch` | D99 random ID, changed by every whole-record replacement; other open tabs reload instead of writing | device-only | — | — |
| `kb_import_journal` | D98 marker: a replacement is in progress; removed when complete | device-only | — | — |
| `kb_sync_state` | Sync cursor, outbox, ownership and history; D101 compact form above 1,000 reviews, roughly 80 chars/review | device-only | — | — |
| IndexedDB `kanjibridge-safety` | D96 verified safety copies (at most 10) and the D98 journal; not localStorage | device-only; never synced or exported | — | — |
| `kb_srs_undo` | D78 device snapshots, O(today's actions) | device-only | — | — |
| `kb_custom` | Reading-added word IDs, O(n) | yes | `custom` | word ID, boolean membership |
| `kb_unknown` | Unknown word IDs, O(n) | yes | `unknown` | word ID, boolean membership |
| `kb_read` | Read passage IDs, O(n) | yes | `read` | passage ID, boolean membership |
| `kb_rules` | Rule → learned characters, O(n) | yes | `rule` | rule ID |
| `kb_ruletest` | Rule → per-language test result, O(n) | yes | `rule_test` | rule ID |
| `kb_glyphquiz` | Glyph → per-language test result, O(n) | yes | `glyph_quiz` | glyph ID |
| `kb_ffcard` | False-friend Learn miss / ok counts, O(n) | yes | `ff` | false-friend ID |
| `kb_glyph` | Legacy glyph progress; now reset-only, O(n) | yes (preserve old progress) | `glyph_legacy` | glyph ID |
| `kb_srs` | Legacy v2 cards; migration input / reset-only, O(n) | device-only | — | current migrated SM-2 cards sync instead |
| `kb_newtoday` | Legacy v2 calendar date / introduced IDs; migration input / reset-only, O(n/day) | device-only | — | current `kb_srs_day` syncs instead |
| `kb_target` | Target language (`zh` / `vi` / `both`), under 10 chars | yes | `setting` | `target` |
| `kb_mute` | Audio muted, boolean | yes | `setting` | `mute` |
| `kb_auto` | Auto-play answer, boolean | yes | `setting` | `auto` |
| `kb_ex_open` | Rule examples expanded, boolean | yes | `setting` | `ex_open` |
| `kb_pairs_dir` | Sound pairs direction, short string | yes | `setting` | `pairs_dir` |
| `kb_lang` | Frozen legacy UI preference; ignored under D71, no current writer | device-only | — | — |
| Sound pairs round | Memory only, never localStorage | no | — | — |

Stage 4 adds device-only `kb_sync_state` (owner / previous owner, per-table
cursors, baseline, durable outbox, UUID-to-local-log mapping, last sync and
replacement/apply journals, dataset generation, pending backup import ids (D101) and observed-local fingerprints). Supabase persists its session under its library-managed
`sb-*-auth-token` key (device-only). Neither enters the sync inventory.

Implementation choice (invisible): normalized membership rows avoid replacing
unrelated word/passages when only one item changes. The daily record is one row
per study day; only the current day is materialized back into `kb_srs_day`.

D87 note: obsolete legacy copies are inputs only to the verified archive/reset
transaction in `src/app/srs/upgrade.js`; they are not live stores. Sync uses the
explicit live-key allowlist and never reads or uploads either archive key.


D93 backup coverage: all Appendix A persisted study/settings keys and their
migration/version/UI markers are included as exact raw strings, including
`kb_lang` (still ignored by D71) and the opaque `kb_archive_fsrs`. The only
excluded Appendix A keys are `kb_srs_undo`, `kb_debug_log`, `kb_backup_recovery`,
`kb_records_epoch`, `kb_import_journal` and `kb_sync_state`; sessions and the
IndexedDB safety copies (D96) are also excluded. The in-memory Sound pairs round
has no persisted value. See `src/backup/records.js` and `docs/BACKUP.md` for the
versioned format and restore protocol.
