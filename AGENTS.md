# AGENTS.md — rules for every AI agent in this repository

Codex, Claude Code and any other agent read this file first, every session.
It is short on purpose. The details live in the files listed under "Read order".

## Read order

1. `AGENTS.md` (this file)
2. `PROMPT.md` (project brief, v2)
3. `docs/HANDOFF.md` (where we are, and the next assignment)
4. The spec of the current stage (for example `docs/STAGE4_SPEC.md`)
5. `docs/DECISIONS.md` (search it when a question comes up; do not re-decide)

If two files disagree: the owner's latest message wins, then `docs/DECISIONS.md` (newest entry), then the stage spec, then `PROMPT.md`.

## Roles

| Who | Role |
|---|---|
| Owner (Hanje Unesaki) | Decides everything visible. Holds every admin key. Merges to `main`. Tests as a learner. |
| Claude (claude.ai chat) | Architect: specs, decisions, prompts. Does not write to this repository directly. |
| **Codex** | **Builder**: code, tests, migrations, CI. Commit prefix `[Codex]`. |
| **Claude Code** | **Gate reviewer** (checks evidence, not reports) and small fixes. Commit prefix `[Claude]`. |

The builder and the gate reviewer are different agents on purpose.

## Hard rules

### Git
- Work on the stage branch named in the assignment. Never commit to `main`.
- Never push to `main`, never merge, never force-push, never rewrite pushed history, never delete branches.
- One assignment per session. At the end: update `docs/HANDOFF.md` ("Next: …"), commit, push the branch.
- Opening a pull request from the stage branch is allowed (CI runs on PRs). Merging is the owner's job.

### Machine safety (the owner's Mac runs other projects at the same time)
- Ports for this repository: **4400–4499**. Builders use 4401–4419, gate reviewers 4450–4459. Never use 5173.
- Stop every server and browser you start. Never kill processes you did not start. Never `killall node` or similar.
- Do **not** run the full `npm test` locally unless the assignment says the owner confirmed it is safe. Run the targeted specs you changed; the full suite runs on GitHub CI.
- Variable paths in delete commands use `${VAR:?}` so an empty value stops the command.

### Secrets and accounts
- No secret in any file, commit, log, PR, chat or prompt. `.env.local` is git-ignored and is the only place for local values.
- The Supabase `anon` key and project URL are not secrets, but still live only in `.env.local` and in Cloudflare Pages settings.
- The Supabase `service_role` key and database passwords are never used by agents.
- Agents work only with the **dev** Supabase project and local or preview deployments. **Never touch prod.** The owner applies migrations to prod.
- Never press anything that can cost money (Cloudflare, Supabase, Google Cloud, GitHub). Ask the owner.

### Data and content
- Dictionary data is imported from `kanji-bridge` pinned at commit `59156e1` (read-only). Never edit that repository.
- No invented facts: readings and meanings come only from the imported data.
- This repository is **public**. Write nothing personal about anyone. The owner's public name is "Hanje Unesaki"; nothing else.

### Product rules
- **UI language: Japanese only for now (D71).** New UI text goes into `src/i18n/ja.json` only. `en.json` and `ko.json` are frozen (kept, not extended).
- Any **visible** change needs an owner decision recorded in `docs/DECISIONS.md`. Invisible choices (code structure, test method) you decide yourself and record in one line.
- Tests come with every change. Keep CI under its time budget (see `docs/HANDOFF.md`).

## Reporting to the owner

The owner reads Japanese. End every session with a report **in simple Japanese (やさしい日本語)**:

1. What was done (commits with short hashes)
2. Test results (numbers)
3. Decisions you made (one line each)
4. Questions for the owner (only things he must decide), or "なし"
5. Time taken
6. Next step

Start every session by stating your estimated time.
