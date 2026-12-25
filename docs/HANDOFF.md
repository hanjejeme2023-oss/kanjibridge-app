# HANDOFF

## 読解の説明をスマホで見えるところに（D127）— 2026-12-25 (Claude Code, builder)

- スマホで言葉をタップすると、説明がタブのすぐ上に出ます。× で閉じます（`src/app/views/read.js` の `phoneSheet`、`src/app/app-ui.css`）。パソコンの画面は変わりません。
- **テスト：** `tests/browser/reading-phone.spec.js`。
- **公開：** PR #20（2026-12-26、f194ba6）。
- **次：** なし。

## 「広義」のベトナム語の読み（D126）— 2026-12-25 (Claude Code, builder)

- quảng ngãi（省の名前）を quảng nghĩa に直しました。言葉の ID、順番、学習の記録は変わりません。
- D125 と D126 は 2026-12-25 に本番へ入りました（PR #19、155c680）。
- **次：** なし。

## 「保存できませんでした」の知らせ（D125）— 2026-12-25 (Claude Code, builder)

- ブラウザが学習の記録を保存できないとき、画面の上に知らせと「もう一度保存」のボタンを出します。保存できなかった記録はタブの中に残り、保存できるようになったら書きます（`src/app/storage.js` の `keepUnsaved` / `saveAgain`、`src/app/ui/unsaved.js`）。
- **テスト：** `tests/unit/regressions/unsaved.test.js`、`tests/browser/unsaved.spec.js`。
- **公開：** PR #19（2026-12-25）。

## 新しいベトナム語の例文（D124）— 2026-12-25 (Claude Code, builder)

- 例文がなかったベトナム語のカード 142 枚のうち、91 枚に例文を作りました（AI が書いたもの。人は確認していません）。51 枚は、本当に使う言葉だと確かめられないか、別の言葉なので、作っていません。勉強する順番は変わりません（D89）。
- **公開：** PR #18（2026-12-25、91 枚）。

## 中国語の例文・読解・メモの直し（D120）— 2026-12-25 (Claude Code, builder)

- 中国語カードの例文 91、「意味がちがう言葉」の例文 26、読解 37、メモ 27、中国語の意味 9 を直し、16 語に中国語の注意を付けました（AI の判断。人は確認していません）。D118 の注意 2 つも見直しました（経典は外す、整頓は意味を直す）。
- `tests/browser/sync-stability.spec.js`：アプリではなくテストのタイミングの問題を直しました。
- **公開：** PR #17（2026-12-25）。

## つづりと復習の日の直し（D122・D123）— 2026-12-25 (Claude Code, builder)

- **つづり：** ベトナム語の答えで、最後の i と y（hành lí / hành lý）はどちらも正解です。**復習の日：** 西へ旅行したあとや、1日の開始時刻を遅くしたあとに、復習が1日早く出ません。保存した記録は変わりません。
- **公開：** PR #17（2026-12-25）。

## プロフィールと、スクロールしない画面（D119）— 2026-12-25 (Claude Code, builder)

- **内容：** 右上の丸いボタンで、プロフィール（だれでログインしているか、続けた日、今日の回答、7日間、覚えた言葉）が開きます。スマホはタブが下、カードの設定は「設定」の中です。
- **変えていないもの：** 学習の記録、復習の計算、同期、SQL。
- **決定：** オーナーが iPhone で試して、元の漢字ブリッジに入れると決めました（2026-12-25）。
- **次：** 全部のテストに合格したらマージ。そのあと PR #17（D120、D122、D123）。

## バグの直し（D121）— 2026-12-25 (Claude Code, builder)

- **記録：** 2つのタブ、2台の端末、ログアウト中の容量調整などで記録が消える場合を直しました。**クイズ：** 正しい答えが「まちがい」になる場合などを直しました。内容は D121。
- **テスト：** `tests/unit/regressions/`（2台の端末をまねる `sim.js` を含む）と `tests/browser/typed-input.spec.js`。`sync-stability.spec.js` のテスト側のタイミングも直しました。
- **オーナーに聞くこと：** i と y の両方のつづりを正解にするか。旅行や開始時刻の変更で復習が1日早く出ることを直すか。
- **次：** オーナーの OK のあと、マージ。そのあと D120（中国語の例文・読解・メモの直し）。

## 例文の点検（D118）— 2026-12-25 (Claude Code, builder)

- PR #12 と PR #13（改良 1〜6、D113〜D117）は公開済みです。
- ベトナム語カードの例文を AI が全部読み、125 直しました（人は確認していません）。`corrections.json` の `examples` は 132 件です。意味の説明も9つ直し（`meanings`）、6語に注意を付けました。
- PR #14 は 2026-12-25 に公開済みです。残り：自信がなくて直していない意味（本職・人為・本領・心霊・点心・護送）、例文がまだない 142 枚のカード。

## データのまちがい直し（D115）— 2026-12-24 (Claude Code, builder)

- `src/app/data/corrections.json`（作成は別のセッションの AI の判定。人は確認していません）。自動チェック：`tests/unit/corrections.test.js`。例文の直し（2番）は、まだデータがありません。

## 役に立つ順番（D113）— 2026-12-24 (Claude Code, builder)

- **内容：** 同じレベルの中で、よく使う言葉を先に出します。`src/app/data/word-freq.json`（作り方：`scripts/word_freq.py`）。勉強したカードは変わりません。
- **試験：** `tests/unit/pairs.test.js` の「最初の3語」は、新しい順番に合わせて変えました（意図した変更）。
- **D114：** 「このペースなら、あと何日」を同じ PR に入れました（`daysLeft`、`tests/unit/srs/days-left.test.js`）。
- **次：** オーナーが Preview で確認して、マージ。そのあと 4 → 1〜3（まちがい直し）。

- PR #10 は 2026-12-24 にマージ済み（cdd55d4）、prod の SQL も適用済み。

## Highlight span fixes (gate 2 S1–S3) — 2026-12-23 (Claude Code, builder; D91/D92)

- Branch `fix/ja-highlight-spans`. 1,415 candidate spans read by the same single reader; 99 entries changed (56 exceptions, 10,311 spans). The candidates came from a pattern search, so forms outside the pattern may remain.
- Kept on purpose: passive/causative voice; fused godan potential (使える, 抑え込める) and volitional (そらそう); volitional translating 吧 (いよう, 散歩しよう) or with no neighbouring want/try word; conditional ば.
- **Next:** owner checks the preview and merges.

## PR #10：オーナーの追加2件 — 2026-12-23 (Claude Code, builder; D111–D112)

- **追加の指示は、別のセッション経由で受け取りました**（オーナーの文章の転送）。
- **D111：** 「記録をリセット」は右上のメニューのいちばん下です。消える範囲は前と同じ（全部のタブ、両方の言語）。比較の除外は N16（古い画面の下のボタンだけ）。
- **D112：** 折り返す選択欄（読解、字体の絞り込み）の背景と、ミュートの折り返しを直しました。CSS は `src/app/selectors.css`、比較の除外は N17（その6つの規則だけ）。
- **761〜1023px：** ミュートを1行にした分、上の行の間隔を 24px → 10px にしました。タブの欄は狭いままですが（前からです）、選んだタブは全部見えます。
- **次：** 別のセッションの Claude Code が短いゲートをします（D106–D112）。

## PR #10：2回目のゲート FAIL の修正 — 2026-12-23 (Claude Code, builder; D106–D110)

- **内容：** [BACKUP_GATE_2.md](BACKUP_GATE_2.md) の G1・H1・H2・H3 と、オーナーの「復習がいちばん多い控えは消さない」を直しました（ゲート報告は変えていません）。先に失敗する試験を書きました（`tests/unit/backup/gate2.test.js`、`backup.spec.js` の H1・H2・H3）。自分の見直しで、戻している最中に選んだ控えが消える道を1つ見つけ、直しました。
- **SQL は変わっていません。** 公開の順番（下）もそのままです。
- **既知の問題（あとで直す）：** 復習が約37,000件より多いと、控えに戻せません・ファイルを読みこめません（D110、何も変えずに知らせます）。1日100件なら約1年です。保存の形を小さくする必要があります。上限の 5,200,000 文字は Chromium と WebKit の実測からの値です。
- **残っている小さいこと：** ゲートの I1–I7 は直していません。ログアウト中に控えに戻すと、同期の履歴は消えます（D94 のまま）。そのあと別のアカウントでログインすると、D76 の規則になります。
- **次：** 別のセッションの Claude Code が短いゲートをします（D106–D110）。PR #10 は draft のままです。prod への SQL とマージは、ゲート合格まで待ってください。

## PR #10：オーナーの決定 D104・D105 — 2026-12-23 (Claude Code, builder)

- **D104：** リセットの前に、読みこみと同じ方法で控えを作ります（`resetRecords`、`src/app/ui/reset-dialog.js`）。ログイン中は先に同期するので、オフラインではリセットできません。
- **D105：** 置きかえ・リセット・削除の確認画面は「キャンセル」が最初の選択です（ゲートの N3 も直りました）。
- **試験：** 先に失敗を確認しました（`tests/unit/backup/reset.test.js` 5件、`backup.spec.js` の D104・D105 3件）。2回押しでリセットしていた既存の試験（parity・gate・backup）は、新しい確認画面を1回押すように変えました。parity は内部キー `kb_records_epoch` だけを比較から外しました。
- **`sync-stability.spec.js:84`：** 20回くり返して、失敗は再現しませんでした。候補は1つ見つかりました：同期の最後の受信中に focus などが来ると、そのきっかけは捨てられ、次の同期まで反映されません（一時的な試験で受信を遅らせて確認。`syncNow` の `if (running) return running`、`main` も同じ）。実際の1回の失敗がこれかは、分かりません。記録は失われません。今回は直していません。
- **次：** 別のセッションの Claude Code がゲートをやり直します（D96–D105）。prod への SQL は、ゲート合格までは適用しないでください。

## PR #10：ゲート FAIL の修正 — 2026-12-23 (Claude Code, builder; D96–D103)

- **内容：** B1・S1–S5 を修正しました（[BACKUP.md](BACKUP.md)、DECISIONS D96–D103、ゲート報告 [BACKUP_GATE.md](BACKUP_GATE.md) は変えていません）。各指摘は、直す前に失敗する試験を書きました（`tests/unit/backup/gate.test.js`、`tests/browser/backup.spec.js` の S1・B1）。
- **意図的に変えた既存の試験：** 読めないカード／ログ行は「拒否」から「受け付けて報告」に（S5）。選択待ちの読みこみは「実行」から「拒否」に（S3）。控えの場所の確認は `kb_backup_recovery` から IndexedDB に。古いアプリの直接書きこみは「常に拒否」から「置きかえ後に拒否」に（D103）。D71 の検査の例外（控えの select）は削除しました。
- **直していないもの（ゲートの NIT）：** N6（サーバーが置きかえを何度も拒む場合の取り消し）、N7（ボタンの幅）。N2（件数表示）と N5（招待外の文）は直りました。
- **検証（ローカル、ポート 4401–4404、全 `npm test` は実行していません）：** 単体 512 / 40 ファイル、build、build 検査 6 成功。Chromium：parity・cards・undo・sm2・upgrade・odd-storage・i18n・nav-owner・backup・sync・stability 成功（D71 の既存 skip あり）。iPhone WebKit backup 13 成功。
- **一度だけの失敗：** `sync-stability.spec.js:84` が1回失敗し、その後は単独1回・8回くり返し・backup/sync と一緒に2回くり返し、すべて成功しました。失敗の内容は残っていません。原因は未確認です。
- **未確認：** 実機 iPhone Safari と Mac Chrome の保存画面、実際の Supabase（`test:rls`）、2接続同時の行ロック、20,000件の置きかえの実サーバーでの時間制限。
- **`main` の取りこみ：** オーナーの指示で `origin/main`（`0ee8d40`、PR #9）を merge commit で取りこみました。衝突は CHANGELOG・DECISIONS・HANDOFF だけで、両方の内容を残しました（D89–D92・N14 は `main`、D93–D103・N15 はこのブランチ）。
- **次：** 別のセッションの Claude Code がゲートをやり直します。prod への SQL は、ゲート合格までは適用しないでください。

### 公開の順番（すべてオーナーの作業。下の 2026-12-23 handover の順番は、これで置きかえます）

SQL：`supabase/migrations/202612220001_backup_generation.sql`。1回だけ実行します。既存の行は変えません。

1. **dev** に SQL を適用します。（もしこのファイルの前の版を dev にもう適用していたら、実行せずに知らせてください。）
2. dev で `npm run test:rls -- --prepare`、表示された SQL、`npm run test:rls` を実行します。
3. PR の Preview（dev 接続）で、Mac Chrome と iPhone Safari を試します。
4. ゲート合格後、**prod** に同じ SQL を適用します。**今の本番アプリは、そのまま送受信できます。急がなくて大丈夫です。**
5. PR #10 をマージし、Production の反映を確認します。
6. Mac と iPhone で、古いタブを閉じてから再読みこみします。同期済みを確認して「記録を書き出す」をします。「記録を読みこむ」はそのあとで使います。

SQL より先にマージしないでください（新しいアプリの同期がエラーになります。記録は端末に残ります）。

**戻し方：** まだ一度も「記録を読みこむ」を使っていなければ、全端末を同期済みにしてから Cloudflare で前のデプロイに戻すだけです（SQL はそのままで大丈夫）。前の版で復習が1,000件をこえる端末は「どちらの記録を使いますか？」が出ることがあります。そのときは「サーバーの記録を使う」を選びます。一度でも読みこみで置きかえたあとは、古い版に戻しません（古い版は送信できません）。世代対応を保ったまま直します。

## PR #10 引き継ぎ：番号の変更と公開の順番 — 2026-12-23 (Claude Code)

- **状態：** 引き継ぎ時、未コミット・未 push はありませんでした（`75b34e1` = origin）。その commit の CI は成功していました。
- **前の CI 失敗（run 51080773462、13件）：** すべて同じ原因です。D71 の検査が、控えの日付を選ぶ `#backup-recovery-select` を言語切替と数えました。`75b34e1` はこの1つだけを除外し、他の header/footer の select と `#lang-footer` は引き続き禁止します。
- **番号：** PR #9（`feat/ja-highlight`）が D89–D92 と N14 を使うため、このブランチは **D93–D95** と **N15** にしました。commit の題名は書き換えていません。`DECISIONS`・`HANDOFF`・`CHANGELOG`・`tests/browser/lib/parity.js` は、後でマージする側で手動の競合解消が必要になる場合があります。
- **検証（ローカル、ポート 4401–4404）：** 単体 497 成功 / 39 ファイル、build 成功、build 検査 6 成功。backup / sync / stability の browser は Chromium 31 成功、iPhone WebKit 8 成功。戻し方の grant / revoke は PGlite（ローカル PostgreSQL）で確認しました。全 `npm test` は実行していません。

### 公開の順番（すべてオーナーの作業）

SQL：`supabase/migrations/202612220001_backup_generation.sql`。1回だけ実行します（2回目は失敗し、何も変わりません）。既存の行は変えません。

1. **dev** に SQL を適用します。
2. dev で `npm run test:rls -- --prepare`、表示された SQL、`npm run test:rls` を実行します。前のテスト利用者は片付け済みなので、`.env.local` に `KB_RLS_` の行が残っていたら先に消します。
3. この PR の Preview（dev 接続）で、Mac Chrome と iPhone Safari を試します。dev に適用した後は、世代対応のない他の Preview（PR #9 など）はアップロードできません。
4. gate が通ったら、**prod** に同じ SQL を適用します。
5. **すぐに** PR #10 をマージし、Cloudflare の Production の反映を確認します。
6. Mac と iPhone でページを再読みこみします。同期済みを確認してから、新しいアプリで「記録を書き出す」をします（今の本番アプリには書き出しがありません）。読みこみは、その後で使います。

逆の順番（SQL より先にマージ）にしないでください。新しいアプリの同期がすべてエラーになります。学習記録は端末に残ります。

### 4 と 5 の間（今の本番アプリ）

- 学習はできます。記録は端末に保存されます。
- サーバーからの受け取り（読みこみ）はできます。
- **送信はできません。** 送る記録があると同期エラーになります。送信待ちは端末に残り、再試行されます。

### 古い版を開いたままの端末

- 上と同じです。学習できますが、送信できません。再読みこみが必要です。
- 再読みこみの前にどの端末も「記録を読みこむ」を使っていなければ、送信待ちは新しいアプリがそのまま送ります。
- 先に別の端末で「記録を読みこむ」を使った場合は、古い端末の未同期の記録は混ざりません。その端末の「置きかえ前の控え」に残ります。だから、**全端末を再読みこみして同期済みにするまで、読みこみは使わないでください。**

### 元に戻す方法

- **SQL だけ適用して、まだマージしない／やめる場合**、または **マージ後でも、まだ一度も読みこみで置きかえていない場合**：
  1. SQL Editor で確認します。結果が `0` のときだけ次へ進みます。
     `select count(*) from public.sync_datasets where generation <> '00000000-0000-0000-0000-000000000000';`
     ログイン中の読みこみが送信待ちの端末がある場合も、戻しません。
  2. `grant insert, update on public.items, public.review_logs to authenticated;`
  3. マージ済みなら、Cloudflare Pages で前の Production デプロイへ rollback します（`main` は revert の PR で戻します）。
  - 新しい表と関数は残して問題ありません。SQL ファイルは再実行しません。新しい版をもう一度出すときは `revoke insert, update on public.items, public.review_logs from authenticated;` だけを実行します。
- **一度でも置きかえた後：** 古い版へ戻しません。権限も戻しません。古い端末の記録がサーバーに混ざります。世代対応を保ったまま修正を出します。どうしても古い版にすると、学習はできますが送信はできません。

## Backup export / import — 2026-12-22 (Codex, builder; D93–D95)

