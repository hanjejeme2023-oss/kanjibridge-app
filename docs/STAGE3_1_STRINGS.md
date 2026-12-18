# Stage 3.1 UI strings: en / ja / ko

Claude (architect), 2026-12-16. Companion to `docs/STAGE3_1_SPEC.md`. The builder copies these values into `src/i18n/en.json`, `ja.json` and `ko.json` without changing a character. Until the Stage 3.1 gate this file is the source of truth for the new wording; after it, the JSON files are.

**Status: APPROVED (owner, 2026-12-18, "all recommendations").** Every row marked ★ is approved as written; ★ stays in the tables only as the record of what was reviewed. The screenshots are in `<home>\kb-stage3-1-shots\` (legend in `README.txt`; `<name>-<lang>-<width>.png`).

**Counts:** the catalog has **175** keys today. Stage 3.1 **adds 11** (10 in the spec, plus `pairs.mode_label` added by the owner's gate follow-up of 2026-12-18), changes 0 and removes 0, so **186** keys after Stage 3.1. Spec Q5 = (a) (D63): Sound pairs is a mode inside Sound rules, so `overview.views_heading` does not change.

**Style:** as `docs/STAGE3_STRINGS.md`: en sentence case, no full stop on labels; ja plain style; `{name}` = a value the app inserts, kept in every language.

## 1. Terms (new)

| ja | en | ko | Memo |
|---|---|---|---|
| 音のペア | sound pairs | 발음 짝 | the practice of D56. ko: 거짓 짝 is already "false friends"; 발음 짝 is chosen to stay apart from it |
| 元に戻した | undone | 되돌렸어요 | the tag on a card brought back by ↶ |

## 2. New keys: undo (D55)

| ★ | Key | ja | en | ko | Memo | Where |
|---|---|---|---|---|---|---|
| ★ | `common.undo_title` | 取り消す（{keys}） | Undo ({keys}) | 취소 ({keys}) | `title` and `aria-label` of the ↶ button. `{keys}` = `⌘Z` or `Ctrl+Z` (not translated). Not shown as text | `undo-C-*` |
| ★ | `common.undone` | 元に戻した | Undone | 되돌렸어요 | tag above the card after ↶ (the app puts `↶ ` before it); also the toast when the card cannot be shown (spec §4.5) | `undo-after-*` |

## 3. New keys: sound pairs (D56)

| ★ | Key | ja | en | ko | Memo | Where |
|---|---|---|---|---|---|---|
| ★ | `pairs.title` | 音のペア | Sound pairs | 발음 짝 | the switch inside Sound rules (option (b): the tab name) | `pairs-a-front-*` |
| ★ | `pairs.rules_tab` | ルール | Rules | 규칙 | the other side of the switch; option (a) only | `pairs-a-front-*` |
| ★ | `pairs.explain` | 中国語かベトナム語の読みを一つ見て、音の似ているもう一方を思い出す | See one reading, Chinese or Vietnamese, and recall the other from how alike they sound | 중국어나 베트남어 발음 하나를 보고, 비슷한 소리를 단서로 다른 발음을 떠올려요 | the grey line at the top | `pairs-a-front-*` |
| ★ | `pairs.direction` | {from} → {to} | {from} → {to} | {from} → {to} | `{from}`, `{to}` = `lang.short_vi` / `lang.short_zh` | `pairs-a-front-*` |
| ★ | `pairs.dir_mixed` | まぜる | Mixed | 섞기 | third direction button. Not まとめて: that word means the Cards mode of D35 | `pairs-a-front-*` |
| ★ | `pairs.direction_label` | 出題の向き | Direction | 문제 방향 | `aria-label` of the three buttons; not shown | |
| ★ | `pairs.mode_label` | モード | Mode | 모드 | `aria-label` of the Rules / Sound pairs switch; not shown. Added at the gate follow-up (owner, 2026-12-18, N2) | |
| ★ | `pairs.round_done` | この回は完了 | Round done | 이번 회차 완료 | end of a round | `pairs-a-done-*` |
| ★ | `pairs.next_round` | あと{n}語 | {n} more words | {n}개 더 | button at the end of a round; `{n}` = 20 (or fewer). Worded like "5 more new cards" | `pairs-a-done-*` |

The progress text "3 / 20" is numbers only and needs no key.

## 4. Reused keys (no change)

`common.undo`, `common.correct`, `cards.practice_note` ("Practice is not recorded."), `cards.show_answer`, `cards.guess_placeholder`, `cards.no_tone_ok`, `cards.yours`, `cards.rate_again`, `cards.rate_ok`, `cards.play_vi`, `cards.play_zh`, `cards.play_sep`, `lang.vi`, `lang.zh`, `lang.zh_pinyin`, `lang.short_vi`, `lang.short_zh`, `rules.tag`, `rules.none_label`, `rules.exception`, `speech.*`.
