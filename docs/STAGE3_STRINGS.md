# Stage 3 UI strings: en / ja / ko

Claude (architect), 2026-12-01. Companion to `docs/STAGE3_SPEC.md` §12. Codex copies these values into `src/i18n/en.json`, `ja.json` and `ko.json` without changing a character. Until the Stage 3 gate this file is the source of truth for the new wording; after it, the JSON files are.

**Status (2026-12-01): all rows approved.** The owner answered "all recommendations" (D33–D45), so every row of §1–§3.6 is **approved** as written. The 8 keys of §3.7 (the "Skipped today" section, D37) and §3.8 (the listening setting, D43), drafted by Claude after the answers, were approved by the owner as drafted on 2026-12-01 22:21, together with the screenshots `skipped-list-*` and `listening-toggle-*` (`C:\Users\Anna Tran\kb-stage3-shots\`, en/ja/ko at 390 and 1280 px). Every row is seen again on the Stage 3 review screenshots at the gate (`docs/STAGE3_SPEC.md` §13.4), as in Stage 2.

**Counts:** the catalog has **130** keys today. Stage 3 **adds 48**, **changes 4** and **removes 3**, so **175** keys after Stage 3 (§4). The owner panel (`/app/#owner`, spec §10) is English only and is not in the catalog.

**Style:** as `docs/STAGE2_STRINGS.md` §1.2. en sentence case, no full stop on labels; ko 해요체 for sentences; ja in the app's plain style (〜できる。〜しない。). No plural machinery: every count reads well for 1 and for many. `{name}` = a value the app inserts; keep every `{name}` in every language.

## 1. Terms (new)

| ja | en | ko | Memo |
|---|---|---|---|
| 習得 | mastered | 습득 | Approved. A card whose next interval (S) is 21 days or more (SRS-17). ja and ko keep today's word; en changes "Learned" to "Mastered" (the rule is stricter now). |
| まとめて | together | 함께 | Approved (D35): the "Both" mode, both languages mixed in one queue |
| 聞き取り | listening | 듣기 | the listening card (SRS-15) |
| もう知ってる | already know | 이미 알아요 | Approved (D37); SRS-22 |
| 今日はパス | skip today | 오늘은 건너뛰기 | Approved (D37); SRS-22. Short form 今日パス in the "Skipped today" section (§3.7) |
| まとまり | batch | 묶음 | false friends are learned 10 at a time (SRS-16) |
| 練習モード | practice mode | 연습 모드 | not recorded (SRS-5) |

## 2. Changed and removed keys

| Key | ja (today → new) | en (today → new) | ko (today → new) | Memo | Where |
|---|---|---|---|---|---|
| `header.topstat` | 今日 {due} 枚　習得 {learned}/{total} → **unchanged** | Today {due} · Learned {learned}/{total} → **Today {due} · Mastered {learned}/{total}** | 오늘 {due}장 · 습득 {learned}/{total} → **unchanged** | Approved (D33): the selected language only; numbers per spec §6.1 | `header-H2-*` |
| `lang.both` | 両方 → **まとめて** | Both → **Together** | 둘 다 → **함께** | Approved (D35). Used only by the third language button. | `toolbar-togetherA-*` |
| `ff.mode_cards` | フラッシュカード → **学ぶ** | Flashcards → **Learn** | 플래시카드 → **배우기** | Approved (D39) | `ff-start-*` |
| `cards.queue` | 残り {n} 枚 → **残り {n} 枚・約{m}分** | {n} left → **{n} left · about {m} min** | 남은 카드 {n}장 → **남은 카드 {n}장 · 약 {m}분** | Approved (D42); SRS-6; `{m}` per spec §6.8 | `toolbar-togetherA-*` |
| `cards.interval_now` | すぐ | soon | 곧 | **removed** (Again now shows "1m" / "10m") | |
| `ff.rate_miss` | まだ | Not yet | 아직 | **removed** (D39; the four buttons reuse `cards.rate_*`) | |
| `ff.rate_ok` | わかった | Got it | 알았어요 | **removed** (D39) | |

Unchanged and still used: `cards.rate_again/hard/ok/easy`, `cards.interval_days` ({n}d / {n}日後 / {n}일 후), `cards.done_title` (used when both languages are done in Together), `cards.done_text`, `cards.show_answer`, `cards.yours`, `cards.no_input`, `common.correct`, `lang.short_*`, `footer.reset`, `footer.reset_confirm` (Reset keeps its wording; spec §9).

## 3. New keys

### 3.1 Toolbar and header

| Key | ja | en | ko | Memo | Where |
|---|---|---|---|---|---|
| `cards.new_per_day` | 1日の新しいカード | New a day | 하루 새 카드 | Approved (D42); label of the select (0, 5, 10, 15, 20, 30) | `toolbar-togetherA-*` |
| `cards.estimate_day` | 1日約{m}分 | About {m} min a day | 하루 약 {m}분 | Approved (D42); SRS-3 | `toolbar-togetherA-*` |
| `cards.known_link` | もう知ってる（{n}） | Already known ({n}) | 이미 아는 단어 ({n}) | Approved. First part of the toolbar link (D37), shown when the known list is non-empty; see §3.7 for the second part | `already-skip-front-*`, `skipped-list-*` |

### 3.2 Card front and back

| Key | ja | en | ko | Memo | Where |
|---|---|---|---|---|---|
| `cards.already_know` | もう知ってる | Already know | 이미 알아요 | Approved (D37); small text button | `already-skip-front-*` |
| `cards.skip_today` | 今日はパス | Skip today | 오늘은 건너뛰기 | Approved (D37) | `already-skip-front-*` |
| `cards.known_toast` | 「もう知ってる」に移した。 | Moved to Already know. | '이미 알아요'로 옮겼어요. | toast, followed by `common.undo` | |
| `cards.skipped_toast` | 明日まで出さない。 | Skipped until tomorrow. | 내일까지 나오지 않아요. | toast, followed by `common.undo` | `already-skip-front-*` |
| `common.undo` | 取り消す | Undo | 취소 | Approved. Toast button; also the Undo button of each "Skipped today" row (§3.7, D37) | `already-skip-front-*`, `skipped-list-*` |
| `cards.interval_min` | {n}分後 | {n}m | {n}분 후 | Approved (D36); under a rating button, < 60 min | `rating-days-hardnote-*` |
| `cards.interval_hours` | {n}時間後 | {n}h | {n}시간 후 | < 24 h (rare) | |
| `cards.interval_months` | {n}か月後 | {n}mo | {n}개월 후 | Approved (D36); 30–364 days, one decimal ("1.3") | `rating-days-hardnote-*` |
| `cards.interval_years` | {n}年後 | {n}y | {n}년 후 | ≥ 365 days, one decimal | |
| `cards.hard_note` | 「難しい」＝思い出せたけど大変だった。忘れていたら「もう一回」。 | Hard = you remembered, but it was difficult. If you forgot, press Again. | '어려움' = 기억은 났지만 힘들었어요. 잊었다면 '다시'를 누르세요. | Approved (D36); SRS-2; first 5 card backs. The button names inside must equal `cards.rate_hard` / `cards.rate_again`. | `rating-days-hardnote-*` |
| `cards.lang_tag` | {lang} | {lang} | {lang} | the small tag on a card in Together (`{lang}` = `lang.zh` / `lang.vi`) | |
| `cards.listen_tag` | 聞き取り・{lang} | Listening · {lang} | 듣기 · {lang} | tag on a listening card | `listening-front-*` |
| `cards.listen_prompt` | 聞いて、どの単語か・意味を思い出す | Listen. Which word is it, and what does it mean? | 듣고 어떤 단어인지, 무슨 뜻인지 떠올려 보세요 | Approved (D38) | `listening-front-*` |
| `cards.listen_play` | もう一度聞く | Play again | 다시 듣기 | button (key Space) and the play button's label | `listening-front-*` |

The typed-answer difference and the other-language line use no new words: "You: …" is `cards.yours`, the language labels are `lang.short_zh` / `lang.short_vi` (`answer-side-*`).

### 3.3 Completion screen and practice

| Key | ja | en | ko | Memo | Where |
|---|---|---|---|---|---|
| `cards.done_title_lang` | {lang}の今日の分は完了 | {lang} is done for today | {lang} 오늘 분량 완료 | Approved (D36); per language | `done-screen-*` |
| `cards.more_new` | 新しいカードをあと5枚 | 5 more new cards | 새 카드 5장 더 | Approved (D36); SRS-5 | `done-screen-*` |
| `cards.more_warning` | 明日からの復習が多めになる。 | Expect more reviews from tomorrow. | 내일부터 복습이 조금 많아져요. | Approved (D36); SRS-5 and SRS-19. The owner's notes say 「明日からの復習が多めになります」; the draft uses the app's plain style. | `done-screen-*` |
| `cards.practice` | 練習モード | Practice mode | 연습 모드 | Approved (D36) | `done-screen-*` |
| `cards.practice_note` | 練習は記録に入らない。 | Practice is not recorded. | 연습은 기록되지 않아요. | under the buttons | `done-screen-*` |
| `cards.practice_tag` | 練習・記録しない | Practice · not recorded | 연습 · 기록 안 함 | tag on practice cards (no mock) | |
| `cards.practice_end` | 練習を終わる | End practice | 연습 끝내기 | (no mock) | |
| `cards.both_learned` | 両方の言語で習得：{n} 語 | Learned in both languages: {n} | 두 언어 모두 습득: {n}개 | Approved (D34); bottom of the completion screen | `done-screen-*` |

### 3.4 "Already know" list

| Key | ja | en | ko | Memo | Where |
|---|---|---|---|---|---|
| `cards.known_title` | もう知っている単語 | Words you already know | 이미 아는 단어 | Approved. Heading of the first section (D37) | `already-known-list-*`, `skipped-list-*` |
| `cards.known_restore` | 戻す | Restore | 되돌리기 | Approved (D37) | `already-known-list-*` |
| `cards.known_back` | カードに戻る | Back to cards | 카드로 돌아가기 | closes the list | |
| `cards.type_r` | 読み | reading | 읽기 | card type in the list | |
| `cards.type_l` | 聞き取り | listening | 듣기 | | |
| `cards.type_f` | 偽の友達 | false friend | 거짓 짝 | | |

### 3.5 False friends: Learn

| Key | ja | en | ko | Memo | Where |
|---|---|---|---|---|---|
| `ff.learned_today` | 今日学んだ語：{n} | Learned today: {n} | 오늘 배운 단어: {n}개 | start screen | `ff-start-*` |
| `ff.learn_batch` | {n}語を学ぶ | Learn {n} words | {n}개 배우기 | Approved (D39); `{n}` = 10 (or fewer at the end of the pool) | `ff-start-*` |
| `ff.batch_progress` | {b}まとまり目　{i}/{n} | Batch {b} · {i}/{n} | {b}번째 묶음 · {i}/{n} | above the card | `ff-card-back-*` |
| `ff.batch_done` | このまとまりは完了。覚えた語は明日からカードのタブで復習する。 | Batch done. Words you have learned move to Cards from tomorrow. | 이 묶음 완료. 익힌 단어는 내일부터 카드 탭에서 복습해요. | Approved (D39) | `ff-batch-done-*` |
| `ff.again_soon` | 数分後にもう一度：{n} 語 | Back in a few minutes: {n} | 몇 분 뒤 다시: {n}개 | only when n > 0 | `ff-batch-done-*` |
| `ff.batch_warning` | 今日は2まとまりを超えた。明日からの復習が多めになる。 | Over 2 batches today. Expect more reviews from tomorrow. | 오늘 2묶음을 넘었어요. 내일부터 복습이 조금 많아져요. | Approved (D39); SRS-19 | `ff-start-*` |
| `ff.all_learned` | この言語の偽の友達はすべて学んだ | You have learned every false friend in this language | 이 언어의 거짓 짝을 모두 배웠어요 | pool empty | |

### 3.6 Accessibility labels (not shown as text)

| Key | ja | en | ko | Memo |
|---|---|---|---|---|
| `cards.target_count_label` | {lang}：今日の残り {n} 枚 | {lang}: {n} left today | {lang}: 오늘 남은 카드 {n}장 | `aria-label` of a language button with its count |
| `cards.new_per_day_label` | 1日の新しいカードの枚数 | Number of new cards a day | 하루 새 카드 수 | `aria-label` of the select |

### 3.7 "Skipped today" section (D37) — approved 2026-12-01

Drafted by Claude after the owner's answer. Screenshot: `skipped-list-*`. The Undo button of each row reuses `common.undo` (取り消す / Undo / 취소), already approved; the section heading of the known words is `cards.known_title`.

| Key | ja | en | ko | Memo | Where |
|---|---|---|---|---|---|
| `cards.skipped_link` | 今日パス（{n}） | Skipped today ({n}) | 오늘 건너뜀 ({n}) | Approved (owner, 2026-12-01 22:21). Second part of the toolbar link; shown when today's skipped list is non-empty | `skipped-list-*` |
| `cards.lists_link` | {known}・{skipped} | {known} · {skipped} | {known} · {skipped} | Approved (owner, 2026-12-01 22:21). Joins the two parts when both lists are non-empty (`{known}` = `cards.known_link`, `{skipped}` = `cards.skipped_link`); the whole is one link | `skipped-list-*` |
| `cards.skipped_title` | 今日パスした単語（{n}） | Skipped today ({n}) | 오늘 건너뛴 단어 ({n}) | Approved (owner, 2026-12-01 22:21). Heading of the second section | `skipped-list-*` |
| `cards.skipped_note` | 明日また出る。 | They come back tomorrow. | 내일 다시 나와요. | Approved (owner, 2026-12-01 22:21). One small grey line under the heading | `skipped-list-*` |

### 3.8 Listening setting (D43) — approved 2026-12-01

Drafted by Claude after the owner's answer. Screenshot: `listening-toggle-*`. A select on the toolbar settings line, after "New a day" and the minutes.

| Key | ja | en | ko | Memo | Where |
|---|---|---|---|---|---|
| `cards.listen_setting` | 聞き取りカード | Listening cards | 듣기 카드 | Approved (owner, 2026-12-01 22:21). Label before the select | `listening-toggle-*` |
| `cards.listen_on` | あり | On | 켬 | Approved (owner, 2026-12-01 22:21). Select option (default) | `listening-toggle-*` |
| `cards.listen_off` | なし | Off | 끔 | Approved (owner, 2026-12-01 22:21). Select option | |
| `cards.listen_setting_label` | {lang}の聞き取りカード | Listening cards for {lang} | {lang} 듣기 카드 | Approved (owner, 2026-12-01 22:21). `aria-label` of the select (not shown as text; `{lang}` = `lang.zh` / `lang.vi`) | |

## 4. Count check

New keys: §3.1 3, §3.2 14, §3.3 8, §3.4 6, §3.5 7, §3.6 2, §3.7 4, §3.8 4 = **48**. `common.undo` is the only new `common.*` key. Changed: 4 (`header.topstat` en only, `lang.both`, `ff.mode_cards`, `cards.queue`). Removed: 3 (`cards.interval_now`, `ff.rate_miss`, `ff.rate_ok`; D39). Total after Stage 3: 130 + 48 − 3 = **175** keys.
