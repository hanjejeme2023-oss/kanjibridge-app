# Kanji Bridge (app edition) — project brief v2 (2026-12-18)

Replaces brief v1.0 (2026-11-24). Rules for agents are in `AGENTS.md`. History of every decision is in `docs/DECISIONS.md`.

## 0. What this is

A hosted web app at **https://kanjibridge.app** (overview page at `/`, the app at `/app/`).
People who know kanji words through Japanese or Korean (学生 がくせい / 학생) use them as a bridge to learn **Chinese** (xuésheng) and **Vietnamese** (học sinh).

It grew out of the finished static app **kanji-bridge** (github.com/hanjejeme2023-oss/kanji-bridge, frozen at `59156e1`). Its dictionary data is imported, never rebuilt here.

## 1. Where we are (2026-12-18)

| Stage | Content | Status |
|---|---|---|
| 1 | Foundation: Vite, modules, data import with checksum, CI, Cloudflare Pages previews | done |
| 2 | UI languages en/ja/ko, overview page, domain | done |
| 3 | Learning system: FSRS (ts-fsrs 5.4.2), cards r/l/f, review logs, daily limits (D1–D54) | done, live (PR #3) |
| 3.1 | Undo (↶) and Sound pairs practice (D55–D69) | done, merged before 3.2 starts |
| **3.2** | **Japanese-only UI** (D71) + this brief, `AGENTS.md`, decisions D70–D78 | next |
| **4** | **Sign-in and sync, owner-only** (D72–D78), spec: `docs/STAGE4_SPEC.md` | after 3.2 |
| 5 | Public launch: privacy policy, account deletion, data export, security headers, open sign-up | later |

Numbering note: brief v1.0 called sign-in "Stage 3" and launch "Stage 4". The table above is the current numbering.

## 2. Product decisions that shape everything

- **Japanese only for now** (D71). UI and content (meanings, examples, passages) are Japanese. `en`/`ko` UI files stay in the repo, frozen; the language switch is hidden.
- **Sign-in is optional.** Without an account the app works exactly as today, with progress in that browser only.
- **Sign-in: Google only** (D3). **Invite-only until Stage 5** (D74): at first only the owner.
- **Sync like Anki** (D4, D76, D77): local-first, offline works, first sign-in asks once when both sides have data.
- **No analytics, no tracking.** Store only what sync needs.
- The data model allows a future mode for people who know Vietnamese (`known_langs`, `target_langs`), but nothing of that mode is built here.

## 3. Architecture

| Part | Choice |
|---|---|
| Frontend | Static site, plain JavaScript ES modules, **Vite**, no UI framework |
| UI text | `src/i18n/ja.json` + `t(key)`; Japanese only (D71) |
| Learning engine | Anki v3 scheduler / SM-2 (D79–D86). Card key `<wordId>:<lang>:<type>` (r = reading, l = listening, f = false friend) |
| Hosting | **Cloudflare Pages**: production from `main`, a preview URL for every branch/PR |
| Auth and DB | **Supabase**: Google OAuth, Postgres with Row Level Security. Two projects: **dev** (agents) and **prod** (owner only) |
| Domain | `kanjibridge.app` on Cloudflare (registered 2026-12-16, auto-renew) |
| Offline | Everything is written to the browser first and synced later |

## 4. Global rules (short; full list in `AGENTS.md`)

1. No secret anywhere. Agents use the dev Supabase project only; only the owner touches prod.
2. Least privilege; privacy by design; no invented facts.
3. Visible changes only by owner decision, recorded in `docs/DECISIONS.md`.
4. Everything through Git: schema changes are migration files in `supabase/migrations/`; the owner applies them.
5. Tests with every change; CI (GitHub Actions) on every PR.
6. Licences: data **CC BY-SA 4.0** with all attributions (EDRDG included); new code **MIT**. The overview page keeps sources, licences and the AI-content notice.

## 5. Workflow

1. Claude (chat) writes the spec and the assignment.
2. **Codex builds** on a stage branch, opens a PR, reports in simple Japanese.
3. **Claude Code runs the gate** (fresh session): checks the evidence, writes `docs/STAGE<N>_GATE.md`.
4. The owner tests the preview URL and merges.
5. Cloudflare deploys `main`; rollback is one click.

## 6. The owner's admin keys

GitHub (repo, merges), Cloudflare (hosting, DNS, domain), Supabase (users and data), Google Cloud on the owner's **personal** Google account (OAuth client only, no paid APIs; D73). All with 2FA. Agents never hold these.
