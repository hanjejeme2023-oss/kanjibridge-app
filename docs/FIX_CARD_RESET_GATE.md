# Card reset gate — PR #8

2026-12-22。Codex が新しいセッションで検査しました。今回の修正を作った担当者ではありません。

**判定：PASS。BLOCKER 0 / SHOULD-FIX 0 / NIT 0。**

対象は `fix/card-reset` の `3b6ecb78d905184e238418a7f04b3b84b0f096da` です。
比較元の `origin/main` は `7fa5c6a`。`7e76c60`、`90e82c0`、`34acbde`、`3b6ecb7` の差分を確認しました。
最初に指定の取得・切り替え・fast-forward・status を実行し、場所、ブランチ、変更のない作業ツリーを確認しました。
AGENTS、PROMPT、HANDOFF、CHANGELOG、D70–D88、Stage 4 Appendix A を読みました。
変更するファイルは、今回の指定に従いこの gate 文書だけです。HANDOFF は変更しません。

## 1. 自分で確認した修正前の失敗

main を `git archive origin/main` で一時フォルダーに取り出しました。main の作業ブランチへは切り替えていません。
そこへ現行の `ui-stability.test.js`、`sync-stability.spec.js`、時計対応の `lib/sync.js` をコピーし、同じテストを実行しました。
接続情報はコピーしていません。ブラウザーは fake backend だけを使い、外部リクエストは helper で遮断します。

| 検査 | main の実測 | 修正版の実測 |
|---|---|---|
| UI 安定性の単体 5 件 | **4 失敗 / 1 成功** | **5 成功** |
| UI 安定性のブラウザー 7 件 | **6 失敗 / 1 成功** | **7 成功** |
| 日付境界の追加検査 | `90e82c0` の実装では **1 失敗** | `34acbde` を含む実装で成功 |

単体の失敗は、別カードのレビュー、同じカードのレビュー、daily、設定の受信です。`cur` が保持される期待に対して `null` になりました。
ブラウザーの最初の失敗は、A が文字を入力して答えを開いた後、B がその同じカードを評価し、A が pull すると `#cardbox .reveal` がなくなるものです。
繰り返す pull、target/dayStart、同期の自動トリガー、音声カード、練習でも DOM 保持の検査が失敗しました。ログアウト中の対照ケースは成功しました。

**自分の通常の push/ack は main でも単体検査に成功しました。** これだけが旧不具合を起こすとは確認できません。
受信内容に実際の変更があるときに `onData` が呼ばれ、旧 `refreshSyncedState()` がカードの状態を消して全体を描き直すことが、実測と一致します。

`34acbde` は別に確認しました。一時コピーのカード実装を `90e82c0` に戻し、現行の dayStart テストだけを実行しました。
答えを開いた後にも dayStart を戻すと、評価後の `#prog` が **0** になり、`> 0` の検査に失敗しました。
現行実装では、評価回数を増やす前に `checkDay()` を呼ぶため成功します。単なるテスト追加だけの修正ではありません。

## 2. 修正版の動作と独立した追加検査

`tests/browser/sync-stability.spec.js` に **「UI stability during sync」** の検査があります。
空の同期だけを試すものではありません。同じカードのレビュー・daily・設定を実際に受信し、DOM の同一性、答えの HTML、入力、focus、音声回数を検査します。
4 枚の表裏で pull を繰り返し、undo 後の答え、2 秒 debounce、5 分 timer、focus、visible/hidden、pagehide、ログアウト、listening Off、練習、False friends Learn も確認します。
D88 が動作の仕様であり、この 7 件がそのブラウザー回帰検査です。

さらに、一時コピーに gate 専用の独立検査 4 件を書き、**4 件成功**しました。実行前に、一時コピーの全 `src` ファイルが対象ブランチと同じことを比較しました。
gate 専用のテストはリポジトリーに追加していません。確認した条件は次のとおりです。

1. **最新状態による評価と次カード選択。** Vietnamese の先頭 3 語を、期限を 1 分ずつずらした Review 状態、reps=5、新規上限=0、listening Off で用意しました。A は 1 枚目に入力して答えを開き、B は 1・2 枚目を Easy で評価しました。A が受信しても同じ DOM と入力由来の答えが残り、保存済みの 1 枚目は reps=6 になりました。A の Good 評価直後の配列を、その最新配列から pure SM-2 `answerCard(..., 3, revealTime)` で求めた結果と完全一致で比較しました。次は 2 枚目を飛ばして **3 枚目** が表示されました。同期後はレビュー 3 件が残り、A/B のカード配列が一致しました。
2. **daily 単独と自分の ack。** remote client から当日の `extra` だけを 5 増やして pull しました。入力値・focus・DOM が残り、保存値は 5 でした。続いて答えを開き、A の autoplay 変更を push/ack しました。サーバーへの設定反映と答えの DOM 保持を両方確認しました。
3. **実際の学習日の切り替わり。** 日本時間の 03:59:59 に答えを開き、04:00:01 に時計を進め、focus/visibility/pull を発生させました。答えは同じままで、Good 後はレビュー 1 件と 0 より大きい進み具合が残りました。
4. **実際の診断ログ。** 本物の engine の同期を 105 回実行しました。ログはちょうど 200 件となり、各項目のキーは `at,event,reason` のみでした。fake backend の全 item/log 行に診断キーやイベントが入らないことを確認しました。