- **Starting point:** correct primary checkout, clean tree; fetched and fast-forwarded `main` to `dc726d3`, which merges the card-reset fix PR #8. Created the owner-requested `feat/backup`. No main push/merge/history rewrite, service operation, key output or full local `npm test`.
- **Product:** right-account-menu 「記録を書き出す」「記録を読みこむ」, also available while signed out. One versioned/checksummed JSON with exact raw Appendix A study/settings values, live SM-2 state/logs/daily/practice/deck options, migration markers and opaque D87 archive. Exclude auth/session, sync metadata, undo, diagnostics and recovery bookkeeping. D93 explicitly supersedes only D87's backup exclusion; archive never enters study/replay/sync. Japanese catalog only; English/Korean stay frozen.
- **Import:** format/version/checksum/live-shape validation precedes confirmation and all writes. Confirmation triggers download of the current records first, then one verified local transaction replaces data, clears undo and commits new ownership + durable replace intent. On local write/verification/quota failure, restore exact raw values and keep views/metadata unchanged. Signed-out import clears the old baseline and affects only this browser; later sign-in follows D76. Signed-in import validates membership/generation online; later communication failure retains a retryable job, including across reload/sign-out/return.
- **Other-device mechanism:** every server import atomically replaces items/logs and publishes a new UUID generation. Every normal push is a generation-checked RPC under the same per-user `FOR UPDATE` lock. A racing old push either precedes (and is overwritten by) the import, or fails the generation check. `expected_user_id` also binds delayed requests to the authenticated user, preventing a session-switch request from writing into the new account. Direct authenticated table writes are revoked so old clients cannot bypass this check.
- **Adoption / unsynced reviews:** before pushing, current-version devices detect a different generation, stage a complete server snapshot, and save each displaced raw study/settings copy in device-only `kb_backup_recovery` before replacing live data/metadata atomically. Clear old outbox/cursors/baseline/undo and active Cards/False friends/practice/quiz memory. Old unsynced reviews are kept only in these recoveries, never unioned into the imported dataset. The menu selects/downloads any recovery as a valid backup; later imports do not overwrite earlier copies. Quota failure blocks adoption and old pushes. Recovery size cannot trigger live-log pruning. Ordinary D77/D88 merging/card stability is unchanged.
- **Retries / races:** lost replace acknowledgement is idempotent via the operation UUID; subsequent local reviews remain in the ordinary outbox and survive retries. Concurrent replacements based on the same old generation do not overwrite each other blindly: the already-committed generation is adopted, displaced input is retained and a Japanese result explains it. Legacy Stage 4 metadata without a generation is treated as the fixed initial generation, so upgrading an old offline device cannot upload pre-import history.
- **SQL / rollout:** owner-only migration `supabase/migrations/202612220001_backup_generation.sql`; not applied to any external service. `docs/BACKUP.md` describes format/recovery, dev-first RLS/Preview acceptance, prod coordination and old tabs needing reload. The updated real dev RLS script accepts only synthetic `--prepare` accounts because it now exercises full replacement. Local PGlite executes both actual migrations with synthetic auth roles; it is not hosted Supabase evidence. Owner dev RLS and actual iPhone file-save UI remain owner validation steps.
- **Builder choices (invisible):** canonical SHA-256 checksum over metadata + raw-string values, explicit key allowlist and 50 MiB picker limit; staged codec + existing verified `S.transact`; fixed initial epoch plus random operation UUIDs; dev-only PGlite 0.6.4; focused iPhone WebKit CI pass. Parity normalizes only the newly approved backup dialog and hidden file-input state in addition to the existing sync UI; no old study key/markup/style/pixel check is removed.
- **Validation:** `npm run test:unit`: **497 passed / 39 files** (42 backup tests, including 8 executable local PostgreSQL cases). `npm run build`: succeeded; `npm run test:build`: **6 passed**. Focused Chromium backup/sync/stability/cards/SM-2/undo/parity: **101 passed / 10 existing D71 skips / 0 failed** (3.1 minutes; parity **23/23**). Final iPhone-profile WebKit backup pass: **8 passed / 0 failed** (11.7 seconds), including actual download + native file chooser events, rollback and all four menu widths. The WebKit context explicitly uses iPhone UA, touch/coarse pointer, mobile viewport and device scale. No full local `npm test`. Ports 4401–4404, one worker; all started test servers/browsers are stopped.
- **Reproduction commands:** `KB_PREVIEW_PORT=4401 KB_BASELINE_PORT=4402 KB_SYNC_TEST_PORT=4403 KB_PARITY_PORT=4404 npx playwright test tests/browser/backup.spec.js tests/browser/sync.spec.js tests/browser/sync-stability.spec.js tests/browser/cards.spec.js tests/browser/sm2.spec.js tests/browser/undo.spec.js tests/browser/parity.spec.js --trace off --reporter list`; then the same port variables with `npx playwright test --config playwright.backup-webkit.config.js --trace off --reporter list`. Traces were disabled locally only to avoid filling the owner's disk, not to change assertions.
- **Local test issues resolved:** the initial parity trial exposed only the new hidden `#backup-file` form state (plus its new dialog subtree). Normalize exactly those approved additions, then rerun the unchanged 23 comparisons. A later end-to-end case called the test-only sync API before reload initialization; the helper now waits for that API to exist. The owner's Mac also hit ENOSPC during a failing parity trial; stopped only this assignment's tests, did not kill other projects or delete their files, and used `--trace off --reporter list` for subsequent local verification. CI retains its existing trace policy.
- **CI follow-up:** latest-head run [51080773462](https://github.com/hanjejeme2023-oss/kanjibridge-app/actions/runs/51080773462) on `241314d` completed unit/build, then Chromium **151 passed / 67 existing D71 skips / 13 failed**. All failures came from the old D71 helper treating every header `select` as a language switch: the new, initially hidden `#backup-recovery-select` is a backup-date selector. Exclude exactly that approved selector while still forbidding every other header/footer select and `#lang-footer`. The backup two-device case now also calls the real Japanese-language guard while recoveries exist and checks the recovery selector's Japanese purpose. Targeted i18n + backup rerun: **26 passed / 35 existing D71 skips / 0 failed** (29.1 seconds), adding 18 unique Chromium passes; local totals **119 unique passed / 45 existing D71 skips**. The updated iPhone-profile WebKit backup pass also succeeded **8/8** (11.7 seconds), including the recovery-language guard. No product behavior, language switch, frozen catalog, old study comparison or assertion tolerance changed. Push the follow-up normally and wait for its latest-head CI.
- **CI / PR:** implementation `f9c27e6` is pushed to `feat/backup`; [PR #10](https://github.com/hanjejeme2023-oss/kanjibridge-app/pull/10) is draft / base `main`. This documentation follow-up links the review and evidence; wait for its latest-head checks. The final session report and PR checks record the actual CI outcome. The owner applies migrations and merges.
- **Next:** Claude Code — fresh-session gate of `feat/backup`, including generation fencing, failure rollback, delayed-request user binding, old-client denial, raw archive exclusion from sync, unsynced recovery and latest-head CI; owner dev migration/RLS + Mac/iPhone Preview acceptance, then owner merge. Example-sentence translation highlighting is a separate assignment.

## PR #9 gate fix — 2026-12-23 (Claude Code, builder; D91/D92 span rules)

- **Spans:** every one of the 10,367 examples was annotated a second time without the existing span shown, and all 1,142 disagreements were decided one by one. Then all exceptions, all spans longer than 8 characters, all false-friend (`ff`) items and every gate-listed key were read again. 798 entries differ from the gated version: 10,312 spans, 55 reasons (merged 40, other 6, particle 5, classifier 3, affix 1, dropped 0; was 23). All gate proposals were followed (`w00135:vi:ff` 返, `w02183:zh:ff` 間).
- **Limits:** the second pass was not fully blind (the gate document and format checks showed some existing spans). Where both passes agreed, `card` spans of 8 characters or fewer were not read a third time, and the third reading still found errors elsewhere, so some errors probably remain. CI does not check linguistic correctness.
- **N14 (G2):** the old setup flattened the whole translation and restored by matching text. It now unwraps only `mark[data-ja]` and puts the same mark back around the same nodes. Negative controls: `tests/browser/parity-n14.spec.js` (2 of 3 failed on the old code).
- **Next:** a fresh Codex session gates this branch again with a new random sample, then the owner checks the preview and merges.

## Japanese highlight and example-first new cards — 2026-12-22 (Claude Code, builder; D89–D92)

- **D89:** `newCardOrder(lang)` (`src/app/srs/context.js`) moves words without a `:card` example behind all other new words; `queue.js` uses it. Vietnamese 142 and Chinese 986 deck words move. `fullOrder` (deck sizes, Sound pairs) is unchanged.
- **D90:** no new examples.
- **D91/D92:** `src/app/data/example-ja-spans.json` has one entry per example (10,367): 10,344 spans, 23 reasons (merged 10, particle 5, classifier 4, other 3, affix 1, dropped 0). Claude annotated all of them in this session; CI checks structure and validity, **not whether each span is linguistically right** (only samples were read). `docs/JA_HIGHLIGHT_EXCEPTIONS.md` is generated by `node scripts/ja-exceptions.mjs`.
- **UI:** `translationMarkup` (`cards.js`, also used by `ff.js`) over `splitJa` (`src/app/lib/ja-mark.js`); existing `.example mark` style. The span file is a separate 618 kB chunk (99 kB gzip; Vite warns about its size) loaded at startup with `data.js`; if it fails, translations stay plain.
- **Parity:** one new normalisation, N14 (STAGE3_SPEC §13.3).
- **Local validation:** unit 464 passed / 38 files; build succeeded, build test 6 passed; `check:data` passed; `ja-highlight.spec.js` 13 passed (375/390/768/1280). cards/parity/sm2/gate/undo: 76 passed, 10 existing skips, 1 failed (P3) because the Mac's disk was full (ENOSPC); parity rerun with `--trace=off` 23/23. No full local `npm test`; ports 4421–4424.
- **Next:** a fresh Codex session gates this branch (include a sample review of the spans), then the owner checks the Cloudflare preview and merges.


## Card reset fix — 2026-12-22 (Codex, builder; D88)

- **Cause / reproduction:** `refreshSyncedState()` unconditionally cleared `cur`, `flipped`, typed-answer state, undo markers and the False friends batch, then rendered the whole current view whenever the engine materialized incoming rows. A real remote review/daily/setting caused the reset; empty sync and an ordinary own push acknowledgement did not. Before the application fix, the new unit suite had **3 failed / 1 passed**, and the first Chromium regression failed because `#cardbox .reveal` disappeared after B reviewed A's revealed card. Tests were written and run before the fix. The later same-card unit case extends this evidence.
- **Fix:** incoming data refreshes storage-backed model values and Cards toolbar/counts/header without replacing active card DOM. It keeps the current key, input/focus, answer, preview intervals, timestamps, practice/undo state and per-showing audio state. Remote target changes wait for the next card boundary. A synced dayStart change or visibility event cannot close an active card. A local grade uses the latest stored SM-2 state and the existing D77 union/replay; then the next card is selected from the current queue. Active False friends Learn also keeps its face/batch. Mute only cancels speech when it changes to On.
- **Prevention:** `tests/browser/sync-stability.spec.js` covers same-card reviews, daily/settings, own push/ack, repeated pulls during four questions/answers and undo, target/dayStart, 2-second debounce, 5-minute timer, focus/visibility/pagehide, signed-out study, listening Off, practice and False friends Learn. It asserts actual DOM identity and unchanged answer markup, focus/input, audio counts and final history convergence. Fake backend only; no external service was touched.
- **Boundary follow-up:** the extended dayStart regression switches the boundary again after reveal. It failed with progress width 0 before the follow-up: `doneToday` was incremented before the delayed day check reset it. Normal grading now checks the day before incrementing the session count, preserving both the open answer and the completed answer count. The trigger case also exercises the actual hidden-visibility branch.
- **Device diagnostics:** `kb_debug_log` is a best-effort silent ring of at most 200 `{at,event,reason}` entries. Only bounded codes are allowed; no card IDs, answers, email, URL, keys, raw errors or stacks. It records render-reset reasons, sync start/end/errors, incoming application and runtime errors. Appendix A classifies it as device-only; it is outside the sync allowlist and survives replacement. Unit tests cover bounds, sanitization, unavailable storage, subscription silence and no upload. D87 failure still leaves exact original storage unchanged; diagnostics do not write on that path.
- **Validation:** `npm run test:unit`: **453 passed / 36 files**. `npm run build` and `npm run test:build`: build succeeded, **6 passed**. The requested sync/cards/undo/sm2 specs plus the new stability spec: **70 passed / 10 existing D71 skips / 0 failed** (1.6 minutes; 7 new stability cases). No full local `npm test`. One worker; ports 4401–4404. The two practice and undo storage snapshots exclude only the newly authorized `kb_debug_log`; all original study-data comparisons remain. The original D87 failed-archive assertion remains unchanged.
- **Run:** `KB_PREVIEW_PORT=4401 KB_BASELINE_PORT=4402 KB_SYNC_TEST_PORT=4403 KB_PARITY_PORT=4404 npx playwright test tests/browser/sync-stability.spec.js tests/browser/sync.spec.js tests/browser/cards.spec.js tests/browser/undo.spec.js tests/browser/sm2.spec.js`.
- **CI follow-up:** run `51051784765` on `34acbde` had 134 browser passes / 67 D71 skips / 22 parity failures. Every failing diff was solely the newly authorized `kb_debug_log` key; all 7 stability cases passed. The unchanged P6 rules case reproduced the same diff locally before the follow-up. Add exactly this new §3.2 device-only key to the existing N10 storage list; keep every existing learning-data comparison, markup/style assertion, checkpoint and pixel tolerance intact. Dedicated diagnostic tests still verify its real contents and no upload. After the exact-key list update, the full parity spec passed **23/23** locally (3.8 minutes); the targeted unit checks for diagnostics, inventory and public files passed **8/8**. Local browser coverage is now **93 unique passes**, plus the existing 10 D71 skips. The interrupted earlier parity attempt produced no completion result; its identified orphan test servers were stopped before the successful clean rerun. All started servers/browsers are stopped.
- **Review / CI:** push `fix/card-reset`, open a draft PR to `main`, and check the latest head with `gh pr checks`. The final session report records the actual CI outcome. An earlier revised-code Chromium run had a one-off page-navigation timeout before the assertions; the unchanged case passed in the next run. The subsequent practice/undo snapshot differences and an early diagnostic write on D87 failure were corrected as described above.
- **Builder choices (invisible):** a dedicated Cards chrome refresh, deferred target/day transition, bounded-code silent diagnostics, and a controllable fake clock for sync-trigger tests. No dependency, scheduler, sync merge rule, UI string, CI job or timeout was changed. The owner's requested behavior is recorded as D88.
- **Next review:** fresh-session gate of this bug fix, then owner preview test/merge. After that: backup export, then example-sentence translation highlighting (separate assignments).

## Current status — 2026-12-22 (owner confirmed)

Stage 3.3 and Stage 4 are merged in PR #6 and PR #7 and live on kanjibridge.app since 2026-12-22 (`main` merge `7fa5c6a`). Production migration is applied; production `members` contains only the owner; production sign-ups are OFF. Cloudflare Pages Production uses prod connection values and Preview uses dev values. Dev test users have been cleaned up. Stage 4 owner setup is done. No service was accessed to make this documentation update; these facts come from the owner's assignment.

Current assignment: `feat/backup` from merged card-reset `main` (`dc726d3`), in the primary checkout. Build backup export/import and safe cross-device full replacement per D93–D95. Local ports 4401–4409; never run the full `npm test` locally. Do not use the former Stage 4 checkout or deleted remote stage branches.

Work order: card-reset PR #8 merged → this backup assignment → example-sentence translation highlighting (separate assignment).

The entries below are historical build/gate records, not current pending deployment or setup instructions. Existing future-stage notes and safety rules remain valid.

## Where we are (2026-12-22)

### Stage 4：gate 指摘の修正（Codex、builder）

対象の独立 gate は `c955df6` の `docs/STAGE4_GATE.md` です。この FAIL 記録は変更せず、今回の修正を新しいセッションの再 gate #2 に渡します。

- **G4-F1：** `createLocal` は設定を先に保存し、その端末の有効な deck 設定から学習日を計算します。UI が持つ古い開始時刻を daily の選別に使いません。初回ダウンロード、両方向の明示置換、通常 pull、書き込み途中の再適用で共通の順序です。設定だけの変更でも、cursor より前にある当日の cached row を再び反映します。日ごとの ID と base を保ちます。
- **G4-F2：** ログアウト中も完了した baseline と最後の所有者を保持します。owner 自体は null のままです。同じ利用者だけが baseline を再開し、ログアウト中の復習を scan して、他の端末のログと D77 の union にします。前の版で initialized が消えた端末も、成功した lastSync から再開できます。別利用者には引き続き選択が必要です。
- **G4-F3：** `npm run build:parity-test` と専用ポート 4413 を追加しました。子プロセスの接続値を空に固定し、通常 build と fake backend の build とは分けます。parity の変更は接続先だけで、比較・許容値・checkpoint は変更していません。
- **G4-N1：** `STAGE4_OWNER_SETUP.md` は、dev の migration / prepare SQL / RLS 44 成功（2026-12-22）と、PR #7 の base がすでに main である状態へ更新しました。今回、RLS の再実行や外部サービスの操作はしていません。テスト利用者 A/B と KB_RLS_ 行の片付けはオーナーの作業です。
- **修正前の失敗：** 実装が c955df6 のままの状態で、新しい単体 13 件がすべて失敗しました。G4-F1 は daily がない / 前の日のまま、G4-F2 は synced の期待に対して choice でした。新しい browser 2 件も失敗し、F1 は `base=0` と ID 1 件（期待 base=2 / ID 2 件）、F2 は choice でした。F3 を直す前にも、dev 設定ありの P1-08 の「識 / 讀」の不一致を再現しました。
- **回帰の範囲：** F1 は 4→12 と 12→4、auto download、local/server の置換、通常 pull、cached day の 9 単体ケースです。F2 は同じ利用者の再ログイン、ログアウト中の学習と別端末の学習の union、再読み込み、auth のログアウト通知、旧 metadata の 4 ケースです。ブラウザーでも両 blocker と A→B のガードを確認します。
- **カード表示の既存仕様：** bare daily にある導入済み・未回答の 2 枚は §5.1 により回答を続けられます。queue の仕様は変えていません。browser は gate と同じ日時・開始時刻・ID / base / 上限を確認し、既存 2 枚だけを回答できて、3 枚目を導入せず終了することを検査します。その後、両方向の開始時刻変更でも新規カードを増やしません。
- **ローカル検証：** 単体 443 成功（34 ファイル）、build 成功、build 検査 6 成功。sync / parity / sm2 / upgrade の browser は 44 成功、スキップ 0（4.4 分、parity 23/23）。接続値を空にした別条件の parity も 23/23 成功（3.9 分）です。最終サーバー設定でも、同じ parity helper を使う既存 gate 7 件と新しい回帰 2 件が成功しました（追加 7 種類、browser 合計 51 種類成功）。公開ファイル guard 2 件も成功しました。ポート 4410–4413、1 worker。起動したサーバーとブラウザーは終了しました。全 npm test は実行していません。
- **確認コマンド：** 通常条件は `KB_PREVIEW_PORT=4410 KB_BASELINE_PORT=4411 KB_SYNC_TEST_PORT=4412 KB_PARITY_PORT=4413 npx playwright test tests/browser/sync.spec.js tests/browser/parity.spec.js tests/browser/sm2.spec.js tests/browser/upgrade.spec.js`。別条件は接続の環境変数を空にし、同じポートで `npx playwright test tests/browser/parity.spec.js`。`.env.local` の値や内容は表示・変更していません。
- **実装上の選択：** 学習日の明示引数、設定→daily の順序、既存 baseline の再利用、接続なしの専用 parity build。新しい製品判断や UI 文言はありません。D84 の seed と D87 の raw archive / 起動停止は変更していません。
- **CI：** この修正を push した後、`gh pr checks 7` で修正 head の完了を待ち、終了報告に実結果を記録します。PR #7 は draft / base main のままです。

### Stage 4：main の D87 を merge（Codex）

オーナーの新しい指示により、Stage 3.3 のマージ済み `origin/main` (`6ecd957`) を `stage4` に通常の merge で取り込みました。rebase・履歴の書き換えは行っていません。以下の 2026-12-21 の記録は当時の履歴です。

- D87 の raw 退避・検証・失敗時の復元と起動停止を、そのまま採用しました。旧 FSRS の変換と active legacyFsrs はありません。
- 共通の純粋な SM-2 再生を保ち、main の `replaySm2` と同期の `replayCard` は同じ処理を使います。同期での同時刻は UUID 順です。
- `kb_archive_fsrs` と `kb_fsrs_archive_version` は端末専用です。Appendix A を更新し、同期が読まない・送らない・置換でも消さないことを確認しました。
- 競合した 7 ファイルは、D87 と Stage 4 の機能を両方残して解決しました。文書・履歴も両側を保ちました。
- ローカル検証：単体 430 成功、build 成功、build チェック 6 成功。sync / parity / SM-2 設定 / cards / D87 起動の browser は 71 成功、既存 D71 の 6 スキップ（5.0分）。ポート 4410/4411/4412、1 worker。全 npm test は実行していません。
- 禁止された絶対ホームパスは追跡ファイルから見つかりません。公開ファイル検査も成功しました。
- PR #7 は push 後に base を main へ変更し、draft のまま CI を確認します。実 RLS と実機確認は引き続きオーナーの作業です。


## Where we are (2026-12-21)

### Stage 4：実装済み、gate 待ち（Codex、stacked assignment）

**終了時の確認：** PR #7 は draft、base `stage3-3`。実装コミット `e8612e6` の CI は成功（16分17秒）：単体 375、build 6、browser 143 成功 / D71 の 67 スキップ。Cloudflare Pages も成功しました。
並行中の Stage 3.3 gate の追加更新により、PR は `CONFLICTING` / `DIRTY` です。最終確認時の GitHub base は `00b9d83`、共有ローカルの追跡 ref には `e1b517a` も見えています。
オーナーの指示どおり、今回は rebase していません。次の rebase 指示を待ちます。CI の成功は更新前の base に対する実装の結果であり、更新後の base に取り込めた証拠ではありません。
CI: https://github.com/hanjejeme2023-oss/kanjibridge-app/actions/runs/50773991906
PR: https://github.com/hanjejeme2023-oss/kanjibridge-app/pull/7

オーナーの今回の指示で、`origin/stage3-3` の `a689074` から `stage4` を作りました。
Stage 3.3 の gate と並行するため、専用 worktree だけで作業しました。自分では rebase していません。
PR は draft、base は `stage3-3` です。#6 が終わるまでマージしません。

- Appendix A：全保存キー、SM-2、月ごとのログ、D80 設定、旧 FSRS の控え、戻す履歴を分類しました。
- SQL：`supabase/migrations/202612210001_stage4_sync.sql`。4 テーブル、RLS、サーバー時刻、ログの変更制限です。まだ DB に適用していません。
- 同期：端末へ先に保存し、確認が来るまで送信待ちを残します。競合は共通 SM-2 再生で作り直します。取り消しは tombstone です。ログの番号は端末ごとに変換します。
- 初回選択・別利用者・招待外・ログアウト、Google redirect と元のタブへの復帰を追加しました。日本語だけです。CSS ファイルは追加していません。
- `src/srs/replay.js` は Stage 3.3 移行と同期で共通です。カードの wire value は `{ state, logs }`（SM-2 配列と元ログ UUID）。同時送信の古いスナップショットを検出します。
- 端末専用 `kb_sync_state` は outbox、カーソル、所有者、ログ対応表、置きかえ途中と受信の書き込み途中の記録を持ちます。容量不足ではエラーにし、ローカルの記録を残します。容量整理は「戻す」と区別します。
- fake backend は `--mode sync-test` の別ビルドだけです。本番ビルドにはテスト用の入口がありません。`KB_SYNC_TEST_PORT` で専用テストサーバーのポートを変えられます。
- ローカル：対象の単体・build テスト 340 件を実施。既存 browser は 59 成功 / D71 の 16 スキップ、parity は 23 成功、新しい同期・画面は 13 成功。全 `npm test` は実行していません。ポートは 4410/4411/4412。起動したサーバーとブラウザーはテスト終了時に停止しました。
- CI は PR で確認します。dev の接続情報がないため、実 RLS は未実行です。本物の Google ログインと Mac/iPhone の本番確認もオーナーの作業です。手順と正確な SQL：`docs/STAGE4_OWNER_SETUP.md`。
- gate の重点：同じカードのオフライン競合、同期済み復習の戻す操作、日ごとの上限、再読み込み後の再送、他の利用者への切り替え、初回の置きかえ、RLS の実出力。画面の文言はオーナーが Preview で確認します。

### Stage 3.3 status before the stacked assignment

Stage 3.2 merged in PR #5 (`f1a1304`). Stage 3.3 is on `stage3-3` in [PR #6](https://github.com/hanjejeme2023-oss/kanjibridge-app/pull/6). Read D79–D86 and `STAGE3_3_SPEC.md` before the gate. D71 still freezes English and Korean. Stage 4 waits for the owner merge.
Stage 3.2 merged in PR #5 (`f1a1304`). Stage 3.3 is on `stage3-3` in [PR #6](https://github.com/hanjejeme2023-oss/kanjibridge-app/pull/6). Read D79–D87 and `STAGE3_3_SPEC.md` before the gate. D71 still freezes English and Korean. Stage 4 is being built in a separate checkout stacked on stage3-3; it must be rebased on the fixed branch after the fresh gate.

### Stage 3.3 re-gate R1 fix (Codex, 2026-12-21)

- Unversioned partial stores are detected by the presence of any archive-list key, independent of JSON parsing or content. Corrupt cards, empty cards and practice-only stores are archived as exact raw strings before reset. The existing verified transaction still reads back the archive before deleting live values or setting either completion flag. Fresh stores create no archive; versioned SM-2, settings, the D87 failure message and stop/retry path remain unchanged. No migration for preview stores already marked complete.
- Invisible builder choice: keep the v2-only exception when `kb_srs` exists and every study key belongs to the v2 key set; any later SRS key, even corrupt or empty, requires archiving the whole old study store. Key existence is the only evidence used for this distinction.
- Regression evidence on the old application code: A/B/C unit cases failed (3 failed, 32 passed), and the new A browser case failed because `kb_archive_fsrs` was absent. The fresh/settings-only and v2-only unit cases passed. Added per-key checks for empty string, empty object/list, JSON null/number and malformed JSON; also a mixed v2/corrupt-card case. The A browser case checks raw archive text after grading and reload and exactly one saved review.
- Local validation: 372 unit checks passed (28 files); build and 5 build checks passed. `upgrade`, `cards`, `sm2`, `undo` and the additional `odd-storage` browser specs: 56 passed, 10 existing D71 skips, no failures (1.7 minutes). No full local `npm test`; ports 4401/4402, one worker; Playwright closed its servers and browsers. PR #6 runs the full CI suite; verify the final commit with `gh pr checks 6` before re-gate #2. Gate report and Stage 4 checkout were not edited.
- Fixture follow-up: the P2 seeded glyph and P4-null parity tests used practice-only data without a format version, which D87 now correctly archives. Local runs reproduced the P2-05 and P4-null-rules failures. Their live-practice fixtures now explicitly declare `kb_sm2_version = 1`. No application code, comparison, tolerance or checkpoint changed in this follow-up. The full parity spec passed 22 cases and exposed P4-null; the final focused P2/P4-null rerun passed both (23 unique parity cases passed, 79 unique browser cases passed overall, plus 10 D71 skips).

### Stage 3.3 post-gate fixes (Codex, 2026-12-21; D87)

- D87 supersedes D86 and the conversion notes below: FSRS-era values are archived and reset, with no FSRS-to-SM-2 conversion. The previous gate report remains historical FAIL until a fresh independent gate.
- Format is determined by `kb_sm2_version = 1`, not the names of the language keys. Live names stay `kb_fsrs_zh`, `kb_fsrs_vi`, `kb_revkeys`, `kb_revlog_*`, `kb_srs_day`, `kb_srs_known`, `kb_srs_undo`, `kb_srs_cfg`, `kb_srs_ui`, `kb_srs_meta`. Legacy app-v2 `kb_srs` migration remains available for v2-only stores.
- `kb_archive_fsrs` contains `{ format, version, createdAt, values }`; `values` maps each old study key to its exact raw string. It includes every old study value, including custom added words, practice results and `kb_legacyFsrs`. It is device-only, excluded from live reads, JSON log export, storage-guard pruning, reset and future sync. Stage 4 must never include it in a blanket `kb_` sync. `kb_fsrs_archive_version = 1` records D87 completion; the live SM-2 format version remains 1.
- Startup now archives/verifies before removing any old study value and commits flags last. Failed writes, removals or read-back verification restore exact raw values and stop initialization, grading and undo; reload retries. Daily/review limits, listening, autoplay, mute and other settings remain. Already-versioned SM-2 data is retained; only an existing legacy copy is archived in that case.
- Pure SM-2 replay is exported as `replaySm2(key, rows, options)` from `src/srs/replay.js`. Stage 4 supplies rows for one resolved card key after filtering tombstones; rows are sorted by ms ID. The D85 8-value row and D84 deterministic seed are retained. This helper does not read archives or FSRS state.
- Invisible builder choices: raw verified storage transaction with rollback; a separate D87 completion flag keeps the existing SM-2 version compatible; browser scheduler fixtures declare the SM-2 version explicitly; live-log guard excludes the archive. No new dependency or CI job.
- Local validation: 348 unit checks passed (28 files); build and 5 build checks passed. Six related browser specs: 74 passed, 16 D71 skips; final focused rerun (SM-2, language resolution and parity): 17 passed, including 4 already counted SM-2 cases (87 unique passed browser cases in total). Ports 4401/4402, one worker. No full local `npm test`. CI for the pushed fix must be checked with `gh pr checks 6`; the next gate verifies the final commit.

- First CI for `e1b517a`: unit/build passed; browser 131 passed, 67 skipped, 1 failure. The old Reset assertion matched every `kb_fsrs_` prefix and misclassified `kb_fsrs_archive_version` as card data. The follow-up test names the two live language keys precisely and asserts both version/completion flags survive Reset. No application code changed in this follow-up. Local `gate.spec.js`: 7 passed; 348 unit and 5 build checks passed again (94 unique local browser cases passed across this assignment, plus 16 D71 skips). The next CI run must pass before the fresh independent gate.

### Stage 3.3 build notes

- `src/srs/sm2.js` ports the X7 scheduler and deterministic seed. Grading is manual. D85 counts early reviews as type 1. Japanese buttons round 330 seconds to six minutes. Learning delays include fuzz, so the actual due time may be later.
- `grade`, `preview` and `memory` remain in `src/app/srs/index.js`. Removed `retrievability`, `stability`, `parameters` and retention helpers. Use `memory(key).ivl` (days), `.ease` (permille) and `deck()` in config.js.
- Kept the language keys `kb_fsrs_zh` and `kb_fsrs_vi` for compatibility. With `kb_sm2_version = 1`, values are [due minutes, interval days, ease permille, state, reps, lapses, remaining steps, last minutes, born?, leech?]. Minutes can be fractional.
- `kb_legacyFsrs` preserves old language objects and is in the JSON log export. Replay orders grades by time. Cards without retained grades keep dates and counts, with interval estimated from dates and initial ease from the deck. Grade 0 denotes a v2 import.
- UTC monthly logs store [id in ms, kb_revkeys index, rating, duration in ms, interval, last interval, ease, type]. Negative intervals are seconds. Stage 4 must resolve the local key index for card_key and supply its own UUID log_id.
- Same-date ties use the card key and study day for a stable shuffle. The deck lives in `kb_srs_cfg.deck`. The existing language limits stay in `newPerDay.main`. D81 fixes the action to tagging only. The lists have no filters, so Settings shows the count.
- Local checks through 6446ada: 319 unit checks, build and 5 build checks passed. Playwright on 4401/4402, one worker, cards, undo, nav-owner, odd-storage and sm2: 59 passed, 16 skipped under D71. Five focused cases passed again after the boundary changes. Full suite on GitHub only.
- First CI on 6446ada: one Linux-only layout failure (three settings rows at 390 px). ce0b454 shortens the toolbar button while retaining the full dialog heading and accessible name. Same layout assertions, 6 local browser checks passed, 2 skipped under D71. All 319 unit and 5 build checks passed again. The next CI run passed single language and found a fourth row in Together. The button now shares the estimate line in Together. Targeted rerun passed 10 cases with 2 D71 skips. Check PR #6 for the final CI result.
- Gate focus: replay and backup, undo across day changes, Japanese labels at phone width, tag-only leeches, and preview intervals. The owner checks the preview and merges.

Read `PROMPT.md` first, then this file. Do **one** assignment for your role. Then:

- write the results and the next assignment back into this file;
- add an entry to `docs/CHANGELOG.md`;
- update `docs/DECISIONS.md` only for a new decision or proposal;
- commit with the prefix `[Claude]` or `[Codex]` and the stage, for example `[Codex] Stage 1:`;
- stop, ending this file with one line: `Next: <agent> — <task>`.

**Archive rule:** text removed from this file is moved **verbatim** to `docs/HANDOFF_ARCHIVE.md` **in the same commit**, under a heading with the date, the author and the commit it was taken from. Nothing is reworded on the way. Never drop an open problem, a note for a later stage or a rule that is still valid. Those stay here until they are done.

## Stage 3.1 build log (Claude Code, builder; started 2026-12-18, branch `stage3-1`)

The owner answered the spec's questions on 2026-12-18 ("all recommendations"): D59–D67 are in `docs/DECISIONS.md`, the spec is FINAL, the strings are approved (185 keys; Q5 = (a), so `overview.views_heading` does not change).

**Decisions made by the builder under spec §13 (no visible effect):**
- **Ports.** The test servers' ports can be set with `KB_PREVIEW_PORT` and `KB_BASELINE_PORT` (`tests/browser/lib/ports.js`; `playwright.config.js`, parity, i18n, site and baseline tests read them). The defaults stay 4173 / 4174, so CI is unchanged. This session uses 4401 / 4402.
- **Undo module API.** `src/app/srs/undo.js` exports `gradeWithHistory`, `knownWithHistory`, `skipWithHistory`, `undo`, `canUndo`, `pruneHistory`, `removeStep`, `lastStep` (re-exported by `srs/index.js`). `gradeWithHistory(key, rating, { now, duration, clickedAt, ff })`: `now` = the time the answer was shown (FSRS and the log), `clickedAt` = the real click time (the study day of the step). With `ff: { batch }` it also writes the Learn miss / ok counts (`kb_ffcard`) and keeps the batch as it was before. `grade()` additionally returns `prev`, `next` and `log` (`{ month, entry }` or null).
- **Store.** `appendLogEntry()` returns `{ month, entry }`; `appendLog()` still returns a boolean. New `deleteCard()` and `removeLogEntry()`.
- **Test helper.** `tests/unit/srs/undo-helpers.js` compares all stored keys except `kb_srs_undo` and `kb_revkeys`; an empty `[]` or `{}` counts as absent (the two harmless differences of spec §3.1).

**Steps 1–2 (engine, Reset, parity storage): done.** `deleteCard`, `removeLogEntry`, `grade()` returns its entry, `src/app/srs/undo.js`, `kb_srs_undo` in `resetSrs`, in the parity N10 key list and in the odd-storage test keys. 27 new unit tests (`undo.test.js`, `undo-tokyo.test.js`): every row of spec §3.1, Already know / Skip, toast removal, stale known step, someone-else changes, unwritable history, Reset, the 04:00 rule in two time zones, 42 undos after a cache reset across a UTC month boundary. `npm run test:unit`: 259 passed. Touched browser test: `odd-storage.spec.js` 8 passed (on ports 4401 / 4402).

**Steps 3–4 (↶ in the Cards tab and in False friends Learn): done.**
- **Built:** `src/app/ui/undoButton.js` (button, ⌘Z / Ctrl+Z label, scroll rule), `performUndo()` in `views/cards.js` (one history for both places, D62), `showLearnUndone()` in `views/ff.js`, the keyboard branch in `keyboard.js`, `common.undo_title` and `common.undone` in en/ja/ko (copied from `docs/STAGE3_1_STRINGS.md`), the "↶ Undone" tag, no "You: …" / verdict / "No answer" line after ↶, the toast and list undos remove their steps, the button greys at 04:00 (timer) and in practice and on the Already-known screen.
- **Decisions by the builder (spec §13, no visible change beyond the spec):** (1) the button uses inline styles and no new CSS rule, because parity N6 compares the original CSS rules in order (a first version with rules in `styles.css` failed 23 parity tests; fixed). (2) In Learn the slot is nested inside the first element of each screen (the "Batch 1 · 3/10" line, or `.done`), so `#fflist > div:first-child` still holds the progress text. (3) A new reading card shown by ↶ is added to today's `new` list (spec §4.5). (4) `switchView(view, preserve)` of `nav.js` (unused until now) takes a `preserve` flag so ↶ keeps the card it shows. (5) The platform is read when the key is pressed (`navigator.platform`, then the user agent), so tests can set it. (6) `tests/unit/i18n.test.js` reads `docs/STAGE3_1_STRINGS.md`; `PENDING_STAGE31_KEYS` lists the 8 `pairs.*` keys until step 6 (the gate checks that the list is empty).
- **Tests:** `tests/browser/undo.spec.js` (17 tests): grade and ↶ with the same four intervals and the same storage; several steps back and after a reload; practice, Already-known screen and completion screen; Already know and Skip; a born listening card; 04:00; Together and language selection; Learn (graduation, `kb_ffcard`, batch number) and the switch between the two places, also after a reload; Ctrl+Z, ⌘Z (platform set by the test), typed text, other tabs, empty history; layout in en/ja/ko at 390 and 1280 and at 375 × 667. The tests set the platform themselves because this PC is a Mac and CI is Linux. `npm run test:unit`: 259 passed. Touched browser tests: `undo.spec.js` 17 passed, `cards.spec.js` 35 passed, `parity.spec.js` 23 passed, `odd-storage.spec.js` 8 passed (ports 4401 / 4402).
- **Not done yet:** the full `npm test` (waits for the owner's OK, see the end of the build log); review screenshots (step 7).

**Step 5 and D67 (pairs data, the typed-answer fix): done.**
- **D67:** `syllables(text, 'zh')` in `src/app/lib/diff.js` now starts a new syllable at a second tone mark within one chunk. It changes the split of exactly 18 pinyin strings of `data.js` (the 11 deck words with both readings, and 7 words that are not in the deck or have no Vietnamese reading: `w05411 w08847 w09320 w09830 w09913 w13216 w13266`); the unit test lists them and checks that every other pinyin gives the same result as before. Regression tests in `tests/unit/diff.test.js`. **Visible change of the Cards view (owner-approved, D67).**
- **Pairs module:** `src/app/lib/pairs.js` (pure; imports only `diff.js`): `splitWord`, `pairWords`, `studiedIds`, `pickRound`, `createRound`, direction helpers. `tests/unit/pairs.test.js` (17 tests): 3,837 pair words with one syllable of each reading per character, the 11 words, the round (studied first, fill order, no repeat within the visit, fewer than 20, reset when a group is shown), the direction values and default, no storage call. Because D67 changed `diff.js`, the pairs module uses `syllables()` of `diff.js` directly (spec §5.2 had a private rule; the result is the same, 3,837 of 3,837).

**Step 6 (Sound pairs screen, strings, parity N13): done.**
- **Built:** `src/app/views/pairs.js` (the screen and the keys), the switch "Rules | Sound pairs" at the top of the Sound rules tab (`syncPairsMode`, called at the start of `renderRules()`; the `.tab-explain` line follows the mode), direction control (`kb_pairs_dir`, the only write), front (typed guess optional), back (one colour per character and per syllable, "You:" difference and verdict only when something was typed, rule tags, Again 1 / Good 3, practice note, V / C), end screen and "Next round". Reset drops the round in memory (`footer.js`). 8 `pairs.*` keys in en/ja/ko copied from `docs/STAGE3_1_STRINGS.md` (`PENDING_STAGE31_KEYS` is empty again).
- **Decisions by the builder (spec §13, no visible change beyond the spec):** (1) `#pairsmode` and `#pairsbox` are created in JS (the original `index.html` of the app is not touched), with inline styles and the existing `.seg`, `.stage`, `.rate`, `.progress` classes: no new CSS rule (parity N6). (2) The `.tab-explain` marker `data-i18n` is swapped with the mode, so a language switch fills the right line. (3) The round, the seen-set and the typed text are kept in memory only (§5.3); a language switch keeps all three. (4) The given reading is spoken when the front appears and the recalled one when the back appears, both only with "Play the answer automatically" on (D66); the Mixed direction is drawn once per word at the start of a round. (5) Keys in pairs mode are handled before the Rules quiz keys in `keyboard.js`; in Rules mode nothing changed.
- **Parity N13 (test method; please read):** spec §10 says the switch is `display:none` on the new page before measuring. To make that work, three small things were added in `tests/browser/lib/parity.js`, all for `#pairsmode` / `#pairsbox` only and only on the new page: (a) the switch is set to `display:none` from the moment it exists (an init-script observer), because hiding it only at capture time moved the clicked button 62 px away from the pointer and changed its hover state (P1-09 failed by 452 px); (b) the switch and the box are left out of the cloned markup, the computed-style list and the input list, because the DOM and the element index are compared; (c) the `nth-child` focus path ignores them, as it already ignores `#lang-footer` (N3). Nothing else was widened. **Owner: please confirm this reading of N13 (open note).** `parity.spec.js`: 23/23 pass.
- **Tests:** `tests/browser/pairs.spec.js` (11 tests): the mode and Rules mode as before; each direction; colours, tags and note on the back; typed difference and verdict (none when nothing typed); Again, counters "1 / 20" → "3 / 20" style, end screen, next round without repeats; keys Enter, Space, 1, 3, V, C and no Rules quiz action; autoplay on and off; a whole round writes only `kb_pairs_dir`; studied words first, language switch keeps the round and the typed text, reload starts a new round; a four-character word with the longest readings at 390 px without horizontal overflow; and the D67 Cards test (`bei ou` for 北歐 → Correct, no syllable marked wrong). Also run and green: unit (279), `i18n.spec`, `undo.spec`, `cards.spec`, `odd-storage.spec`, `nav-owner.spec`, `site.spec` (see the end of the log for the last run).
- **Test note:** the "automatically" switch is in the Cards tab, so the test turns it off there and comes back.

**Step 7 (review screenshots): done.** `tests/browser/stage3-1-shots.spec.js` (6 tests: en/ja/ko at 1280 and 390) writes 36 pictures to `test-results/stage3-1-shots/` (not committed; attached to the Playwright report like the Stage 3 ones): `undo-greyed`, `undo-active`, `after-undo`, `pairs-front`, `pairs-back`, `pairs-end`. Each test also checks that the page does not overflow horizontally and that the buttons are inside the picture. Claude Code looked at en 1280 (pairs back, pairs end, undo active), ja 390 (pairs front) and ko 390 (pairs back, after ↶): nothing is cut off, the characters and both readings share colours, the ↶ button sits under the progress bar, and the "↶ Undone" tag shows. The mock screenshots of the spec are not on this machine, so the match with them was judged by the spec text; the owner approves the pictures on the preview.

**D68 and D69 (after the owner's answers of 2026-12-18): done.** D68 = N13 as built, recorded. D69: `diffHtml` in `src/app/views/cards.js` asks the judge; when the verdict is Correct, all typed chunks get the correct style and nothing in the answer is bold (Cards and Sound pairs). `pairs.spec.js` now has 13 tests (two new D69 tests: `beiou`, `pingan`, `keai` in Cards; `gongren`-style input in Sound pairs, and a wrong answer still marks a syllable). Parity does not compare the Cards view, so it is unaffected.

**Full `npm test` (2026-12-18, after D68 and D69, commit `659a353`): all green.** Data check; unit 279 passed (26 files); build tests 4 passed; browser 187 passed in 13.5 minutes (this Mac, ports 4401 / 4402, the other Claude Code session idle by the owner's word). The new browser tests (`undo.spec.js` 17, `pairs.spec.js` 13, `stage3-1-shots.spec.js` 6) take about 2 minutes together, inside the 6-minute CI budget. Not run here: CI itself (the owner opens the PR).

## Stage 3.1 (2026-12-16)

**Stage 3.1 spec drafted; next: owner answers → builder** (Claude, 2026-12-16, branch `stage3-1` from `95c640f`). Docs only. D55–D58 (owner) are in `docs/DECISIONS.md`. The draft is `docs/STAGE3_1_SPEC.md` (undo and Sound pairs), the new wording `docs/STAGE3_1_STRINGS.md` (all ★). The owner answers the 8 questions of spec §15 and the ★ strings, with the mock screenshots in `<home>\kb-stage3-1-shots\` (`README.txt` explains each file). Then the architect marks the spec FINAL and the builder follows its §12. Trials ran in `<home>\kb-stage3-1-scratch\` (not part of the repository).

## Current status (2026-12-02)

**Stage 3 gate, round 2: PASS** (Claude, fresh session, 2026-12-02, commit `339d7c9`). G3-F1 to G3-F10 are fixed, D49–D53 work as written, the full local `npm test` passed twice (232 unit, 4 build checks, 151 browser tests), CI on PR #3 is green (22 min 4 s), and six stores made on the real production app upgrade without errors. Evidence: `docs/STAGE3_GATE.md`, "Round 2". No fix list. The owner tests the preview and merges; §14 item 13 (production) is open until after the merge.

**Stage 3 gate, attempt 1: FAIL** (Claude, fresh session, 2026-12-02, commit `fb05b55`). The record, the evidence and the fix list G3-F1 to G3-F10 are in `docs/STAGE3_GATE.md`. The main problem was that some saved progress of existing learners stopped the app at the start (G3-F1). A full local `npm test` was not green (5 tests hit the time limit with the PC on battery; they pass with a longer limit), and the second run was not done.

**Stage 3 build (builder: Claude Code).** The owner decided on 2026-12-01 that Claude Code builds Stage 3 instead of Codex, this time only. Steps 1–9 are built; the builder's record is in "Stage 3 build log" near the end of this file.

**Stage 2 item 15 (production): PASS. Stage 2 is complete** (Claude, 2026-12-01; evidence in `docs/GATES.md`, "Item 15: production"). The owner merged PR #2 as `5cb96b9`. CI `build-and-test` and "Cloudflare Pages" are green on it. `https://kanjibridge-app.pages.dev` `/`, `/ja/`, `/ko/`, `/app/` and their hashed assets are byte-identical to a local build of `5cb96b9`. In Chromium at 390, 768 and 1280 px, the switch is in the footer, `kb_lang` survives a reload, and there are 0 console errors.

**Stage 3 spec final (pending only the two ★ string checks)** (Claude, 2026-12-01, branch `stage3-learning`). The owner answered `docs/STAGE3_SPEC.md` §19 on 2026-12-01: "all recommendations"; the app chat (architect) reviewed the draft. Recorded as **D33–D45** (`docs/DECISIONS.md`): Q1–Q10 as recommended, except Q5 = (b) on the architect's recommendation (a "Skipped today" section with Undo all day, D37); the new Q11 = (b) (a per-language "Listening cards: On / Off" setting, D43); P14–P19 accepted with a Stage 4 amendment to P15 (D44, Open note 32); the ja 1280 nav overflow fixed with the Note 25 method (D45). `docs/STAGE3_SPEC.md` is final; `docs/STAGE3_STRINGS.md` is approved except the ★ rows of §3.7 (D37) and §3.8 (D43), which the owner checks on the screenshots `skipped-list-*` and `listening-toggle-*` in `<home>\kb-stage3-shots\`. Codex starts after that check. See "Stage 3 progress" below.

**Stage 2 gate 2A: PASS (attempt 2), and 2B items 13–14: PASS** (Claude, 2026-11-30, commit `e896550`, PR #2). Details are in `docs/GATES.md` ("Stage 2 gate, 2A attempt 2 and 2B").
- **2A:** only tests, the overview capture script, 5 overview images and docs changed since `8eb24c0`; no app code, strings, CSS, configuration or CI. G2-F1 and Note 29 are done as specified, and no check was weakened. Claude's full `npm ci && npm test` on `e896550` passed (34 unit, 4 build checks, 94 browser tests in 24.0 min; 24 min 11 s total; no build warning). CI `build-and-test` and "Cloudflare Pages" are green on `991f77c` and `e896550`. Item 9's two layout tests passed with a temporary `vi.json` on AC power.
- **2B:** the preview `https://stage2-languages.kanjibridge-app.pages.dev` serves exactly a local build of `e896550` (item 13). The owner approved the wording and the look on 2026-11-30 (item 14, "Owner answers"), including the footer effects of Notes 20 and 22 (D31).
- **Decisions D28–D32** (owner) are recorded in `docs/DECISIONS.md`. D28 renumbers the stages: Stage 3 = learning system (FSRS), Stage 4 = sign-in and sync, Stage 5 = security, privacy and launch. `PROMPT.md` §5–§6 and the Open notes use the new numbers; older records keep the old ones (D28 has the mapping).
- **Left for Stage 2:** item 15 (production) after the owner merges PR #2. Before merging, the owner checks that `build-and-test` is green on the last commit of PR #2 (this docs-only gate commit).

Stage 2 implementation and local review are complete on branch `stage2-languages` (Codex, `8eb24c0`).

| Step | Commit | Local `npm test` |
|---|---|---|
| 1. Module split | `3cc6808` | Data, 20 unit tests, build, 2 build checks, 36 browser tests (16.6 min). The only build warning was inherited. |
| 2. i18n core and parity normalisations | `7e81d50` | Data, 34 unit tests, build, 2 build checks, 36 browser tests (17.1 min). |
| 3. Localized app | `173a404` | Data, 34 unit tests, build, 2 build checks, 85 browser tests (25.1 min). The footer-only switch and the final scoped parity changes follow Notes 23–26. |
| 4. Overview pages and images | `a3eaa96` | Data, 34 unit tests, build, 4 build checks, 88 browser tests (22.4 min). |
| 5. Review screenshots and gate handoff | This commit | Data, 34 unit tests (11.41s), build (544ms), 4 build checks (1.26s), and 94 browser tests (35.3 min). `npm ci` passed immediately before the full run. |

- Steps 2–5 built without build warnings. Tests ran with one Chromium worker. All test browsers and servers closed. The local app bundle is 64,060 bytes before gzip. Full logs are in `playwright/.cache/stage2-step3/full.log`, `playwright/.cache/stage2-step4-full.log` and `playwright/.cache/stage2-step5-full.log`.
- The overview pages at `/`, `/ja/` and `/ko/` are generated from one HTML template and the locale directory. The local dev server and production build both passed route checks. The language links remain at the top of every overview. All 130 keys are checked against the approved catalog table, with no pending overview key exemption.
- `npm run shots:overview` passed 15 tests in 2.1 min. The 15 committed PNGs were inspected and are 1280×800, each at most 400 KB. Total 1,162,155 bytes. Individual sizes in bytes:

| Language | Cards | Rules | False friends | Reading | Glyphs |
|---|---:|---:|---:|---:|---:|
| en | 65090 | 71138 | 103599 | 83299 | 73678 |
| ja | 64847 | 68993 | 101090 | 84684 | 72710 |
| ko | 61002 | 65822 | 98145 | 78816 | 69242 |

- `npx playwright test tests/browser/i18n-shots.spec.js` passed 6 tests in 3.3 min. Reviewed all 42 PNGs, including all 28 en/ko views. The final suite generates them at `test-results/stage2-shots/` and attaches them in `playwright-report/index.html`. The final 42 PNGs match the inspected originals by SHA-256. The inspected originals are archived locally at `playwright/.cache/stage2-review/stage2-review-42.zip`. The Korean rule heading and active tabs remain legible with the existing font weights. No layout correction was needed in step 5.
- Open follow-up work: Note 25 tracks inherited mobile tab clipping after count changes. Note 27 records the inherited Japanese mute label wrap. The architect decisions and the active harness allowances remain below.

- **Owner's Stage 2 answers recorded** (Claude, 2026-11-26, branch `stage2-languages`). **Codex can start Stage 2.**
  - P8–P13: all (a), recorded as **D22–D27** (`docs/DECISIONS.md`).
  - Every ★ row of `docs/STAGE2_STRINGS.md` is decided. 10 keys (12 cells) changed from the draft, listed in its §5:
    - the app name is "Kanji Bridge" in en and ko;
    - ko 거짓 짝 (false friends);
    - en Glyphs / ko 글자형 (字体);
    - ko 힌트 표시 (`read.show_annotations`).
  - The other rows are approved for implementation. The owner reviews them on the en/ko review screenshots at the Stage 2 gate (`docs/STAGE2_SPEC.md` §11 item 14).
  - `docs/STAGE2_SPEC.md`: start condition marked as met; §7, §8.3 item 7(b), §8.4, §11 item 14 and §12 updated to match.
- **Stage 2 specification written** (Claude, 2026-11-26, branch `stage2-languages`):
  - `docs/STAGE2_SPEC.md` (the assignment for Codex);
  - `docs/STAGE2_STRINGS.md` (130 keys, ja/en/ko draft for the owner's review);
  - proposals **P8–P13** in `docs/DECISIONS.md` §B;
  - D21 records that the domain is not part of Stage 2.
- **Stage 1 gate: PASS. Stage 1 is complete** (Claude, 2026-11-26; details in `docs/GATES.md`).
  - **Item 13 (production):** PR #1 was merged as `fa4bc35`. On that commit, `build-and-test` and the "Cloudflare Pages" check run are both green (public GitHub API). Production deployment `https://745d72e9.kanjibridge-app.pages.dev`. `https://kanjibridge-app.pages.dev` serves `/` and `/app/` byte-identical to a local build of `fa4bc35`; `/app` → 308 `/app/`; `data.js` has the pinned hash; the four attribution files equal `public/app/`; no `{{`. In Chromium with the network on: 0 console errors and 0 page errors on `/` and in all five views.
- **Stage 1 gate 1B: items 11–12 PASS on the preview** (Claude, 2026-11-25, commit `b54d8f0`).
  - Preview: `https://stage1-foundation.kanjibridge-app.pages.dev` (deployment `https://6c84e7d7.kanjibridge-app.pages.dev`), built by Cloudflare from `b54d8f0`. Its `/` and `/app/` are byte-identical to a local build of the same commit. `/app` → 308 `/app/`. `data.js` has the pinned hash. The four attribution files are equal to `public/app/`. No `{{`.
  - Network on: 0 console errors and 0 page errors on `/` and in all five views. Only the preview origin and the two Google Fonts hosts were requested. With the same seeded `Math.random`, all five views are byte-identical PNGs to the published kanji-bridge app (`59156e1`). Screenshots: `<home>\kb-gate1b-shots` (not committed).
- **Stage 1 gate 1A: PASS** (attempt 2, commit `f58879b`). CI was green on `f58879b` and `a39dcfd` (owner's report) and on `b54d8f0` (read by Claude).
- **F1–F5 fixes** (Codex, 2026-11-25): tests, npm scripts and CI only. Codex's evidence was moved to `docs/HANDOFF_ARCHIVE.md` (from `f58879b`); the gate's own evidence is in `docs/GATES.md`.
- **Stage 1 implementation** (Codex, 2026-11-25): Vite builds the overview at `/` and the exact app-v2 UI at `/app/`. It includes the pinned data/baseline importer, the module split, the 115-key Japanese i18n layer, unit tests, the P1–P8 browser parity suite and a SHA-pinned GitHub Actions workflow. The optional `windows-latest` CI job was not added; this PC is the Windows check.
- **Original implementation verification (before gate 1A):** `npm run check:data` passed; `npm run test:unit` passed (7 files, 16 tests, 3.56 s in the final run); `npm run build` passed (17 modules, 129 ms); `npm run test:browser` passed (28 tests, 10.3 min, run serially with one worker); therefore `npm test` passed. Afterward, `npm run import:data` imported 17 files from `59156e119bb4ec1652ac573e9cf821c0d064e9dc` and produced no data diff. `npx playwright install chromium` installed Chromium 159.0.8154.6 (Playwright build v1255). All browsers and test servers were closed.
- **Pull request / CI:** the owner opened PR #1 (`stage1-foundation` → `main`). GitHub CLI is not logged in on this PC, so agents cannot open pull requests. The repository is public, so an agent **can** read the check results of a pushed commit without login: `https://api.github.com/repos/hanjejeme2023-oss/kanjibridge-app/commits/<sha>/check-runs` lists `build-and-test` and "Cloudflare Pages" (with the preview URLs). The run logs still need the owner.
- **Source:** kanji-bridge, final commit `59156e1` (`59156e119bb4ec1652ac573e9cf821c0d064e9dc`), at `../kanji-bridge`. It is a read-only reference: never modify it. The pinned `app/data.js` hash is SHA-256 `3eb99e245782a1aae7e76144bd656be9648c7b075441b70f2e1a6f7f0eb84af9`. Note: during Stage 0 (2026-11-24, about 22:00–22:16 local time) another session committed `16f68be` ("vi-edition") on top of `59156e1` in `../kanji-bridge` and was still writing untracked files there. The import reads git objects at the pinned commit, not the working tree or `HEAD`, so this does not affect Stage 1. Re-pinning to a later commit needs an owner decision.
- **This PC:** Node v24.19.0 and npm 11.17.0 are installed (checked 2026-11-24). Nothing needs installing before Stage 1. Chrome and Edge are installed. Git has `core.autocrlf=true`, so `.gitattributes` forces LF and keeps the imported files byte-exact.
- **Git:** identity `Hanje Unesaki <311183901+hanjejeme2023-oss@users.noreply.github.com>` (D9); check `git config user.email` before committing. `origin` = github.com/hanjejeme2023-oss/kanjibridge-app. `main` is protected by the ruleset `protect-main` (owner step B, recorded under "Owner answers"): changes reach `main` only through a pull request with a green `build-and-test`. Agents never commit to `main`.
- **Decisions:** D1–D53.
  - D49–D53 (2026-12-02): the answers to the gate questions GQ1–GQ4 (D49–D52) and the new rule for the note on the Cards completion screen (D53). D46–D48 (2026-12-02): the answers to QB1–QB3.
  - D33–D45 (2026-12-01): the owner's answers to the Stage 3 questions (D33–D43), the Stage 3 proposals P14–P19 (D44, with the Stage 4 amendment of Open note 32) and the ja 1280 nav fix (D45).
  - D28–D32 (2026-11-26 and 2026-11-30) were recorded at Stage 2 gate 2A attempt 2 / 2B: the stage order (D28), the footer-only language switch (D29), the inherited tab clipping fixed in Stage 3 (D30), the approved footer layout (D31) and the way of working (D32). D29 supersedes D27 item 3, part of D23 and `docs/STAGE2_SPEC.md` §5.1.
  - D14–D20 are the confirmed proposals P1–P7, recorded at gate 1A. D17 (was P4: 0 required approvals) is what the ruleset uses.
  - D21 (2026-11-26) takes the domain out of Stage 2.
  - D22–D27 (2026-11-26) are the confirmed Stage 2 proposals P8–P13. D26 supersedes D19 from Stage 2 on and partly D15. D24 refines D11.
  - No proposal is open (P14–P19 confirmed as D44 on 2026-12-01).

## Rules in force

- PROMPT §1 workflow: one agent at a time; every stage ends with a Claude gate (`docs/GATES.md`).
- Machine safety: never run a build and a headless browser at the same time; browser runs close what they start. `npm test` runs its steps in order, and Playwright uses `workers: 1`.
- PROMPT §3: no secrets anywhere (`docs/SECURITY.md`); least privilege; no visible change without a decision (D12).
- D32 (from now on): the owner decides every change the learner can see, and is asked first. Claude decides and records matters with no visible effect (such as test methods). From Stage 3: measure and run small trials before writing a specification; each Codex assignment states what Codex may decide (test matters with no visible effect, recorded) and where it stops and asks (look, app behaviour, wording, comparison exceptions, tolerance values, weakening a check); non-urgent questions are collected and asked at the end; every agent prompt names the working folder in its first line.
- Stage 2: the only visible changes allowed are the list in D27 (was P13; `docs/STAGE2_SPEC.md` §5.5). In Japanese, the app stays pixel-identical to app v2 apart from those items (the parity suite). A suspected app v2 bug is still kept and written under "Open notes".

## Open notes (for later stages)

From `docs/STAGE1_INVENTORY.md` §6. Each line names the stage it belongs to. Stage numbers follow D28 (owner, 2026-11-26; applied here on 2026-11-30): Stage 3 = learning system, Stage 4 = sign-in and sync, Stage 5 = security, privacy and launch. Quoted answers and the archive keep the old numbers.

1. Stage 4: map **every** localStorage key to a sync kind. The kinds in PROMPT §6 do not cover `kb_custom`, `kb_target`, `kb_auto` or `kb_ex_open`. `kb_rules` and `kb_ruletest` are two different things. `kb_glyph` is never read.
2. Stage 4: the values carry no per-item time, so the merge needs a local change record. `kb_newtoday` is rewritten on every load, and that must not count as a change.
3. Stage 4: the footer line and About's privacy sentence say that progress stays in this browser. The owner decides new wording for signed-in users.
4. Stage 5: the privacy policy and the CSP must cover Google Fonts and the browser's cloud speech voices. Self-hosting the same fonts is a candidate decision with no visible change.
5. Stage 5: the markup has `style="…"` attributes; the CSP `style-src` needs a decision.
6. Stage 2: translation notes in INVENTORY §6 item 6 (the Windows menu names in `speech.no_voice`, the sentence split around the About link, Japanese typography in separators). *(2026-11-26: applied in `docs/STAGE2_STRINGS.md` §1.3. Keep this note until the Stage 2 gate passes.)*
7. **(Done on 2026-12-02, G3-F1: a non-array `kb_custom` counts as absent.)** Stage 1 retained v2 bug: a non-array `kb_custom` value makes the pinned baseline throw at `rawCustom.filter`. P4 therefore omits a wrong-type value for that key after confirming the baseline error; all other storage keys are exercised with corrupt/wrong-type values.
8. Stage 1 test infrastructure: Windows Chromium produced repeatable Skia antialias rounding at rounded borders (19–34 pixels differing by one channel step) although DOM, CSS rules, computed styles, focus, scroll, storage and form state were equal. The parity helper saves baseline/new/diff attachments and permits only `<= 64` pixels with `maxDelta <= 1` on Windows. Linux CI still requires exact decoded-pixel equality.
9. **(Done on 2026-12-02, G3-F1; the owner asked that no stored value stops the start.)** Stage 1 retained v2 bugs (found at gate 1A, Claude): app v2 also throws when `kb_srs` is `null` ("Cannot convert undefined or null to object") or `kb_rules` is `null` ("Cannot read properties of null (reading 'k')"). The new app fails in the same way. For `kb_custom`, a string, number, object or `null` throws; invalid JSON text and arrays do not. Hardening storage parsing is a visible behaviour change, so it needs an owner decision. Natural place: Stage 4, when the sync engine reads and writes these keys anyway.
10. Stage 2 (architecture): `src/app/main.js` keeps all views, nav, the keyboard handler, About and reset in one `initApp()` closure. Before adding the run-time language switch, split the views into modules as in STAGE1_SPEC §3, so that a language change can re-render them. Keep the parity suite green while doing it. *(2026-11-26: specified as step 1 of `docs/STAGE2_SPEC.md` §3. Keep this note until the Stage 2 gate passes.)*
11. *(Done at gate 1B, 2026-11-25: the deployed pages are built from `dist` and contain no `{{`. Moved to the archive.)*
12. Test nit (gate 1A attempt 2, Claude; for the next Codex test change, no separate session): in `P1-reset-filled`, the 読解 step asserts that `#unknownreview` contains わからない. That is already true before the click, because the P3 seed marks a word in passage 1. The click does add a mark (probe: `kb_unknown` grows from 1 to 2 ids). A meaningful assertion would compare the `kb_unknown` length before and after, as the other three steps do. It does not block anything. *(2026-11-26: included in `docs/STAGE2_SPEC.md` §8.2.)*
13. Stage 4 (sync): the new setting `kb_lang` (`docs/STAGE2_SPEC.md` §4.3) is the local copy of `profiles.ui_lang`. It is stored only on an explicit choice, and reset does not clear it. The `ui_lang` check constraint (`in ('en','ja','ko')`, PROMPT §6) must accept every locale file, so that a future `vi.json` needs no schema change, or the constraint is extended by a migration in the same change.

14. **Stage 2 blocking question — intermediate key-use checks (Codex, 2026-11-26).** STAGE2_SPEC §2 places all locale files and the §8.1 unit tests in step 2, requires `npm test` to pass before step 3, and puts overview implementation in step 4. §4.1 removes `overview.open_app` and adds all 11 new `overview.*` keys in step 2; §8.1 item 7 requires every non-meta key to be used and every referenced key to exist. The current root `index.html` still references `overview.open_app`; most new overview keys have no use until step 4. **Question:** may step 2 update the placeholder link to `overview.start` and temporarily exempt the not-yet-implemented overview keys from the unused-key check (with the exemption removed in step 4), or should the spec prescribe another intermediate arrangement? No exemption or early overview implementation has been made.

   **Answered by Claude (architect), relayed by the owner, 2026-11-26:** In step 2, change the root placeholder link from `{{overview.open_app}}` to `{{overview.start}}`. Add the named constant `PENDING_OVERVIEW_KEYS` to the key-use unit test, listing exactly the overview keys not used yet; only those may be unused. All referenced keys must exist and every other non-meta key must be used. Step 4 deletes the constant and its use; the gate checks there is no exemption.

15. **Stage 2 blocking question — language-switch marker contract (Codex, 2026-11-26).** §4.4 says every marker key has its placeholder, and §4.4.1 requires a marker without its placeholder to fail the build. However, §5.1 prescribes `<select id="lang" data-i18n-attr="aria-label=header.lang_label"></select>` with no `aria-label="{{header.lang_label}}"` placeholder. **Question:** should the select include `aria-label="{{header.lang_label}}"`, preserving its specified position and whitespace, or is this marker an explicit exception to the strict build check? Neither choice has been implemented.


   **Answered by Claude (architect), relayed by the owner, 2026-11-26:** Add the placeholder: `<select id="lang" aria-label="{{header.lang_label}}" data-i18n-attr="aria-label=header.lang_label"></select>`. Keep it immediately after `#topstat`, on the same line without intervening whitespace. The strict build check has no exception. N3 removes the entire element for Japanese parity.

16. **Stage 2 blocking question — N5 computed-style tag scope (Codex, 2026-11-26).** STAGE2_SPEC §8.2 says normalisations apply to the new page only. N5 says: "For `.logo` and its descendants, record the tag as `DIV` and ignore `cursor` (inherited from the link)." The baseline logo is `<div class="logo"><span class="han">…</span> …</div>`: its root tag is DIV and its child's tag is SPAN. Recording both new tags as DIV while leaving the baseline unchanged creates a SPAN/DIV mismatch even when styling is identical. The committed step-2 helper currently records only the changed `a.logo` root as DIV, keeps the descendant SPAN tag, and ignores only `cursor` on the logo and its descendants; this was reported in the step-2 status but needs confirmation rather than an inferred exception. **Question for Claude:** confirm that N5's tag normalisation applies only to the changed `a.logo` root, while `cursor` is ignored throughout the logo subtree and all descendant tags remain compared unchanged, or prescribe a different exact comparison. No additional normalisation has been added.

   **Answered by Claude (architect), relayed by the owner, 2026-11-26:** The tag normalisation applies only to the changed logo root: on the new page, record `a.logo` as DIV. All descendant tags stay as they are and are compared unchanged (for example, `span.han` stays SPAN on both sides). Ignore `cursor` on the logo root and all descendants because it is inherited from the link. Nothing else changes. Any other property differing only because of the link's browser default must still be added by name, with a comment, and reported in HANDOFF as the spec requires.

17. **Stage 2 blocking question — N3 hover displacement (Codex, 2026-11-26).** STAGE2_SPEC §8.2 permits only the listed helper changes and applies normalisations only to the new page. N3 hides `#lang` for computed-style and screenshot capture and then restores it. With the switch visible, clicking Glyphs places each page's pointer at that button's different centre. Hiding the new switch expands its nav: the new pointer now hovers Reading, whereas the baseline still hovers Glyphs. The resulting 34 computed colour differences are the Reading button and its count inheriting the existing `nav button:hover` colour. These cannot be ignored under N5 (they are not logo properties and affect colour), and changing Japanese hover styling would violate D27. A temporary probe confirmed the exact transition and a full passing glyph checkpoint after moving both pointers to `(0, 0)`. **Question for Claude:** may the parity helper move both pages' pointers to the same neutral position `(0, 0)` before every checkpoint and any screenshot retry, without changing focus, scroll, DOM, storage, CSS, compared properties, pixel tolerance or checkpoints? Please confirm this test-input setup as an explicit addition to §8.2, or prescribe another exact way to equalise hover during N3. No such adjustment has been added to the production helper.

   **Answered by Claude (architect), relayed by the owner, 2026-11-27:** Before every checkpoint capture and screenshot retry, after N3 hides `#lang`, move both pages' mice to `(0, 0)`. Move only; do not click or change focus, scroll, DOM, storage, CSS, compared properties, pixel tolerance or checkpoints. Guard that `document.elementFromPoint(0, 0)` has the same element kind on both pages and is not a link, button or form control; stop and report if the guard fails. For the rest of Stage 2, identical test-input setup that changes no compared field may be added and documented under "Test-harness additions" for Claude's gate review. Other behaviour, string, normalisation, tolerance, removed/weakened assertion or specification changes still require clarification.

18. **Stage 2 blocking question — N3 mobile nav scroll (Codex, 2026-11-27).** At 390 px, the visible language switch narrows the new nav from 198 px to 99 px. Playwright's normal click scrolls the selected nav button into view, leaving different horizontal offsets. N3 restores equal nav widths by hiding the switch but does not restore equal offsets. After N3: Rules baseline/new `scrollLeft` = `21/113`; FF = `181/230`; Reading = `280/311`. The window stays at `[0,0]`, and every existing non-pixel snapshot field matches. Pixel differences are confined to the nav (`x=119..316`, `y=12..47`). The approved neutral-pointer setup and its guard pass. A temporary diagnostic copied the baseline nav offset to the new nav after hiding the switch: all three full checkpoints passed (3 tests, 39.7 s). **Question for Claude:** approve this explicit extension of N3, or prescribe another exact solution: before capture, save the new nav's original `scrollLeft`; hide `#lang`; set only the new nav's `scrollLeft` to the baseline nav's value; perform the approved pointer setup/guard and existing capture; finally restore the switch and then the saved new-nav offset. Apply the same sequence to screenshot retries. Leave baseline state, window scroll, focus, DOM, storage, CSS, compared properties, pixel tolerance and checkpoints unchanged. This changes horizontal scroll on one page, so it is not covered by the standing rule for identical input setup and has not been added to the production helper.

   **Answered by Claude (architect), relayed by the owner, 2026-11-27:** Before each capture and screenshot retry, save the new nav's `scrollLeft`, hide `#lang`, align only the new nav to the baseline nav's offset, perform Note 17's pointer setup and guard, then capture. Afterwards restore the switch and then the saved new-nav offset. Leave the baseline page, window scroll, focus, DOM, storage, CSS, compared properties, pixel tolerance and checkpoints unchanged. Log the original baseline/new offsets at every checkpoint where they differ. Added guard: before hiding the switch, assert that the selected nav button's bounding rectangle is fully inside the nav's visible client rectangle; a failure must fail the test. Close idle applications before the next full run; timeouts are not passes, and step 3 must pass full `npm test` with unchanged tests/timeouts before commit.

19. **Stage 2 blocking question — selected nav button cannot fit beside the mobile switch (Codex, 2026-11-27).** The new Note-18 guard fails on the initial Japanese Cards view at 390×844, before N3: the selected button is `104.625` px wide and the nav's visible box only `98.53125` px. It is clipped by `6.09375` px; moving the nav horizontally cannot make a wider button fit inside a narrower box. The approved switch uses §5.1's exact `font-size:13px`, `padding:4px 10px`, `flex:none` styling, and the original Japanese stylesheet is unchanged. §5.4 allows longer-text layout fixes under en/ko and says ja never changes. **Question for Claude:** which mobile layout adjustment is approved so that the Note-18 guard can remain strict? May the new `#lang` control's mobile padding/spacing be made more compact (with exact values chosen and verified against all five selected nav buttons), while leaving every original app style untouched, or should another layout be prescribed? This would change §5.1's prescribed spacing, so no such change has been made. Please retain the guard; the failure identifies actual clipping rather than a capture artefact.

   **Answered by Claude (architect) with the owner's decision, 2026-11-27:** The owner chose option C. D27 item 3 and STAGE2_SPEC §5.1 are amended: "The language switch is in the header on wide screens. On screens 760 px wide or less, it is in the footer instead." Keep `#lang` in its specified header position, hide it at max-width 760px, and add `#lang-footer` immediately after About with the existing footer-item separation. Both selects share options, the aria-label placeholder/marker and change handler, and always show the current language. Show the footer switch only at max-width 760px; style it like the header switch, sized to fit the footer line. New rules start with `#lang`; no original Japanese or other app rule changes. Keep Note 18's selected-nav visibility guard strict, and test all five views at 390px in ja/en/ko. Extend N3's clone removal and live capture hiding/restoration to `#lang-footer`. Test footer switching and both synchronized values. If the Japanese phone footer wraps or anything else moves beyond the footer switch itself, stop and report with screenshots.

20. **Stage 2 blocking question — Reset displacement from the prescribed footer insertion (Codex, 2026-11-28).** Option C places `#lang-footer` immediately after About, using the existing 16px flex separation, so Reset follows the new switch. At 390×844 in ja, the footer does not gain a line or height, and the header, main, storage note and About keep exactly their baseline rectangles. Reset moves horizontally by 99px (`x=147.640625` → `246.640625`), with unchanged y/width/height. Screenshots: `test-results/stage2-layout/ja-390-footer-v2.png` and `test-results/stage2-layout/ja-390-footer-new.png`; metrics: `test-results/stage2-layout/note19-metrics.json`. The owner instructed: "If the footer line wraps or anything else moves in ja on a phone beyond the footer switch itself, stop and report with screenshots." **Question:** confirm that the horizontal displacement of Reset caused by the required insertion is allowed, while retaining the no-extra-wrapping/no-other-movement condition; otherwise prescribe a placement that leaves Reset in its old position. No further layout change or weakened test has been made.


   **Answered by Claude (architect), relayed by the owner, 2026-11-28:** On phones (max-width 760px), Reset may move horizontally within the same footer line because `#lang-footer` is inserted between About and Reset. This is part of approved option C. At 390px in ja, en and ko, the footer must not gain a line or height; the header, main, storage note and About keep their positions; Reset keeps its y, width and height. There must be at least the existing 16px gap between `#lang-footer` and Reset. Add these checks to the i18n browser tests, run the full unchanged `npm test`, then commit/push step 3 and continue steps 4–5.

21. **Stage 2 blocking question — strict nav visibility also rejects app v2's fractional clipping (Codex, 2026-11-28).** The new i18n test visits Cards → Rules → FF → Reading → Glyphs at 390×844 using normal Playwright clicks. On **both** the unchanged baseline and the new Japanese page, the nav spans x=119.46875..317. Reading spans x=241.421875..317.1875 (`scrollLeft=219`), exceeding the right edge by **0.1875px**. Glyphs spans x=227.1875..317.8125 (`scrollLeft=311`), exceeding by **0.8125px**. The strict Note-18 guard / Note-19 all-five-views requirement rejects this inherited app-v2 behavior. Screenshots: `test-results/stage2-note21/ja-390-read-v2.png` and `ja-390-read-new.png`; all-view measurements in `metrics.json`. **Question:** prescribe the permitted handling of this inherited subpixel clipping while reconciling the strict visibility requirement with the rule to preserve app-v2 behavior. No rounding, tolerance, app behavior change, extra scroll setup or weakened assertion has been added. The original bug is retained pending that decision.

   **Answered by Claude (architect), relayed by the owner, 2026-11-30:** The nav-visibility guard of Notes 18–19 allows at most 1 CSS px overflow on each side, to distinguish inherited subpixel rounding from real clipping such as the 6.09px case. Express this as a named constant with a comment citing Note 21. No app behavior change or other tolerance is allowed.

22. **Stage 2 blocking question — Korean footer cannot retain its original single line with option C (Codex, 2026-11-28).** The new Note-20 checks compare each locale at 390px with its footer switch displayed versus hidden, restoring its inline style afterwards. In ko, without the switch the storage note and both links fit on **one row**: footer height 59.1875px, About x=230.234375/y=788.125, Reset x=307.671875/y=788.125. Inserting the required 83px switch plus the existing 16px gap moves the links to a second row: footer height **90.375px** (+31.1875px), About x=24/y=819.3125, Reset x=200.4375/y=819.3125. Header, main and storage note are unchanged; Reset width/height and the 16px switch-to-Reset gap are preserved. Japanese and English already have two rows and pass. The last Korean Reset originally ends at x=366 (the footer's right content edge), so inserting the control between the links cannot fit while preserving their required positions, sizes and gaps. Screenshots: `test-results/stage2-note21/ko-390-footer-without-switch.png` and `ko-390-footer-visible.png`; measurements in `metrics.json`. **Question:** specify the allowed Korean layout (for example, explicitly permit the two-row arrangement and its measured displacement), or prescribe another placement that satisfies Note 20. No exception to the no-new-row/no-height/no-About-or-Reset-y-movement condition has been assumed.

   **Answered by Claude (architect), relayed by the owner, 2026-11-30:** In en and ko, the footer may use two rows at phone widths because of `#lang-footer`: storage note first, then About/switch/Reset together. Require at most two rows, no horizontal overflow, unchanged header/main, 16px gaps, and unchanged Reset width/height. Japanese retains Note 20's stricter no-extra-row/no-extra-height rule. Check at 390px. Standing rule: en/ko layout differences caused only by the switch or text length are allowed within these bounds (no clipping beyond 1px, no horizontal overflow, at most two footer rows, unchanged header height); record them with screenshot paths under Test-harness additions or Open notes and continue. Changes to ja, behavior, strings, normalisations, parity tolerances, or other removed/weakened assertions still require clarification.

23. **Stage 2 blocking question — Japanese desktop selected nav clips after its count grows (Codex, 2026-11-30).** Notes 21–22's revised i18n checks pass, but `P1-48` fails the pre-N3 visibility guard at 1280×800. Reproduction without capture normalisation: select Glyphs, choose quiz, visit levels 1–7, return to All, then toggle list/quiz. Initial count 2,164: new nav x=291.46875..729.234375, selected right=729.8125, scrollLeft=71 (0.578125px rounding, allowed). At level 7, count 810: scrollLeft clamps to 64 and the selected button fits. After returning to 2,164, scrollLeft remains 64, selected right=736.8125, nav right=729.234375: **7.578125px clipping**, beyond the approved 1px. The v2 desktop nav is 509.34375px wide with scrollLeft=0 and no clipping; the new header switch narrows it to 437.765625px. This is a new Japanese layout effect, not the inherited subpixel case. Screenshots: `test-results/stage2-note23/ja-1280-glyph-v2.png` and `ja-1280-glyph-new.png`; metrics in the same directory. **Question:** may the app make a minimal nav-only scroll adjustment after count updates when the selected button extends beyond the approved 1px visibility limit, or should the architect prescribe another desktop switch layout? This changes scrolling behavior in Japanese, so it is outside Note 22's en/ko standing permission and has not been implemented. No guard relaxation, additional tolerance, checkpoint removal, app behavior or Japanese layout change has been made.

   **Answered by Claude (architect) with the owner's decision, 2026-11-30:** D27 item 3, STAGE2_SPEC §5.1 and Note 19 are amended: "The language switch is in the app footer at every screen width. There is no switch in the app header." The app-v2 header lacks space for an additional control. The browser-language default (D22), the footer switch and the overview's top language links (D24) provide access. Keep the original header markup and whitespace apart from the logo link and invisible localization markers. Keep the footer switch styling, marker, handler and 16px gaps at all widths. N3 applies only to the footer switch. Remove header-specific scroll alignment and pointer setup unless still needed. Check the 1px selected-nav guard at 390px and 1280px in all languages and views, including the P1-48 sequence. The Japanese header equals app v2 at both widths and the Japanese footer adds no row or height. Notes 22's en/ko footer conditions apply at all widths. If longer en/ko tab labels cause desktop nav overflow, report measured button widths and screenshots for the owner's wording decision.

24. **Stage 2 blocking question — inherited phone nav clipping after the Glyphs count grows (Codex, 2026-11-30).** Note 23 resolves the desktop failure. The focused 1280px tests passed for all five views and the complete filter/reopen sequence in ja, en and ko. The original desktop P1-41 through P1-48 parity test also passed. At 390px, the Note 23 sequence (Glyphs, quiz, levels 1–7, All, list/quiz) leaves the selected button clipped **8.8125 CSS px** on both app v2 and the footer-only Japanese app. Both navs span x=119.46875..317. At level 7 the count contracts from 2,164 to 810 and `scrollLeft` clamps from 311 to 303. Returning to All restores the original button width but keeps offset 303, leaving its right edge at x=325.8125. The matching overflows in en and ko are 8.1875px and 8.875px. All exceed the 1px visibility limit. See `test-results/stage2-note24/` for the four screenshots and per-level measurements. **Question:** should the mobile sequence exercise an explicit user nav scroll before the 1px guard, or should the app keep the selected tab visible when its count grows? The first option requires an approved input change to this sequence. The second changes existing Japanese app behavior. The natural sequence and strict guard are preserved pending the decision.

   **Answered by Claude (architect) with the owner's decision, 2026-11-30:** Stage 2 keeps app v2 behavior. Count changes do not re-scroll the nav. Check the 1px visibility limit immediately after nav clicks for all five views at 390px and 1280px in ja/en/ko. After count changes, Japanese parity stays the proof of equivalence and the en/ko mobile tests log the observed clipping. Preserve all other checks, including unscrolled and fully visible nav at 1280px. Track the inherited bug for the learning-system stage.

25. *(Stage 3: specified in `docs/STAGE3_SPEC.md` §11 and extended by D45 to first load, resize and header-width changes; keep this note until the Stage 3 gate.)* **App v2 bug (inherited):** on narrow screens, when a nav count changes (for example Glyphs filter → All), the selected tab is not scrolled back into view and can be clipped (8.8125 px at 390 px in ja). Fix in the learning-system stage (Stage 3, D30), where ja parity with app v2 is no longer required: after any count update, keep the selected tab fully visible in the nav. The same 390px sequence clips 8.1875px in en and 8.875px in ko. Screenshots and measurements: `playwright/.cache/stage2-note24/{ja-v2,ja-stage2,en,ko}-390-glyph.png` and the corresponding `*-390-metrics.json` files.

26. **Stage 2 blocking question — N3 and the focused Reset path (Codex, 2026-11-30).** In P1-58, the same learner action arms and focuses `button#reset` on both pages. The legacy focus snapshot uses a live DOM selector path with positional segments. App v2 records `body>footer:nth-child(3)>span.foot-links:nth-child(2)>button#reset:nth-child(2)`. In Stage 2 the footer select is inserted before Reset, so the live path ends in `button#reset:nth-child(3)`. N3 removes the select from the body clone and hides it in the live page. CSS hiding still leaves it in the positional child list. The snapshot diff contains only the child index. **Question:** should N3 omit `#lang-footer` when counting siblings for the new page's Reset focus path, preserving the focused node, ancestor path and all other positional checks? This needs explicit approval because §8.2 otherwise compares the focus snapshot as before. The focus test and app behavior are intact. Evidence: `playwright/.cache/stage2-step3/P1-58-trace.zip`.

   **Answered by Claude (architect), relayed by the owner, 2026-11-30:** Extend N3 to the new page's focus path by excluding `#lang-footer` only from the sibling count. Reset is then `:nth-child(2)` on both pages. Keep the focused element, tag, attributes and remaining path checks strict. Fail if the footer switch itself has focus.

27. **App v2 layout observation (inherited):** at 390px the Japanese mute label wraps onto two lines inside the unchanged header. The app-v2 example is `playwright/.cache/stage2-note24/ja-v2-390-glyph.png`. The Stage 2 screenshot is `test-results/stage2-shots/ja-390-glyph.png`. Keep the original Japanese layout in Stage 2.

   *(Gate 2A, Claude, 2026-11-30: Notes 25 and 27 confirmed as inherited. At 390×844 with the network on, app v2 and the Stage 2 Japanese app give identical numbers: `#mute` 47×49.6 px with line height 20.8 px (two lines); Glyphs → quiz → levels 1–7 → All → list → quiz leaves the selected tab clipped by 9.9375 px on both, `scrollLeft` 306.)*

28. **Later (fonts, with Open note 4): Korean serif fallback for some hanja (gate 2A observation, Claude, 2026-11-30).** The Korea column uses app v2's `.ko{font-family:"Noto Serif KR",serif}`. A hanja that Noto Serif KR lacks (seen: 爸 in the Glyphs list) falls back to the generic `serif`. Under `<html lang="ko">` that is the system's Korean serif, which is thinner than in ja and en. Seen in `public/overview/ko/glyph.png` and `test-results/stage2-shots/ko-390-glyph.png`. This is a side effect of the approved `<html lang>` change (D27), and the owner approved the preview look. Candidate fix when the fonts are self-hosted: a serif fallback that covers these characters.

29. **Test nits (gate 2A, Claude, 2026-11-30): DONE (Codex, 2026-11-30; evidence below).**
   - (a) `parity.js` screenshot retries re-shoot the new page through `rawSnapshot` (which first toggles `body` display and waits two frames) but the baseline with a plain `page.screenshot`. Equality is unchanged; the two pages should still be treated the same way.
   - (b) `shots:overview` does not wait for every transition to finish. `ja/read.png` and `ko/read.png` show a faint highlight left on the Cards tab, and a re-run changed 4 of the 15 committed images (`en/read`, `ja/ff`, `ja/read`, `ko/read`). Wait for the nav buttons' transitions to end before each capture, then regenerate the images in the same commit.

   **Answered by Claude (architect), relayed by the owner, 2026-11-30:** Extend the investigation to make the overview shots deterministic, with about a 30-minute time box. Capture setup only, applied the same way to every shot: wait for `document.fonts.ready`; wait until chunked rendering has finished (for example, stable page height and rendered-row count for several frames); emulate `prefers-reduced-motion: reduce` and wait for running animations and transitions to end; scroll to the same position before capture. No app code, CSS or string changes, pixel tolerance or skipped Glyphs image. If `ja/glyph.png` still differs after these steps, stop and report the cause found and the diff image path. If reproducible, regenerate all 15 images, confirm a second byte-identical run, run the full `npm test`, then commit and push as instructed.

   **Codex investigation result (2026-11-30): STOPPED; 29(b) remains open.** The approved setup is applied uniformly in `scripts/shots/overview.spec.js`: reduced motion; font readiness checked after chunked rendering; page height, rendered-row/element counts and scroll position stable for ten frames; wait for all running animations/transitions; the existing scene-specific scroll target; final settling after moving the pointer. No app/CSS/string changes or pixel tolerance. Two full `npm run shots:overview` runs each passed **15/15**, in **143.94 s** and **121.36 s** wall time (Playwright **2.4 min** and **2.0 min**). Both ran on mains with **2.07 GB** and **2.26 GB** free RAM at preflight.

   Exact buffer comparison: **14/15 PNGs match byte for byte**; only `ja/glyph.png` differs (**72,710 vs 72,835 bytes; 706 pixels; maximum channel delta 64**). Both captures report height **389,271 px**, **2,164 rows**, **48,180 elements**, and scroll **(0, 0)**. The visual diff is concentrated on text/glyph edges, including the logo and Japanese Glyphs column, rather than a lingering nav highlight. This shows that the approved font/animation/chunk/scroll waits did not eliminate the variance; the precise browser/font-rendering cause is **not established**. Do not claim a font-loading or rasterization root cause without further evidence. Stopped after the authorized steps, within the approximately 30-minute investigation budget.

   Evidence: `playwright/.cache/stage2-gate-fix/overview-stable{1,2}.log`; complete PNG sets under `overview-stable1/` and `overview-stable2/`; SHA-256 manifests `overview-stable{1,2}-hashes.json`; exact-byte report `overview-stable-comparison.json`; diff `playwright/.cache/stage2-gate-fix/ja-glyph-stable-diff.png`. The earlier nav-only attempt also passed 15/15 twice (129.43 s and 135.96 s) but differed on the same Japanese Glyphs image. G2-F1 and Note 29(a) are implemented locally but **not yet full-suite verified**. Full `npm test` was not run, and nothing was committed or pushed because the reproducibility condition was not met. Test servers are closed; changes and evidence remain local for review.

   **Answered by Claude (architect), relayed by the owner, 2026-11-30:** Accept the result. Note 29(b)'s goal is to remove the stale nav highlight; inspect all 15 regenerated images and stop if it remains. Require byte-for-byte reproducibility for the 14 images that achieved it. Exempt only `ja/glyph.png`: its run-to-run difference is limited to text-edge antialiasing on Windows Chromium, the same kind as Open note 8, with identical row counts, page height and scroll position. Record the diff path, add no test tolerance, and commit all 15 images from one run. Run the full `npm test` on mains power after closing idle applications; a timeout is not a pass. Test-only timing, waits, retries, logging and symmetric setup may be decided by Codex and listed under Test-harness additions. On a timeout, close what can be closed and rerun once; if repeated, record the test and duration and continue the remaining checks. Ask only for app/CSS/string/visible changes, new normalisation/tolerance, weakened assertions or a spec conflict.

   **Image review (Codex, 2026-11-30):** Opened every PNG in `overview-stable2/{en,ja,ko}/{cards,rules,ff,read,glyph}.png`; no stale highlight on any inactive nav tab. Rechecked exact buffer equality for the required 14 images against `overview-stable1`; all match. Copied all 15 images from the single `overview-stable2` run into `public/overview`. Japanese Glyphs' accepted Windows Chromium text-edge antialiasing difference is 706 pixels (max channel delta 64); both captures have 2,164 rows, height 389,271 px, 48,180 elements and scroll (0,0). Diff: `playwright/.cache/stage2-gate-fix/ja-glyph-stable-diff.png`. No tolerance added to any test. This architect decision supersedes the preceding stop; verification continues.

   **Answered by Claude (architect), relayed by the owner, 2026-11-30:** Accept the result. The goal of 29(b) is removing the stale nav highlight; open all 15 regenerated images and stop if any retains it. Byte-for-byte reproducibility remains required for the 14 matching images. Exempt only ja/glyph.png: its run-to-run difference is Windows Chromium text-edge antialiasing (the same kind as Open note 8), with identical row counts, page height and scroll. Record the diff path; add no test tolerance. Select all 15 images from one run, run the full npm test on mains, then commit and push if it passes. Test-only timing/waits/retries/logging/symmetric setup may be decided by Codex and listed under Test-harness additions. On timeout close idle applications and retry once, recording any repeated timeout. Stop for app/CSS/string changes, new normalisation/tolerance, removed/weakened assertion, learner-visible change or spec conflict.

   **Completion evidence:** All 15 images in overview-stable2 were opened; no inactive tab retains the stale highlight. The selected public PNGs match that complete run exactly. Fourteen are byte-identical to overview-stable1; only ja/glyph is exempt as decided above. Both overview runs passed 15/15 in 143.94 s and 121.36 s. Individual sizes (cards / rules / ff / read / glyph, bytes): en 65090 / 71138 / 103599 / 83408 / 73678; ja 64847 / 68993 / 101123 / 84671 / 72835; ko 61002 / 65822 / 98145 / 78817 / 69242. All are 1280×800 and below 400 KB. Full suite passed as recorded in Current status; no timeouts. Raw log: playwright/.cache/stage2-gate-fix/full.log. Local G2-F1 logs include ja cards/rules/ff/read/glyph/cards-back: scrollWidth=509, clientWidth=509, scrollLeft=0; Glyphs levels 1–7: 501/501/0. Strict en/ko desktop layout tests passed. Japanese parity remained equal to app v2. CI evidence follows after push.

   *(Gate 2A attempt 2, Claude, 2026-11-30: verified; see `docs/GATES.md`. Note 29 is done.)*

30. **Known data problem (vi-prep D0, recorded 2026-11-30; owner decision pending).** In the pinned `data.js`, some words carry the meaning of a different word (example: 公正 công chính has the meaning 「公共事業」). How many is not known yet. Whether to import the data fixed in vi-prep is the owner's decision, because it changes the pinned `data.js` commit (PROMPT §2; Stage 1 pin `59156e1`). It is decided together with the data format, when vi-prep and the data shape are settled (around 2026-12-21). No app or data change until then.

31. **Build quirk (Claude, 2026-12-01; no effect on users or CI).** `vite/i18n-html.js` treats any HTML file whose path ends in `/app/index.html` as the app page. In a clone whose own folder is named `app`, the overview `…/app/index.html` matches too, and `npm run build` fails with "i18n text marker/placeholder mismatch: header.logo_text". Workaround: do not name the clone folder `app`. A fix (compare the path relative to the Vite root) is a build-only change with no visible effect; Codex may make it in Stage 3 and record it.

32. **Stage 4 requirement: the storage guard and sync (D44, owner, 2026-12-01).** The Stage 3 storage guard (`docs/STAGE3_SPEC.md` §3.7) deletes the oldest review-log months when the `kb_` keys exceed 4.0 M characters. From Stage 4 on, once the log is synced, the guard may delete **only log months that the server has confirmed as uploaded**. A month not yet confirmed is never deleted; if space runs out, the log write is dropped and counted in `kb_srs_ui.logDropped`, and the card state is still written. The Stage 4 specification must include this and a test for it.

33. **Stage 4 requirement: undo and log sync (D55, Claude, 2026-12-16).** Undo removes a review-log entry (`docs/STAGE3_1_SPEC.md` §4.4). Sync merges logs by adding entries (SRS-11), so an uploaded and then undone entry would come back. Proposal: upload log entries only for finished study days. The Stage 4 specification must decide this and test it.

34. **Cards: the typed-answer difference and 11 pinyin words (Claude, 2026-12-16; inherited from Stage 3).** `syllables()` in `src/app/lib/diff.js` reads two syllables as one where the data has no apostrophe (11 deck words with both readings, for example `běiōu`, `tíàn`, `yīshíèrniǎo`; words with no Vietnamese reading were not counted). The rule "a second tone mark starts a new syllable" fixes all 11. Stage 3.1 uses it only in Sound pairs; changing the Cards view is a visible change and needs the owner's yes.

35. **Later, after Sound pairs has been used (D58).** A separate "pair" card type with its own FSRS record (like listening cards). Not decided.

36. **DONE (D69, owner 2026-12-18): when the whole typed answer is judged Correct, every typed syllable is shown in the correct style; `diffHtml` in `cards.js`; tests in `pairs.spec.js` (`beiou`, `pingan`, `keai`; Sound pairs).** Original note: **Cards and Sound pairs: typed without spaces and without tone marks (Claude Code builder, 2026-12-18).** After D67 (done), `běiōu` typed as `bei ou` or `běi ōu` is right syllable by syllable. Typed as one word without spaces or tone marks (`beiou`, `xian` for `xī'ān`), the verdict says Correct (the judge compares whole strings) but the "You: …" line marks the word as different, because one typed chunk is compared with two answer syllables. It was already so for words with an apostrophe before D67. Recommendation: when the whole typed string equals the answer (judge = Correct), mark every syllable as right. It is a visible change in Cards, so it needs the owner's yes; nothing was changed.
37. **DONE (D68, approved by the architect 2026-12-18).** **Parity N13 as built (Claude Code builder, 2026-12-18).** See "Step 6" of the build log: the Rules | Sound pairs switch is `display:none` on the new page from the moment it exists; it and the Sound pairs box are left out of the cloned markup, the computed-style list, the input list and the `nth-child` focus path. Spec §10 only says "display:none before measuring"; the extra parts were needed to make that work and touch only the two new elements.

## Stage 3 progress

- **2026-12-01, Claude:** Part A (Stage 2 item 15) done: PASS. Branch `stage3-learning` created from `origin/main` (`5cb96b9`).
- **2026-12-01, Claude:** `docs/STAGE3_DESIGN_NOTES.md` added (SRS-1 … SRS-23, English).
- **2026-12-01, Claude:** measurements and trials done (D32 (3)), in a throwaway clone outside the repo (`<home>\kb-stage3-scratch\kbapp`, scripts in `s3/`). 102 mock screenshots and a legend (`README.txt`) are in `<home>\kb-stage3-shots\`. Results feed `docs/STAGE3_SPEC.md` §2 ("Measured facts"). Headlines: ts-fsrs **5.4.2** (MIT, no dependencies, FSRS-6, 21 parameters, +6.4 kB gzip); ts-fsrs 6.x defaults to FSRS-7 and depends on a BSD-3-Clause package. One heavy year (10 new/day in both languages, with listening cards) needs about 3.6 M characters of localStorage in the proposed compact format (spec §3.3–§3.4), against about 5.2 M available; one language with reading cards only, about 0.9 M. The header count is hidden at ≤760 px since app v2. `freq_vi` alone gives a poor order (obscure words first). The Note 25 fix prototype leaves ≤0.94 px.
- **2026-12-01, Claude:** `docs/STAGE3_SPEC.md` and `docs/STAGE3_STRINGS.md` written (drafts). Self-check passed: every decision SRS-1 … SRS-23 appears in the traceability table (spec §17) and none is contradicted (two measured issues are asked, not changed: Q8 on the `freq_vi` order and the answer-side readings in Q4); no personal content in the diff or commit messages; the diff touches only `docs/`.
- **2026-12-01, Claude:** the owner's answers recorded as D33–D45; `docs/STAGE3_SPEC.md` finalised (all of "written for the recommendation" replaced; D37 and D43 specified in §3.2, §4.2, §5.5, §5.6, §6.2, §6.6, §6.8, §9, §10, §13, §14, §15; §18 accepted; §19 answered; §17 traces D33–D45) and `docs/STAGE3_STRINGS.md` approved except the new ★ rows (48 new keys, 175 in total). New mock screenshots (scratch clone, not in the repo): `skipped-list-*` and `listening-toggle-*`, en/ja/ko at 390 and 1280. The listening setting does **not** fit on the "New a day" row at 390 in en and ja; it wraps to a second row of the same settings line (ko: one row; Together: at most 3 rows in en; 1280: one row; never horizontal overflow); this wrapping is the specified placement (§2.3, §6.2). D45 re-measured (§2.7): ja 1280 nav overflow 6 px with app v2's text, 0 with the H2 text and typical numbers, 25 px with the worst-case H2 text (Together, 5-digit totals); en/ko 1280 never overflow; with the prototype fix every selected tab is within 0.94 px at 390 and 1280 in ja/en/ko (Glyphs at ja 1280: 6.2 → 0.2 and 25.33 → 0.33 px; resize 1280 → 390: 315.94 / 395.92 / 289.75 → 0.94 / 0 / 0 px).

## Step 3 implementation evidence

- The sole native language select is in the footer at every width. It uses the approved label marker and placeholder, preserves focus and scroll during switching, and writes the current locale only for an explicit choice. Hidden cached labels are refreshed without starting rounds or writing progress.

- N5 ignores **only `cursor`**, on the logo root and descendants. Only the root tag is normalised to DIV; descendant tags are unchanged. `a.logo{unicode-bidi:isolate}` explicitly preserves the old DIV's browser default, so this property remains compared rather than ignored.
- Every additional app CSS rule is in `src/app/i18n.css`; `src/app/styles.css` remains byte-identical:
  - `a.logo`: inherited colour, no underline, and the original DIV's bidi isolation preserve its appearance.
  - `#lang-footer`: the original quiet select style with `font-size:12px;height:1.6em;padding:0 10px;align-self:center`. It fits the footer line at both tested widths. The existing gap is 16px.
  - `.content-note`: prescribed `margin:-20px 0 24px;font-size:12px;color:var(--sub)`; no spacing adjustment.
  - `html:lang(ko)`: prescribed Korean sans fallback; the font URL and weights remain unchanged.
  - `html:lang(en) .bar,html:lang(ko) .bar`: `max-width:1280px` fixes the English desktop nav overflow measured by the 1280px layout test (583px of content in 442px available); Japanese is unaffected. The failed test trace supplied the diagnostic screenshot; final review images will provide the retained evidence.
- N6 still requires every original rule in original order, with only allowed additional selectors. Its rule classifier recognizes Chromium's empty `cssRules` on ordinary style rules; only media groups and non-nested allowed style rules pass.

- `html:lang(en) #mute,html:lang(ko) #mute{flex:none;white-space:nowrap}` prevents the translated mute label stacking vertically (observed in `test-results/stage2-note21/ko-390-footer-visible.png`). It keeps the control inside the unchanged 60px header; Japanese rules remain untouched. Final review screenshots will verify the fix.

## Test-harness additions

- **G2-F1 (2026-11-30):** Keep Japanese header geometry/nav offset equality with app v2 unchanged. At 1280 px enforce zero offset and no overflow only when the baseline meets both at that checkpoint; otherwise log both pages' widths/offsets and rely on equality. i18n layout tests log ja measurements and retain the unchanged absolute en/ko assertion. Comments cite G2-F1. No checkpoint, timeout, visibility guard, normalisation or pixel tolerance changed.
- **Open note 29(a):** Both screenshot retries use rawSnapshot, so both pages receive the same repaint, two-frame wait and capture procedure. Baseline normalisation remains disabled.
- **Open note 29(b):** Every overview capture uses reduced motion, repeated font readiness, ten stable frames of page height/rendered counts/scroll position, completed running animations/transitions and the existing scene-specific scroll position. Final settling follows moving the pointer away from nav. This is capture setup only. Opened all 15 images of overview-stable2: no stale inactive-tab highlight. All selected public PNGs come from that one run; unchanged PNGs naturally produce no Git diff. Fourteen images are byte-identical across overview-stable1 and overview-stable2. Japanese Glyphs alone has Claude's explicit Windows text-edge antialiasing exemption recorded in Note 29; no test tolerance was added.

- **Review browser lifecycle:** the step-5 live-font review tests use an isolated worker-scoped browser and close it in teardown. This separates the review font cache and renderer lifecycle from offline language and parity tests. Playwright still runs one worker at a time. The original step-5 run reached 48 browser passes before a 180-second desktop-layout timeout and was interrupted for a clean retry. The retry passed all 94 tests with the same timeouts. Its early cases ran on battery, followed by AC power. Evidence: `playwright/.cache/stage2-step5-attempt1.log`.

- **Note 26 (approved 2026-11-30):** In the new page's focus path, omit only `#lang-footer` from each positional sibling count. Check for focus on the switch before N3 hides it, since hiding it could move focus. The live DOM and the baseline path stay intact.

- **Note 17 retained for P1-56 only.** At 1280px the footer switch shifts the About click horizontally. Closing About leaves the two mouse pointers over different False friends tiles after N3 hides the switch. The comparison differed in 1,956 border pixels and all non-pixel fields matched. The identical move to `(0, 0)` and non-interactive target guard run after N3 and before the P1-56 capture and retries. The original diff is saved at `playwright/.cache/stage2-step3/P1-56-diff.png`. The checkpoint and screenshot comparison rules are intact.

- **Note 24 (owner/architect, 2026-11-30):** The Note 21 visibility guard runs immediately after nav clicks. Count-change captures compare Japanese geometry, nav offset and the existing snapshots directly against app v2. The en/ko mobile Glyphs sequence logs clipping after returning to All. Desktop nav overflow and nonzero offsets still fail.

- **Note 23 (owner/architect, 2026-11-30):** N3 hides and removes only the footer switch. The header-specific offset alignment and pointer setup of Notes 17–19 are superseded. Compare the Japanese header's geometry and nav offset directly against app v2.

- **2026-11-30 translated-layout evidence:** `test-results/stage2-note23/en-390-cards.png` and `ko-390-cards.png` show the approved two-row footers and the en/ko-only non-wrapping mute-label rule. The 390px layout tests pass in both languages with unchanged header height and no horizontal page overflow. Unselected nav items retain the original horizontal-scroll behavior.

- **Notes 21–22 (approved 2026-11-30):** `NAV_VISIBILITY_OVERFLOW_PX = 1` is used for the nav-click guard in parity and i18n tests; this changes only the visibility guard, not screenshot or snapshot equality. Footer checks retain the stricter Japanese rectangle comparisons; en/ko permit at most two rows, require header/main stability, no horizontal overflow, both 16px gaps and unchanged Reset dimensions. The Korean two-row case is approved: `test-results/stage2-note21/ko-390-footer-visible.png` (baseline without switch: `ko-390-footer-without-switch.png`).

- **Note 20 (approved 2026-11-28):** at 390px, compare each locale’s footer geometry with the footer switch displayed and hidden, restoring its original inline style afterwards. Require equal footer height and line positions, equal header/main/storage/About rectangles, equal Reset y/width/height, and a gap of at least 16px between the displayed switch and Reset. Only Reset’s horizontal displacement is allowed. This independent i18n assertion does not alter parity captures or tolerances.

## Owner steps (Stage 1): done

Steps A0, A (Cloudflare Pages) and B (`protect-main`) are done. The results are under "Owner answers", and the full step text is in `docs/HANDOFF_ARCHIVE.md` (2026-11-26, from `a696df0`). Two optional checks from step A were never reported. They block nothing:

- Step A11: Open the project → **Settings → Builds** (older label: Builds & deployments) → **Branch control**. Check that the production branch is `main` and that **Preview branches = All non-production branches**. Also check that **Build comments** on pull requests are on (they are by default).
- Step A13: Optional: in the project → **Settings → General**, check that **Access policy** for previews is off. The repository is public, so public previews reveal nothing new.

## Owner answers

Owner answers (2026-11-24): proposals P1–P7 in docs/DECISIONS.md §B are confirmed as written.

Owner answers (2026-11-25, relayed to Claude at gate 1A): pull request #1 (`stage1-foundation` → `main`) is open. GitHub Actions CI on it passed (1/1 checks OK).

Owner answers (2026-11-25, relayed to Claude through the claude.ai chat at gate 1B):

- **CI:** `build-and-test` on PR #1 passed on both `f58879b` and `a39dcfd`. Gate 1A is therefore **PASS** (`docs/GATES.md`).
- **Step A (Cloudflare Pages):**
  - The GitHub app "Cloudflare Workers and Pages" is installed on **kanjibridge-app only**.
  - Project name `kanjibridge-app`. Production branch `main`. Framework preset None. Build command `npm run build`. Build output directory `dist`. Root directory empty. Environment variables: only `NODE_VERSION=24.19.0`.
  - Branch control: production branch `main`; Preview branches = All non-production branches.
  - The first production build (`main`, `94a4480`) **failed**, because `main` has no `package.json` yet (the app is still in PR #1). Node 24.19.0 was installed. This was expected; the build should pass after the merge.
  - No `stage1-foundation` preview existed yet, because nothing was pushed after the connection.
  - Not checked yet: Build comments (step A11) and Access policy (step A13).
- **Step B (GitHub):**
  - Ruleset `protect-main`: Active; Bypass list empty; target = default branch. Rules: Restrict deletions; Block force pushes; Require a pull request before merging (approvals 0, conversation resolution on); Require status checks to pass (`build-and-test`, "up to date" on).
  - "Require an additional approval for unattributed Copilot pull requests" was on by default and was left on. No effect: Copilot is not used.
  - Actions: Fork pull request workflows = Require approval for all external contributors (changed). Workflow permissions were already read-only. "Allow GitHub Actions to create and approve pull requests" was already off.
  - Collaborators: 0.

Owner answers (2026-11-25 21:19, relayed to Claude through the claude.ai chat): PR #1 was merged at about 21:00 (merge commit `fa4bc35`). `https://kanjibridge-app.pages.dev/app/` opens and shows the app.

Owner answers (2026-11-26 10:31, relayed to Claude through the claude.ai chat):

- **Proposals P8–P13: all (a).** Recorded as D22–D27 (P8 → D22 … P13 → D27).
- **Content** (meanings and example sentences) stays Japanese, as D1 says. The owner confirmed that it does not need translating now.
- **★ rows in `docs/STAGE2_STRINGS.md`:**
  - App name: ja stays 漢字ブリッジ. **en and ko: "Kanji Bridge"** (not written in Hangul in ko). Every ko key that names the app uses it (title, header, About, overview).
  - Sound rules: en "Sound rules", ko "발음 규칙" (as drafted).
  - False friends: en "False friends", **ko "거짓 짝"**. Every ko key that used 가짜 친구 follows.
  - 字体: **en "Glyphs", ko "글자형"**. Every en key that used "Characters" as this view's name, and every ko key that used 자형, follows.
  - All other ★ rows are **approved as drafted**: the short labels JP/KR/CN/VN and 일/한/중/베; the rating buttons Again/Hard/Good/Easy and 다시/어려움/좋음/쉬움; the Windows menu names; the overview privacy sentence (it may be published). The Korean Windows menu names stay as drafted, because the owner cannot check them on a Korean Windows.
  - The glossary (§1.1) uses the same words. The changed keys are listed in `docs/STAGE2_STRINGS.md` §5.
- **`read.show_annotations` (★, not in the list above):** Claude asked in this session. The owner answered **ko "힌트 표시"** (the draft was 주석 표시).
- **The other (non-★) rows:** the owner checks them at the Stage 2 gate on the en and ko review screenshots (`docs/STAGE2_SPEC.md` §8.4). That is how §11 item 14 ("the owner has approved the wording") is met.

Owner answers (2026-11-30 15:33, relayed to Claude through the claude.ai chat; recorded at Stage 2 gate 2B):

- The owner opened the preview on a computer and on an iPhone and looked at it. "Very good." The owner **approves the wording and the look**, and wants nothing changed. This **includes** Note 20 (Reset moves sideways in the footer) and Note 22 (in en and ko on phones the footer uses two rows); recorded as D31. This meets `docs/STAGE2_SPEC.md` §11 item 14. No wording change, so items 3–4 need no re-check.
- With the same prompt the owner gave decisions D28–D32 (`docs/DECISIONS.md`) and the data note recorded as Open note 30.

## Stage 2 §11 checklist

| Item | Local evidence and gate status |
|---|---|
| 1. Commit order and protected paths | **Local pass.** `3cc6808` precedes i18n and changes none of the protected paths. Step 1 passed full parity before step 2. Claude's replay is pending. |
| 2. Fresh install, test and CI | **PASS (gate 2A attempt 2).** Claude's `npm ci && npm test` on `e896550` passed; CI green on `991f77c` and `e896550`. |
| 3. Locale completeness | **Local pass.** All three catalogs have exactly 130 identical keys. The incomplete-key scratch probe is pending Claude. |
| 4. Approved strings | **Local pass.** Unit tests compare all entries with the approved table and all 114 carried-over Japanese entries with the Stage 1 fixture. Claude's independent comparison is pending. |
| 5. UI string coverage | **Local pass.** Unit key-use and hard-coded-text checks and browser leftover-language checks passed. Claude's independent search is pending. |
| 6. Japanese parity | **Local pass.** P1–P8 passed with N1–N7 and the approved changes recorded in Notes 16, 17 and 23–26. N5 ignores only cursor on the logo subtree. Claude's helper review is pending. |
| 7. Language choice and state | **Local pass.** All 49 i18n cases passed, including explicit choices, reload, unavailable storage and the state/scroll checks at both widths. Claude's manual probes are pending. |
| 8. Overview and assets | **Local pass.** Sections 8.5 and 8.6 passed. Reviewed 15 committed PNGs, all within size limits. Claude's page review is pending. |
| 9. Additional locale file | **PASS (gate 2A attempt 2).** The two layout tests that timed out at attempt 1 passed with a temporary `vi.json` on AC power. |
| 10. Errors and requests | **Local pass.** Browser checks passed. The app uses its origin and the two specified font hosts. The overview uses only its origin. |
| 11. Screenshot review | **Local pass.** Reviewed all 42 app captures and 15 overview PNGs. See the screenshot archive, layout rules and notes above. Claude's and the owner's reviews are pending. |
| 12. Security scope | **Local pass.** Pinned assets and the dist scan passed. Dependencies and the lockfile are unchanged. URL language input is looked up as a locale code. No new host, cookie or analytics. |
| 13. Preview | **PASS (gate 2B, Claude).** The preview serves a byte-identical build of `e896550`; 0 console and page errors; the switch works and is remembered. |
| 14. Wording approval | **PASS.** The owner approved the wording and the look on 2026-11-30 ("Owner answers"). |
| 15. Production | **PASS (Claude, 2026-12-01).** Production serves a byte-identical build of the merge commit `5cb96b9`; CI green; 0 console errors; footer switch and `kb_lang` checked at 390/768/1280 (`docs/GATES.md`). |

**Gate status (Claude, 2026-11-30, 2A attempt 1 on `8eb24c0`):** items 1, 3–8 and 10–12 **PASS**; item 9 **PASS** except two layout tests that timed out on battery power (repeat at attempt 2); item 2 **FAIL** (CI red, G2-F1); items 13–15 not started. Evidence: `docs/GATES.md`.

**Gate status (Claude, 2026-11-30, 2A attempt 2 and 2B on `e896550`):** items 1–14 **PASS**. Item 15 follows the owner's merge of PR #2. Evidence: `docs/GATES.md`.

## Stage 2 gate 2A fix list (for Codex)

Fix **only** this item. Commit with the prefix `[Codex] Stage 2 gate fix:` and push `stage2-languages`.

**G2-F1 — DONE (`991f77c`), local full suite and CI green. Verified by Claude at gate 2A attempt 2 (2026-11-30).** The Japanese desktop nav assertion depended on this PC's fonts (attempt 1 CI red).
- **What fails:** in CI (run `46506773676` on `8eb24c0`), 21 tests fail on the 1280 px checks "`scrollLeft` is 0" and "`scrollWidth <= clientWidth`" for **Japanese**. The places are `tests/browser/lib/parity.js` `withCaptureSetup` (lines 124–127; 19 parity tests) and `tests/browser/i18n.spec.js` `assertNavLayout` (lines 81–84; ja in "translated initial views and card back layout at 1280" and "Glyphs filter and reopen nav layout in ja at 1280"). CI blocks the font hosts, and Linux's fallback fonts make the Japanese nav content 532 px in a 525 px box (`scrollLeft` 7 after a Glyphs click). The strict equality with app v2 at `parity.js:123` passed in every case, so **app v2 overflows the same way**. This is inherited behaviour, not an app defect.
- **Change (tests only; no app, CSS, string, tolerance or CI change):**
  1. `parity.js`: keep line 123 (the Japanese header geometry and nav offset equal app v2) exactly as it is. Apply the two absolute 1280 px checks to the new page only when the **baseline page** meets them at the same checkpoint. When the baseline does not, log one line with the checkpoint name and both pages' `scrollWidth`, `clientWidth` and `scrollLeft`, and rely on the equality. Add a comment that cites G2-F1.
  2. `i18n.spec.js`: keep the absolute 1280 px checks for **en and ko** unchanged. For **ja**, do not assert them (the parity suite compares the Japanese header with app v2); log the measured values instead, with a comment that cites G2-F1.
  3. Change nothing else. The nav-click visibility guard (`NAV_VISIBILITY_OVERFLOW_PX`), the header equality, the en/ko checks, the pixel rules, checkpoints and timeouts stay as they are. This amends Note 24's "unscrolled and fully visible nav at 1280px" for Japanese only: Japanese must equal app v2, and en/ko must fit absolutely.
- **Proof:**
  - the full local `npm test` passes with unchanged timeouts;
  - after the push, CI `build-and-test` is green on the fix commit. Read it from the public API (`/commits/<sha>/check-runs`) and record it in this file;
  - the en and ko parts of "translated initial views and card back layout at 1280" did not run in CI before. If one of them now fails in CI, do not loosen it: stop and write the measurements here.
- Add a Test-harness additions entry for G2-F1, a CHANGELOG entry, and follow the archive rule.

### G2-F1 CI completion evidence (Codex, 2026-11-30)

- Fix commit: `991f77c374a875bb083cb6d87a1d567d467063c3`, pushed only with `git push origin stage2-languages`. Public API `/commits/991f77c374a875bb083cb6d87a1d567d467063c3/check-runs` reports **build-and-test: completed/success** and **Cloudflare Pages: completed/success**.
- [GitHub run 46556975371, job 142334399701](https://github.com/hanjejeme2023-oss/kanjibridge-app/actions/runs/46556975371/job/142334399701): job **16 min 50 s**, browser step **15 min 55 s**, both successful. Browser ran 2026-11-30 **20:55:16–21:11:11 EST**. All install/data/unit/build/build-check steps succeeded. This includes the strict en/ko desktop checks that previously were blocked by the ja assertion; none was loosened. Detailed CI console logs require login and were not claimed as read; saved public check/job JSON: `playwright/.cache/stage2-gate-fix/ci-991f77c.json` and `ci-job-991f77c.json`. Local CI-relevant measurement logs and counts are recorded in Note 29 and `full.log`.
- No app code, CSS, strings, dependency or CI configuration changed. No new normalisation or test tolerance. Test browsers and servers closed. This final evidence commit changes documentation only; its automatically triggered CI is separate from the successful verified fix run above.

## Stage 3 build log (builder: Claude Code)

- **Who builds (owner, 2026-12-01):** because Codex usage is used up, **Claude Code builds Stage 3 instead of Codex, this time only**, run unattended by a runner that repeats the same prompt until the build is complete. Everything `docs/STAGE3_SPEC.md` says about "Codex" applies to the builder, especially §16. Commit prefix `[Claude Code build] Stage 3:`. The builder does not run or write the Stage 3 gate; a separate, fresh Claude Code session does it.
- **Owner approval (2026-12-01 22:21):** the screenshots `skipped-list-*` and `listening-toggle-*` and the 8 ★ strings of D37 and D43 approved as drafted; recorded in `docs/STAGE3_STRINGS.md` (no ★ left).

- **Step 1 done (2026-12-01):** `ts-fsrs` 5.4.2 added with `npm install ts-fsrs@5.4.2 --save-exact` (`package.json` gains only `"dependencies": { "ts-fsrs": "5.4.2" }`; lockfile committed; MIT, no dependencies). `src/app/srs/store.js`: card keys (§3.1), CardArray ↔ ts-fsrs Card (§3.3), card records per language with malformed/unknown entries skipped (§3.8), the review log in UTC month chunks with `kb_revkeys` (§3.4), "last studied", the storage guard and `logDropped` (§3.7), `kb_srs_ui`. Tests: `tests/unit/srs/store.test.js` (20 tests) with `tests/unit/srs/fake-storage.js`. Evidence: `npm run check:data` passed; `npm run test:unit` 8 files, 54 tests passed. No UI change. Next = step 2 (scheduler core).
- **Step 2 done (2026-12-01):** `src/app/srs/scheduler.js` (§4.1 configuration, one scheduler per retention; §4.2 `grade`, `preview`, `retrievability`, `stability`, `memory`; the listening birth check of §5.6 inside `grade`), `src/app/srs/day.js` (§4.3 `dayKey`, `dayStart`, `nextDayStart`, `isDueToday`), `src/app/srs/config.js` (`kb_srs_cfg`: new a day per mode and language, listening per language with On as default, retention 0.70–0.99). Tests: `scheduler.test.js` (24: grades 1–4 on New/Learning/Review/Relearning equal ts-fsrs, `preview` = `grade` with fuzz, R = 0.90 at last review + S, `null` for new cards, one log entry per grade), `day-new-york.test.js` and `day-tokyo.test.js` (03:59/04:00, due 03:30 tomorrow = today, both New York DST days). Evidence: `npm run test:unit` 11 files, 87 tests passed. No UI change. Next = step 3 (queues).
- **Step 3 done (2026-12-01):** `src/app/srs/queue.js` (§5.1–§5.3, §5.5, §5.7: learning steps, the per-language cap of 200 lowest R first, born listening cards, graduated false-friend cards, new cards with introduced/extra/skipped places, siblings, Already know, Skip today for the whole study day, Listening Off, No voice, Together), `order.js` (§5.4), `estimate.js` (§6.8; `LISTEN_PER_NEW` = 0 without a voice or with listening Off), `today.js` (`kb_srs_day`, `kb_srs_known`), `context.js` (word data, custom words and voices given by the app), `index.js` (the §4.2 API). Tests: `queue.test.js` (25), `today.test.js` (14), `listening.test.js` (7), `order-estimate.test.js` (10), `api.test.js` (2), shared `fixture.js`. Evidence: `npm run test:unit` 16 files, 144 tests passed. No UI change. Next = step 4 (migration and reset).
- **Step 4 done (2026-12-02):** `src/app/srs/migrate.js` (§8: `kb_srs` boxes to FSRS cards, once, guarded by `kb_srs_meta`), `src/app/srs/reset.js` (§9: Reset clears the SRS keys, listening back to On). Tests: `tests/unit/srs/migrate-reset.test.js`. Evidence: `npm run test:unit` 18 files, 164 tests passed (with the step 5 work in the tree). The full `npm test` on a clean checkout of `975f673` passed: data check, 164 unit tests, build, 4 build checks, 94 browser tests (34.5 min). Next = step 5 (Cards tab).
- **Step 5 done (2026-12-02):** Cards tab on the SRS module (`src/app/views/cards.js`, `src/app/lib/diff.js`, toast action, footer Reset, keyboard, nav counts, 33 new keys in en/ja/ko copied from `docs/STAGE3_STRINGS.md`); header, toolbar counts, settings line (New a day, estimate), front/back, typed-answer difference, other language, Hard note, Already know / Skip today with the lists screen, completion, 5 more, practice. Parity helper: N8, N10 and the Cards removal (§13.3); the P1–P8 Cards walks moved to `tests/browser/cards.spec.js`. Evidence: `npm run test:unit` 164 passed; `cards.spec.js` + `gate.spec.js` 15 passed; full `npm test` of step 4 passed (above). **Known and expected:** `parity.spec.js` has 11 failures "Japanese header geometry and nav offset" because the new `#topstat` text is wider (§6.1, §2.7); the fix is Note 25/D45 + N11 (§11), done next (before step 7's full run, ordering is a §16 decision). The listening select is step 6. Next = step 6.
- **Step 6 done (2026-12-02):** listening cards (§6.5: tag, play button, "Play again" with Space, no input, sound on showing, Mute does not stop it (D38), back without typed lines) and the listening select in the settings line (§6.2, D43; two selects in Together; written to `kb_srs_cfg.listening`, updates the queue, counts and estimate at once). 7 keys copied from `docs/STAGE3_STRINGS.md`. Tests in `tests/browser/cards.spec.js`: listening card, setting On/Off, no voice (new `noVoices` option of `openApp`), settings line at 390 px in en/ja/ko (≤ 2 rows, 3 in Together, no overflow).
- **Step 7 done (2026-12-02):** False friends Learn (§7): `src/app/srs/learn.js` (pool, unfinished first, batch of 10, batch count, graduation = FSRS state Review, warning from the third batch), `src/app/views/ff.js` (start, card with four buttons and intervals, batch done), graduated cards in the Cards tab with the same face (`ffFace`). 8 keys copied, 3 changed or removed as in `docs/STAGE3_STRINGS.md` (`ff.mode_cards`, `ff.rate_miss`, `ff.rate_ok`; the key count is 175). The `PENDING_STAGE3_KEYS` list of `tests/unit/i18n.test.js` is empty. Tests: `tests/unit/srs/learn.test.js` (7), three browser tests in `cards.spec.js`, the False friends part of `gate.spec.js` rewritten for Learn, P1-21..26 and P3-ff-misses removed from parity (Learn is not compared, §13.3), N9 added to the parity helper.
- **Step 8 done (2026-12-02):** the owner panel (§10; `src/app/owner/panel.js`, only at `/app/#owner`, English; `src/app/owner/` is excluded from the key-use and hard-coded-text checks as §10 says) and Open note 25 + D45 (§11: `keepSelectedTabVisible()` in `src/app/nav.js`, run after the counts and the header are written, on first load and by a `ResizeObserver` on `#nav` and its buttons); N11 in the parity helper (the guard replaces the `scrollLeft` comparison). Tests: `tests/browser/nav-owner.spec.js` (12: every tab at 1280 and 390 in ja/en/ko with the worst-case header, first load, the Note 24 sequence, resize, ja 1280 window scroll, the owner panel). Note 31 (build quirk, optional) not done.
- **Full `npm test` (2026-12-02, on `29b3d3e`, before step 8's panel and nav tests):** data check, 171 unit tests, build, 4 build checks, 105 browser tests passed and **2 failed** (23.9 min). The two failures are P3 and P1-reset-filled, both at the "Japanese header geometry" check, and both have one cause: **QB3 below**. After step 8, `nav-owner.spec.js` alone: 12 passed.
- **Parity changes (all listed in §13.3):** N8 (`#topstat` text equalised on both pages while measuring; geometry compared), N9 (the mode button label equalised the same way), N10 (the §3.2 keys and `kb_newtoday` ignored in storage snapshots), N11, the Cards view and Cards-only checkpoints removed (P1-01..07, P3 reviews, P5 Cards, P6 card back, P7 Cards, P8 moved to `cards.spec.js`), plus the P3-ff-misses and P1-21..26 flashcard checkpoints. Other test changes: `gate.spec.js` (Cards, Reset and False friends parts), the Cards-tab selectors in `cards.spec.js`, `tests/browser/lib/i18n.js` (`noVoices`; ff states start a batch), `tests/unit/lib/source-text.js` (the key cap name "Space" is allowed like "Enter", "V" and "C"; no wording is exempted).
- **Step 9 done (2026-12-02):** the owner answered QB1–QB3 (recorded as D46–D48; the questions and the old step 9 entry are in `docs/HANDOFF_ARCHIVE.md`).
  - **QB3 / D46:** parity normalisation **N12** (`tests/browser/lib/parity.js`): when `kb_target` is `both`, the text of `#count-cards` is equalised on both pages while measuring, with the technique of N8. A separate non-parity test in `cards.spec.js` checks that the Together nav count equals the zh count plus the vi count (10,820). Spec §13.3 (N12), §13.2, §14 item 4, §16 and §17 updated.
  - **QB1 / D47:** "Already know" on a new card uses no new-card place, the same as Skip today (`src/app/srs/queue.js`, one line; the "> 20 new" warning in `src/app/views/cards.js` follows). Tests: two unit tests in `tests/unit/srs/today.test.js` (3 of 10 marked → still 10 new words; a restored word returns the same day) and a browser test in `cards.spec.js`. Spec §5.1 item 5, §5.5.
  - **QB2 / D48:** the approved batch-done screen stays; waiting cards come first in the next batch. Spec §7.1 now says so (the "shown early" line is removed). Unit test in `tests/unit/srs/learn.test.js` (waiting cards are not shown early; they open the next batch).
  - **Two further test-walk changes, found when P1-reset-filled got past the header check (builder decision, §16: test setup, no visible effect; the gate should look at them):** in `parity.spec.js` the walk (1) clicks "List" in the False friends view after the flashcard rating, because Learn mode is not compared (§13.3) and the hidden `#fflist` markup differed between the two apps, and (2) scrolls both pages to the top after the footer Reset, because the Cards view (not compared) has another height, which left a different window scroll (178 against 213 px). The saved rating is still compared in the storage snapshots; no other check was weakened. No new normalisation beyond N12.
  - **Full `npm test` on this tree (2026-12-02, one Chromium worker, 32.7 min browser step):** data check passed; **174 unit tests passed** (19 files); build passed; **4 build checks passed**; **127 browser tests passed, 0 failed** (includes `nav-owner.spec.js`, `stage3-shots.spec.js`, P3 and P1-reset-filled). Log: `playwright/.cache/stage3-step9-full.log` (not committed). The review screenshots were regenerated by this run (72 PNGs in `test-results/stage3-shots/`); D47 and D48 change no pixel of them. Two earlier checks of the review images by eye are in the old step 9 entry (archive).
  - **CI:** `build-and-test` runs only on pull requests and on `main`. The owner opens a draft PR from `stage3-learning` so CI runs; the gate checks CI on that PR. (I did not open a PR.)
  - **Leftover folders outside the repo, for the owner to clean up later (nothing deleted by me):** `<home>\kb-step4-log` (one log file); `<home>\kb-stage3-scratch` (edit scripts and scratch copies); `kb-step4-wt` (a git worktree): **not found** on 2026-12-02 (`git worktree list` shows only this folder), so there is nothing to remove; if it appears, use `git worktree remove`. Also present and not mine to judge: `kb-stage3-shots` (the owner's approved screenshots; keep until the gate), `kb-gate1b-shots`, `kb-notes`, `kb-r3`, `kb-runner`, `kb-step7-full.log`.

### Builder decisions (§16, no visible effect)

- **Step 1, storage helper:** `S.set` now returns `true`/`false` (app v2 callers ignore it), and `S` gains `remove`, `keys` and `size`, so `S` stays the only place that touches `localStorage` and the guard can see a failed write.
- **Step 1, guard details:** the size is the sum of key-name and value lengths of all `kb_` keys. When a log write fails, the guard runs once and the write is retried once; if it still fails, the entry is dropped and `logDropped` grows (the card was written before).
- **Step 1, record rounding:** `dueMin` and `lastMin` are rounded to the nearest minute (since G3-F5 `lastMin` is rounded down); `elapsed_days` (deprecated in ts-fsrs 5.x) is 0 on load and `scheduled_days` is recomputed from `lastMin` and `dueMin`. A unit test shows a restored card schedules like the original.
- **Step 2, study day on DST days:** `dayKey` uses the local wall-clock hour (before 04:00 = the previous date) instead of subtracting 4 hours of absolute time. Both give the same day except within one hour of a DST change, where only the wall-clock rule keeps the boundary at 04:00 local as §4.3 says ("a day runs from 04:00 to 04:00 local time"). Tested on both New York DST days.
- **Step 2, R test:** ts-fsrs 5.4.2 counts elapsed time in whole days for R, so the "R = 0.90 at last review + S" test uses a card with S = 10 days. The spec's "Easy 8 d" for a new card is the fuzz-off value; the test checks 8 d with fuzz off and the fuzzed value against ts-fsrs with fuzz on.
- **Step 3, the cap counts today's reviews:** §5.1 says "at most 200 per language per day". `kb_srs_day` has no review counter, so the reviews already done today are derived from the records: cards of that language last graded today, except today's new reading cards and false-friend cards of the Learn tab. Without this, the cards over the cap would appear as soon as the first 200 are graded.
- **Step 3, Together's first card:** "one card from each in turn" (§5.7) needs a start: the language that did not give the previous card, and Vietnamese when there is none (the first button of `#target`). Not otherwise fixed by the spec; it changes only which of two cards comes first.
- **Step 3, character levels for the zh order:** a character is matched by its key form, then its Japanese form, then its simplified form; 2,269 of 13,971 characters of the zh deck match none and count as 99 (§5.4 "unknown = 99").
- **Step 3, false-friend cards:** an `f` card in state New or Learning belongs to the Learn tab; in Review or Relearning it is a Cards-tab card (it has graduated once; a later lapse keeps it in Cards).
- **Step 4, Reset:** Reset removes `kb_fsrs_zh`, `kb_fsrs_vi`, `kb_revkeys`, every `kb_revlog_*`, `kb_srs_known`, `kb_srs_ui` and `kb_srs_meta`, writes an empty `kb_srs_day` for today and sets listening back to On; `kb_srs_cfg` keeps the new-a-day numbers (§9 lists only listening). Because `kb_srs_meta` is removed and Reset also writes `kb_srs` = `{}`, the migration does not run again.
- **Step 4, migration details:** box 0 gets D = 6.4133 (ts-fsrs's initial D for Again, w[4] − e^0 + 1; §8 gives only S); an unknown `kb_target` counts as app v2's default, Vietnamese; `kb_newtoday` counts as today's only when its date equals the calendar date of app v2's `localDay()`. The migration's interval test uses the samples of the spec's simulation (`s3/migrate-d5.mjs`), reviewed at max(now, due).
- **Steps 6–8, order:** the nav fix (§11, step 8) was built before step 7's full run, because the new `#topstat` text made the parity header check fail without it (§6.1 says the fix follows the header text). Only the order changed.
- **Step 5, unknown `kb_target`:** the Cards view treats an unknown stored target (corrupt storage) as Vietnamese, but the nav's Cards count keeps app v2's number for it (words with both readings), so P4 and P4-null stay equal to app v2. A click on a language button makes the target valid again.
- **Step 6, listening sound:** `speak()` has a fifth argument `force`; the listening card passes it so Mute does not stop the card's own sound (D38). Autoplay elsewhere still obeys Mute.
- **Step 7, start screen text:** the start screen uses the approved key `ff.learned_today` ("Learned today: {n}", words first started today in that language), not the mock's "Today: 1 batch (10 words)", which has no approved key. The "{i}/{n}" of the batch line is graduated cards + 1.
- **Step 7, `kb_ffcard`:** Learn still writes it (Again = miss, other grades = ok) so the pool order (misses first) keeps working.
- **Step 7, `ff.empty`:** kept in use for a language with no false friends at all ("No matching words"); `ff.all_learned` is for a finished pool. No key was added or removed beyond the strings table.
- **Step 8, panel:** the card lookup also shows the card's log entries (read from the chunks); "held by the cap" shows the cap and the sibling holds from `buildQueue`.
- **Tests:** `openApp` gets a `noVoices` option; `page.locator(':focus').blur()` waits for an element, so tests blur with `document.activeElement?.blur()`.
- **Step 1, test setup:** SRS unit tests install an in-memory `localStorage` (`tests/unit/srs/fake-storage.js`, with an optional quota and a failing-key hook).

## Stage 3 gate fixes after attempt 1 (builder: Claude Code, 2026-12-02)

The fix list is in `docs/STAGE3_GATE.md`. The owner answered GQ1–GQ4 on 2026-12-02 (D49–D52) and added D53. Each item has a test that failed before the fix and passes after it, unless the entry says otherwise.

- **G3-F1 (start-up crash): fixed.** No stored value stops the start any more.
  - **Migration** (`src/app/srs/migrate.js`): a `due` that app v2 cannot have meant as a date (0, negative, null, missing, text, before 2020, more than 31 days ahead) means "due now". A number stored as text is read as a number. A record without a box 0–5 is skipped; the others are migrated. `runMigration()` never throws. If it runs a second time (`kb_srs_meta` could not be written), it never overwrites a card that already has a record.
  - **Stage 3 records** (`readCardArray()` in `store.js`): impossible numbers are repaired, records with a wrong type, length or state are skipped. A last review in the future (the clock was set back) counts as "now" when grading (`scheduler.js`); ts-fsrs refused it before.
  - **Old keys:** `kb_custom` that is not a list and `kb_rules` that is not an object count as absent (Open notes 7 and 9, now done).
  - **Owner panel:** "Migration from app v2" (done when, records in `kb_srs`, how many skipped, an error if there was one) and "Skipped unreadable card records (zh / vi)".
  - **Tests:** `tests/unit/srs/odd-storage.test.js` (34; 16 failed on the old code): 16 odd `due` values in all 6 boxes, a realistic app v2 store with `due: 0` for vi / zh / both, 352 records with one odd number or type each, 12 keys × 9 whole-key values. `tests/browser/odd-storage.spec.js` (8; 7 failed on the old code): the app starts with the `due: 0` store and shows a card, every stored key = null / number / text / list / object / broken JSON, and the storage guard (G3-F9, §14 item 8; this one passed before, only the test was missing).
- **G3-F2 (voices that load late): fixed.** `speech.js` tells the Cards view when a language gets or loses its voice: on every `voiceschanged`, and 2 s after the start if the voice list was empty then (for browsers without the event). The toolbar, the counts and the minutes follow at once. A card that is open stays as it is, with the typed text and the focus; the listening card comes next, or at once when the completion screen is shown. It also reacts to a list that arrives later than 2 s (§5.5 asked for one rebuild). Tests: three in `cards.spec.js` (event after 4 s; no event, voices after 1.2 s; typing while the voices arrive), with the new options `voicesAfter` and `voicesEvent` of `openApp`. All three failed before.
- **G3-F3 (silent second showing): fixed.** The "played" mark belongs to one showing (`showItem()`), not to the card key, so the same card after Again plays again. Changing a setting no longer makes a new showing: an open card stays while it is in the queue (the listening setting used to start the card again). Test: one listening card, Again three times, Off / On, then two setting changes: 5 showings, 5 times spoken. It failed before at the second showing.
- **G3-F4 ("Learn 10 words" with nothing to learn) and D49: fixed.** `startBatch()` (`src/app/srs/learn.js`) takes the unfinished words that are due now, then new words up to 10, and never the waiting ones, so a batch always has a card to show and an empty one is neither started nor counted. The warning counts the words newly learned today in that language (new when their batch started, graded at least once; `kb_srs_day.ff.new`), over 20, not batches. Tests: `learn.test.js` (6 changed or new tests failed before) and three browser tests in `cards.spec.js` (all failed before): 10 × Good, the next press gives the 11th word, and 11 minutes later the first word comes first; the warning after 30 words but not at 20 and not for the other language; only waiting words left.
  - Consequences, with approved strings only: "Back in a few minutes: N" now counts every waiting word of the language, also from earlier batches (before, all of them were in the batch). When nothing is due and no new word is left, that line stands in place of the button (before: an empty batch). The text "Over 2 batches today." stays true: over 20 new words needs at least three batches.
- **G3-F6 (the progress line) and D50: fixed.** "3/10" = words of the batch graded at least once in it, plus one, at most 10; a word that comes back does not move it. Tests: `learn.test.js` (position) and the browser test above, which reads the line on the front and the back of all 10 cards of two batches.
- **G3-F5 (a grade lost around 00:00 UTC): fixed.** The last review is rounded down to the minute (`lastToMin()` in `store.js`), so it is never in the future, and a future one from a clock that was set back counts as the time of grading (done with G3-F1). The month chunks were right already; they are tested now. Tests: `tests/unit/srs/midnight.test.js` (a fake clock; every pair of grades from 35 s before to 35 s after the end of a day, a month and a year, 300 pairs each) and a browser test that grades at 23:59:40, 23:59:45, 00:00:00 and 00:00:05 UTC at the end of November.
  - "Failed before": with the SRS modules of `fb05b55`, 6 of the 7 unit tests fail (`Invalid delta_t "-1"`). With only G3-F1 in place nothing throws any more (the clamp), but the stored last review could still be up to 30 s late; the test of the stored time failed until the rounding was changed.
- **D51 ("+5" always adds 5): done.** `addExtraNew()` remembers in `kb_srs_day[lang].base` how many new cards were learned without "+5" when the button was pressed; the places are max(daily number, `base`) + `extra` − learned (`today.js`, used by `queue.js`). Raising the number again later gives no double places.
- **D52: done.** (a) Practice takes reading and listening cards (listening only while it is On and there is a voice). A listening card in practice shows both approved tags side by side, "Listening · Vietnamese" and "Practice · not recorded". (b) Learn keeps writing `kb_ffcard`; only the spec text changed.
- **D53 (the note on the completion screen): done.** `moreReviewsNote()` in `today.js`: "+5" used today, more new cards learned than without "+5", and over 20 learned in that language. Skipped and "Already know" cards do not count (D47).
  - Tests for D51–D53: `tests/unit/srs/extra-new.test.js` (11; the one that passed before is the case without a lowered number) and three browser tests in `cards.spec.js` (all failed before), with the owner's five examples in both.
- **G3-F7 ("Play again" button): fixed.** The key name "Space" stands 8 px after the label and has no space after it, as on the dark button next to it and in the approved mock `listening-front-*`. Test: six browser tests in `cards.spec.js` measure both buttons (en/ja/ko at 390 and 1280 px); all failed before (0 px before the key, 8 px after it).
- **G3-F8 (review screenshots cut off): fixed.** `stage3-shots.spec.js` takes the whole page, and it checks that the rating buttons (`card-back-hard-note`, `listening-back`) and the Hard note are inside the saved picture. With the old setting the check failed in both `en` runs (the buttons end at 994 px in an 800 px picture, and at 1102 px in an 844 px picture). I looked at four of the new pictures: `card-back-hard-note`, `listening-back` and `ff-learn-batch-done` (ja, 390), `listening-front` (en, 390). The owner still has to approve the set.
- **G3-F9 (missing tests): done.** The browser test of the storage guard (§14 item 8) is in `tests/browser/odd-storage.spec.js`; the tests for G3-F1 to G3-F5 are named in their entries above. The voice stub can now deliver the voices late (`voicesAfter`, `voicesEvent`).
- **G3-F10 (user-folder path in a public repository): fixed in the current files.** 17 places in `GATES.md`, `HANDOFF.md`, `HANDOFF_ARCHIVE.md`, `STAGE3_SPEC.md` and `STAGE3_STRINGS.md` now say `<home>\…`. In the archive this changes only the path, as the owner's task allowed. Test: `tests/unit/public-repo.test.js` searches every tracked text file outside `public/` for such paths (it found 14 lines before).
  - **Older commits still contain the path; owner decides later.** Git history was not rewritten.
- **Time limit of the browser tests (§16):** `playwright.config.js` now allows 10 minutes per test on a PC and still 3 minutes in CI. Reason: on this PC on battery, 5 older tests need 3.4 to 5.9 minutes (`docs/STAGE3_GATE.md`, A). No check, tolerance, normalisation or checkpoint changed.
- **Full `npm test`:** passed on 2026-12-02, 15:41–16:38 (56 min 24 s), on the code of `8eb8bc8` plus the time-limit line: data check, 232 unit tests, build, 4 build checks, 151 browser tests (55.6 min); 0 failed, 0 skipped. The PC was on battery for at least the start of the run (31 %) and on the charger at its end (15 %). The slowest tests took 3.0 min (`i18n.spec.js` at 1280 px and P1-35..40), so the old limit of 3 minutes was at its edge. One run only; the gate does two.
- **CI:** green on `8eb8bc8` (`build-and-test` 20:42:51Z–21:04:06Z = 21 min 15 s, limit 30; "Cloudflare Pages" success). The browser step took 18.3 min (18.6 at the gate; §13.5 allows about 22). Also green on `9555c73` (only the time limit for a PC and docs changed), but slow: `build-and-test` took 27 min, the browser step 26.4 min.
- **Question BQ1 (answered, D54): the 30-minute limit of the CI job.** The same browser tests took 18.3 min on `8eb8bc8` and 26.4 min on `9555c73`. Nothing that runs in CI changed between them, so the likely cause is the speed of the GitHub machine (not proven). 26.4 min is over the budget of §13.5 (about 16 + 6 min), and a slower run could be stopped at 30 minutes although no test fails. **Recommendation:** raise `timeout-minutes` of `build-and-test` from 30 to 45. No check changes. CI was not changed, because §13.5 says to ask first. Until then: if a run stops at 30 minutes, start it again.
  - **Answered by the architect, 2026-12-02: yes (D54).** `timeout-minutes` in `.github/workflows/ci.yml` is now 45. Nothing else in CI changed. The builder did not wait for the CI run of this commit; the gate checks it.

## Owner test checklist for the Stage 3 preview (オーナー用チェックリスト)

プレビュー: <https://stage3-learning.kanjibridge-app.pages.dev/app/?lang=ja>

プレビューの記録は、本番サイトの記録とは別です。プレビューで何をしても、本番の記録は変わりません。

**A. プレビューで試す（スマホ）**

1. **カードを開く。** 「残り 10 枚・約4分」と出る。ベトナム語と中国語のボタンに、それぞれ 10 と出る。
2. **わざとまちがった読みを入れて、答えを見る。** ちがいが見える。下に4つのボタンと時間（「1分後」「8日後」など）が出る。
3. **数枚答えて、再読み込みする。** 残りの枚数は同じ。続きから始まる。
4. **「もう知ってる」と「今日はパス」を押す。** 上のリストを開き、「戻す」「取り消す」でカードが戻る。
5. **「まとめて」を押す。** 中国語とベトナム語のカードが、かわるがわる出る。言語の名前も出る。
6. **新しいカードで「簡単」を押し、次の日（朝4時のあと）に開く。** 音だけのカードが出て、音が自動で鳴る。「もう一回」のあと同じカードがまた出たら、音ももう一度鳴る。
7. **今日の分を全部終える。** 「新しいカードをあと5枚」で5枚ふえる。「練習モード」で答えても、記録は変わらない。
8. **「偽の友達」→「学ぶ」→「10語を学ぶ」。** 数字が 1/10、2/10 と進む。全部「OK」にして、すぐもう一度押すと、新しい10語が出る。
9. **上のタブを全部押し、下で English と 한국어 にする。** 選んだタブは切れない。画面は横に動かない。

**B. マージの前**

10. **本番サイト（今の版）をスマホで開き、言語ボタンを確認する。** 勉強の記録は、新しい版を初めて開いたときに選んでいる言語に移る。両方勉強した人は「両方」を押す。1つだけの人は、その言語を押す。「記録をリセット」は押さない。

**C. マージとそのあと**

11. **PR #3 の `build-and-test` が緑なのを確認して、マージする。**
12. **数分後、スマホで本番サイトを開く。** すぐにカードが出る。前に勉強した言葉が復習に出る。「習得」の数が小さくなるのは正常。最初の日は復習が多いことがある（1つの言語で1日200枚まで）。おかしいときは、リセットしないで、画面の写真をとって知らせる。

## Follow-up

Still open from Stage 3 (no record here that they are done):
4. **Owner:** confirm on the phone that production upgraded the real records (checklist item 12 above).
5. **Claude:** Stage 3 §14 item 13 (production equals a local build of the merge commit `95c640f`; CI and "Cloudflare Pages" green).
6. **Owner, later:** decide about the user-folder path in older commits (G3-F10).


Next: fresh-session re-gate #2 — independently verify the Stage 4 gate fixes on stage4; keep PR #7 draft until the owner accepts the re-gate. Dev RLS evidence is already recorded; test-user cleanup and prod acceptance remain owner tasks.

Next: Codex — reproduce and fix card resets during incoming sync; then backup export, then example-sentence translation highlighting

Next: Claude Code — gate fix/card-reset with failed-before evidence and latest-head CI; then owner preview/merge, backup export, example-sentence translation highlighting

Next: fresh-session gate of feat/backup (D93–D95; this Claude Code session changed only numbering and docs), then the owner follows the release order at the top of this file.