## 3. 診断ログ、既存機能、比較検査

- `src/app/debug.js` は event/reason を固定コードの集合に制限し、古い行の余計な項目も取り除きます。最大 200 件で、保存失敗は学習を止めません。入力、カード ID、メール、URL、鍵、エラー本文、stack を記録する経路はありません。runtime error の handler もイベント本文を渡しません。
- `S.silence()` を使うため、診断の保存が sync outbox を再び動かすことはありません。`src/sync/local.js` の明示的な同期対象に含まれず、端末の記録置換でも残ります。Appendix A と Stage 3 のキー一覧にも device-only として載っています。
- 既存の書き出しは owner panel の `exportLog()` → `readLog()` だけです。復習ログを読む処理であり、診断キーを列挙・書き出し・送信する処理はありません。診断用の通信処理も追加されていません。専用単体 5 件は上限・不正値除去・無通知・保存失敗・置換保持・非アップロードを確認します。
- SM-2 本体、D77 merge/local codec、D87 upgrade、依存関係、CI 設定に変更はありません。既存の offline same-card union/replay、undo tombstone、初回ログイン 4 条件、利用者変更、同じ利用者の再ログイン、ログアウト中の学習を実行して成功しました。
- D87 の raw archive 保持、失敗時の完全な storage 一致、起動停止、再読み込み時の retry も成功しました。失敗時の比較から診断キーを除外する変更はありません。
- **`3b6ecb7` の比較検査確認：** N10 の両端固定の正規表現に、正確な新規キー `kb_debug_log` だけを追加しています。既存の学習キー、markup、style、checkpoint、pixel 許容値、assertion は変更していません。cards の練習と undo の storage 比較も、この同じ新規キーだけを追加で除外しています。診断自体は専用検査で比較します。既存の比較範囲を広く除外する緩和はありません。parity は **23/23 成功**です。

## 4. 文書と本番状態

`7e76c60` の HANDOFF / CHANGELOG / DECISIONS / STAGE4_OWNER_SETUP は、Stage 3.3 と Stage 4 のマージ・本番稼働、migration 済み、members はオーナーだけ、新規登録 OFF、Production=prod / Preview=dev、dev テスト利用者の片付け済みを記録しています。
完了した設定と、過去の手順・gate 記録を見分ける見出しがあります。古い本文の未完了表現は履歴であり、現在の作業指示ではありません。
これはオーナー報告の文書確認です。gate のために本番や外部管理画面へアクセスしていません。
tracked 全ファイルの絶対ホームパス検索は **0 件**。公開リポジトリー guard も成功しました。

## 5. 実行結果と再確認コマンド

| 対象ブランチの検査 | 結果 |
|---|---|
| `npm run test:unit` | **453 成功 / 36 ファイル** |
| `npm run build` | **成功** |
| `npm run test:build` | **6 成功** |
| 下記ブラウザー 8 specs | **101 成功 / 10 skip / 0 失敗** |
| gate の独立ブラウザー検査 | **4 成功 / 0 失敗** |

ブラウザーの 10 skip は既存の D71（en/ko）です。新しい skip はありません。

```sh
npm run test:unit
npm run build
npm run test:build
KB_PREVIEW_PORT=4450 KB_BASELINE_PORT=4451 KB_SYNC_TEST_PORT=4452 KB_PARITY_PORT=4453 npx playwright test tests/browser/sync-stability.spec.js tests/browser/sync.spec.js tests/browser/cards.spec.js tests/browser/undo.spec.js tests/browser/sm2.spec.js tests/browser/parity.spec.js tests/browser/upgrade.spec.js tests/browser/gate.spec.js
gh pr checks 8
```

修正前の検査は同じブラウザーコマンドの対象を `sync-stability.spec.js` に絞り、ポート 4454–4457 を使いました。dayStart の単独確認には `--grep 'synced target and dayStart'` を付けました。
各実行は 1 worker です。全体の `npm test` はローカルで実行していません。
最初の sandbox 内のブラウザー起動は listen 権限で停止したため、許可された実行で検査し直しました。テスト失敗とは別です。

**CI：** `gh pr checks 8` で対象コード head `3b6ecb7` の `build-and-test` と Cloudflare Pages が両方 **pass** でした。
[CI run 51059946815](https://github.com/hanjejeme2023-oss/kanjibridge-app/actions/runs/51059946815) は **17 分 51 秒**。CI の全ブラウザー検査は **156 成功 / 67 skip / 0 失敗**です。
PR #8 は base=`main`、draft で、head SHA も照合しました。この文書だけの追加後に走る CI は別の run です。

## 6. 次の担当へ

見える仕様の追加判断はしていません。検査方法として、Git archive の一時コピーと fake backend による独立した比較を選びました。
秘密の値、環境ファイル、禁止された private フォルダーは開いていません。自分で起動したサーバーとブラウザーは終了しました。ポート 4450–4457 に listener がないことも確認しました。
検査と記録は日本時間 22:02–22:11、約 9 分です。

**Next：オーナーが PR #8 の preview をスマホで確認し、よければマージします。** main への push・merge は gate 担当者は行いません。
その後はバックアップ書き出し、例文の翻訳の強調表示を、それぞれ別の作業として進めます。オーナーへの新しい質問はありません。
