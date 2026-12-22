# Stage 4 gate — FAIL

2026-12-22 / Codex-gate（新しいセッション、実装は担当していません）

対象：`stage4` の `4e4c04802e62b20cff85b4a54255763aaa6cb62e`。
PR #7 は draft、base は `main`。実装の CI は成功していますが、下の BLOCKER 2 件があるため、本番へ進めません。

## 1. 指摘

### G4-F1 / BLOCKER：同期した開始時刻を使う前に当日の記録を選別する

証拠：`src/sync/local.js:60`、`src/sync/local.js:114`、`src/sync/engine.js:304`、`src/app/sync-state.js:25`。

`writeItem()` は現在の `dayKey()` と合う daily 行だけを保存します。初回のサーバー選択では、設定を保存しても、一日の開始時刻を更新する `onData()` は `local.replace()` の後です。そのため、古い開始時刻で当日の行を捨て、カーソルと初回処理だけを完了できます。通常の pull も、設定の保存後、`onData()` より前に daily を適用します（`src/sync/engine.js:167`、`:198`、`:203`）。

fake backend と Chromium の実画面で再現しました。時刻は既存 fixture の **2026-11-24 10:00 JST** です。

1. サーバーに、有効な全 deck 設定 `{ ...defaults, dayStart:12 }` と、新規上限 2 枚を入れます。
2. サーバーの daily `2026-11-23` は `vi.new = ["w00126","w00466"]`、`base=2`、`extra=0` とします。12 時切り替えでは、この日が現在の学習日です。
3. 新しい端末は標準の 4 時切り替えで起動します。初回ログインでサーバー側を自動ダウンロードします。
4. 結果は `state="synced"`、保存した `dayStart=12`。しかし端末の daily は同じ `2026-11-23` でも `vi.new=["w00126"]`、`base=0` でした。上限に達したサーバーと違い、新規カードの `#flip` が表示されます。
5. さらに `syncNow()` を 3 回呼んでも直りませんでした。別の engine 単体再現でも、当日の行が端末にないまま 2 回の同期が成功しました。

サーバーの行自体を削除した証拠ではありません。しかし、端末の当日枚数が減り、上限を超えて新規カードを出せます。仕様 §4.2 と D80 の設定同期に反します。設定から学習日を確定してから daily を適用する必要があります。初回ダウンロード、明示的な置換、通常 pull、開始時刻の両方向の変更を回帰テストにしてください。

### G4-F2 / BLOCKER：同じ利用者の再ログインでも「一度だけ」の選択をやり直す

証拠：`src/sync/engine.js:371`、`:318`、`:323`、`:339`、`:262`、`src/sync/merge.js:6`。

ログアウトで `owner=null`、`initialized=false` にします。同じ利用者で戻っても `previousOwner` を通常同期の再開に使わず、再び初回の判定へ進みます。両側に既存の同じ記録があるだけで `choice` になります。D76 と仕様 §5 の「選択の後は通常の merge」に合いません。

以下を既存 helper で実行しました（ファイル追加なし）。

```sh
node --input-type=module <<'NODE'
import { device, fakeServer, review, settle } from './tests/unit/sync/helpers.js';
const server = fakeServer();
const a = await device(server);
review(a);
await a.engine.syncNow();
console.log(a.engine.status().state, server.rows().logs.length);
await a.engine.signOut();
a.backend.setNextUser('a');
await a.engine.signIn();
await settle();
console.log(a.engine.status().state, !!a.engine.status().choice);
a.engine.stop();
NODE
```

実出力：

```text
synced 1
choice true
```

この選択では片側の全置換になり、端末と別端末に新しい復習がある場合も、通常のログの union に戻れません。既存の利用者切り替えテストは A→B を確認しますが、A→ログアウト→A を確認していません（`tests/unit/sync/engine.test.js:93`、`tests/browser/sync.spec.js:63`）。同じ利用者への復帰、ログアウト中の学習、別端末の学習との union を回帰テストにしてください。別の利用者への選択ガードも保つ必要があります。

### G4-F3 / SHOULD-FIX：dev 設定があると parity の乱数がずれる

証拠：`src/sync/index.js:11`、`tests/browser/lib/parity.js:18`、`tests/browser/lib/parity.js:390`、`tests/browser/parity.spec.js:51`。

`.env.local` の dev 設定を使った通常 build では、parity 23 件中 6 件が失敗しました。いずれも Rules の抽選結果の違いです。例：P1-08 は baseline が「識」、current が「讀」。失敗箇所は `tests/browser/lib/parity.js:453` です。

設定がある場合だけ SDK を初期化します。SDK の localStorage 検査は共有の `Math.random()` を 2 回消費します（インストール済み `@supabase/auth-js/src/lib/helpers.ts:62`）。parity は学習画面と同じ乱数列を使うため、比較条件がそろいません。

接続値を空にした build に切り替え、**失敗した 6 件だけ**を同じポート・同じテストで再実行すると、6 件すべて成功しました。設定ファイルは変更していません。この切り分けは、接続ありの最初の 6 失敗を取り消すものではありません。テストの build 条件を明示し、接続設定の有無で乱数が変わる場合も比較できるようにしてください。比較や許容値を緩める必要はありません。

### G4-N1 / NIT：オーナー手順の状態が古い

`docs/STAGE4_OWNER_SETUP.md:32` は RLS 未実行、`:93` は PR base の変更を今後の作業として書いています。今回は RLS 実行済み、base は `main` です。次の builder 更新で状態を直してください。**今は `test:rls -- --prepare` を再実行しません。** 準備済みの 2 利用者を使い、下の手順で片付けます。

## 2. 実行した検査

| 検査 | 実際の結果 |
|---|---|
| 開始条件 | 指定の Stage 4 worktree、branch `stage4`、clean、origin と一致。ignored `.env.local` だけは想定どおり |
| `npm run test:unit` | 33 ファイル、430 成功 |
| `npm run build`（dev 設定あり） | 成功 |
| `npm run test:build` | 6 成功。fake backend の本番混入なし、データ hash、資格情報の検査も成功 |
| sync / parity / sm2 / upgrade の browser | 42 件中 36 成功、6 失敗、スキップ 0、3.6 分 |
| 内訳 | sync 14/14、sm2 4/4、upgrade 1/1、parity 17/23 |
| 接続設定なしの失敗 6 件の再実行 | 6/6 成功、1.4 分。最初と合わせると 42 種類すべてに成功例はあるが、最初の一括実行は FAIL |
| `npm run test:rls` | 許可された 1 回だけ再実行。44 成功、dev 限定 |
| 追加の再現 | 同じ利用者の再ログイン：engine で再現。開始時刻と daily：engine と Chromium で再現 |
| 公開ファイル検査 | 追跡テキスト 193 ファイルで絶対ホームパスと資格情報パターンの検出 0（gate 文書の追加前）。追加文書も commit 前に検査 |
| gate 文書追加後の公開ファイル guard | 2 成功。元の dev 設定へ build を戻し、build 検査 6 件も再度成功 |
| `git diff --check` | 成功 |

最初の browser 実行：

```sh
KB_PREVIEW_PORT=4450 KB_BASELINE_PORT=4451 KB_SYNC_TEST_PORT=4452 \
  npx playwright test tests/browser/sync.spec.js tests/browser/parity.spec.js \
  tests/browser/sm2.spec.js tests/browser/upgrade.spec.js
```

切り分け：

```sh
VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= npm run build
KB_PREVIEW_PORT=4450 KB_BASELINE_PORT=4451 KB_SYNC_TEST_PORT=4452 \
  npx playwright test tests/browser/parity.spec.js \
  --grep 'P1-08|P3 returning|P4 corrupt|P4-null|P1-reset-filled|P6 mobile rules' \
  --output=/tmp/kanjibridge-stage4-gate-parity-noenv --reporter=list
```

RLS の実出力：

```text
RLS: 44 checks passed (dev only). Save this output in the gate report.
```

オーナーの 2026-12-22 16:42 JST の証拠（migration 成功、prepare SQL 成功、RLS 44 成功）とも一致します。prepare は再実行していません。RLS runner は dev project ref を限定します（`scripts/test-rls.mjs:7`）。本物の Google OAuth や Mac/iPhone の受け入れ検査は、fake backend や RLS の成功からは判断していません。

ローカルで全 `npm test` は実行していません。1 worker、gate のポート 4450–4453 のみを使用しました。追加の再現は fake backend だけです。起動したサーバーとブラウザーは終了しました。

## 3. merge 4e4c048 の 7 競合

`git show --remerge-diff 4e4c048` と両親との差分を直接確認しました。競合したファイルは次の 7 個です。競合以外の追加入力も確認しました。

| ファイル / 行 | 解決の証拠 |
|---|---|
| `docs/CHANGELOG.md:5`、`:17` | Stage 4 の同期履歴と Stage 3.3 の D87/R1 の両方が残る |
| `docs/HANDOFF.md:3`、`:21`、`:45`、`:582` | 今回の merge、両側の過去の記録、gate の次の担当を保持。古い記録は履歴と明示 |
| `docs/HANDOFF_ARCHIVE.md:743`、`:751`、`:760` | 両側の以前の Next を削除せず退避 |
| `src/app/srs/upgrade.js:24`、`:40` | main 側と差分 0。raw archive→read-back 検証→削除→version の順番と R1 がそのまま残る。FSRS 変換は除去 |
| `src/app/storage.js:8`、`:13`、`:23`、`:56`、`:66` | Stage 4 の subscribe/silence/prune 通知と D87 の strict snapshot/verified transaction/rollback の両方を保持 |
| `src/srs/replay.js:4`、`:21` | Stage 4 の UUID 順の event API と main の row API が共通の純粋な SM-2 再生を使う |
| `tests/browser/lib/i18n.js:19`、`:48` | Stage 4 helper 向けの export と main の failArchive fixture を両方保持 |

`src/app/main.js:27` は失敗時に起動を止め、sync の初期化 `:54` に進みません。`src/app/srs/scheduler.js:19` と `src/app/srs/undo.js:129`、`:188` の防止も残っています。

main との tests 差分では、既存 D87/R1 の spec の削除や assertion の緩和はありません。Stage 4 側との比較で消えた FSRS 変換の期待は、D87 による置き換えです。P5 も unavailable storage での起動停止へ置き換わっています。N10 の除外は D87 の保存キー、D75 の除外は追加された account 部分だけです。live header は専用の 4 幅のテストで確認します。SDK の本番 secret scan の例外も、空の prefix 比較だけで、非空の key を拒否する検査が追加されています（`tests/unit/build.test.js:7`）。

## 4. そのほかの証拠

| 項目 | file:line と結果 |
|---|---|
| 保存キー / Appendix A | `docs/STAGE4_SPEC.md:179`、`:220`、`src/sync/local.js:6`、`:13`。全 live literal、動的カード・月別ログ、設定、undo、同期 metadata、SDK session を分類。`bb76a85` の inventory が同期実装 `d479c5b` より先 |
| archive の除外 | `src/sync/local.js:103`、`:115` は明示 allowlist。archive と完了 flag を読み取りも upload も置換削除もしない。`tests/unit/sync/engine.test.js:273` と `tests/browser/sync.spec.js:177` は archive 読み取りを例外にして確認。成功 |
| legacyFsrs | active store、KEYS、変換、export はなし。`src/app/srs/upgrade.js:8` の旧入力名だけを raw 退避のため保持。Appendix A 末尾も obsolete input と明示 |
| SQL / RLS | migration `:4`、`:8`、`:14`、`:23` の 4 テーブル、`:58` の RLS、`:63` の権限、`:67` 以降の本人かつ member 条件。client DELETE と member 管理は禁止。`:42` の immutable log 検査は deleted=true のみ、復活不可。`:49` は server clock。実 RLS 44 成功 |
| local-first / outbox | `src/app/storage.js:56`、`src/sync/engine.js:52`、`:59`。保存後に capture。`:215` は送信した seq だけを acknowledge。失敗/再読込/途中の追加編集は `tests/unit/sync/engine.test.js:49`、`:57` で確認 |
| batching / cursor | `src/sync/engine.js:207`、`:200`、`src/sync/client.js:13`。500 行以内、table 別 cursor、同時刻を含む境界、keyset paging。`tests/unit/sync/client.test.js:16`、`tests/unit/sync/engine.test.js:66` が成功 |
| retry / debounce / lifecycle | `src/sync/engine.js:55`、`:249`、`src/sync/index.js:21`、`:25`、`:28`。2 秒 debounce、backoff、focus/5 分、hidden/pagehide、urgent の小さい push と keepalive。unit `:156`、`:197` が成功。ページ終了中の配送保証ではなく、未確認の outbox を次回へ残す設計 |
| D77 / D84 replay | `src/sync/merge.js:9`、`:29`、`src/srs/replay.js:8`。ログ UUID の union、tombstone 優先、時刻→UUID、同じ scheduler。`src/srs/sm2.js:152` の key/reps seed。unconflicted state と共通 row API の一致：`tests/unit/sync/merge.test.js:31`、`:55`。成功 |
| 日ごとの枚数 | `src/sync/merge.js:15`、`src/sync/engine.js:186`。ID union と max の通常ケースは unit `tests/unit/sync/engine.test.js:109` で成功。ただし開始時刻の境界は G4-F1 で失敗 |
| 初回の 4 通り / cancel | `src/sync/merge.js:6`、`src/sync/engine.js:262`、`:277`。unit の decision table と browser `tests/browser/sync.spec.js:46`、`:108` は成功。キャンセル中は同期しない。同一利用者の再ログインは G4-F2 |
| 別利用者 / 招待外 / signed-out | `src/sync/engine.js:113`、`:266`、`:332`。epoch guard、所有者の選択、member 検査。browser `tests/browser/sync.spec.js:63`、`:71`、`:76` が成功。signed-out の grade/undo に sync metadata を作らない |
| 日本語と画面 | `src/app/ui/sync.js:24`、`:46`、`:60`、`:66`、`src/i18n/ja.json`。ログイン、状態、menu、初回選択、cancel/reopen、招待外、ログアウト、keyboard を browser `tests/browser/sync.spec.js:84` 以降で確認。375/390/768/1280 px のスクリーンショットを実際に見て、横はみ出しと選択中 nav の検査も成功。en/ko は main と差分 0 |
| secrets / 公開範囲 | `.env.local` は ignored・未追跡。値や内容は表示せず、管理用 key は使っていない。追跡ファイルと build の検査は成功。過去の全 Git 履歴を新しく消去する検査ではない |

## 5. PR #7 の CI

`gh pr checks 7`、`gh pr view 7` と run log を実際に読みました。

- [PR #7](https://github.com/hanjejeme2023-oss/kanjibridge-app/pull/7)：draft、base `main`、head `4e4c048`。
- [build-and-test](https://github.com/hanjejeme2023-oss/kanjibridge-app/actions/runs/50942517121)：SUCCESS、16 分 18 秒。
- unit 430、build 6、browser 147 成功 / 67 の既存 D71 スキップ、失敗 0。browser は 15.1 分。
- Cloudflare Pages：pass。

これは検査した実装 commit の結果です。この gate 文書だけの後続 commit に新しく走る CI と区別します。CI の成功だけでは、G4-F1/F2 の未収録ケースや、dev 接続ありの G4-F3 は検出できません。

## 6. オーナーに残っている作業

**今は merge・本番設定へ進みません。** builder が G4-F1/F2 を直し、回帰テストを追加してから再 gate します。新しい製品の判断は必要ありません。既存 D76/D77/D80 の実装を直す作業です。

### dev の片付け（オーナー）

1. この gate と RLS 44 成功の記録を保存します。prepare をもう一度実行しません。
2. **kanjibridge-dev** → Authentication → Users を開きます。
3. 最初の prepare が表示した 2 UUID、または本人だけが `.env.local` の `KB_RLS_A_EMAIL` / `KB_RLS_B_EMAIL` を見て、今回の A/B **2 件だけ**を確認し、削除します。UUID・メール・パスワードをチャットや公開ファイルへ貼りません。オーナーの Google 利用者は消しません。
4. migration の `references auth.users on delete cascade` により、この 2 件に付く member/profile/item/review_log（今回の再実行分を含む）も消えます。データ全体を消す SQL は不要です。
5. Stage 4 worktree の ignored `.env.local` から `KB_RLS_` で始まる行だけを削除します。dev の `VITE_SUPABASE_` 2 行は残します。
6. 以後 RLS をやり直す必要が出た場合は、新しい準備と SQL をオーナーが行います。エージェントは利用者の削除や prod 操作をしていません。

### 再 gate が PASS した後の本番手順（オーナーだけ）

1. Preview の環境変数は **dev** の 2 値を設定して新しく build します。Google ログインし、必要なら dev の自分の `members` 行を追加して、日本語の文言も確認します。
2. **kanjibridge-prod** の SQL Editor で `supabase/migrations/202612210001_stage4_sync.sql` を一度だけ実行します。
3. Cloudflare Pages の **Production** に `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` を **prod** の値で設定します。Preview は dev のままです。
4. PR #7 の修正後の CI と gate を確認し、オーナーが `main` へ merge します。base はすでに `main` なので、古い stacked 手順は不要です。
5. 本番 build の後、Mac で Google ログインします。prod の SQL Editor の中だけで自分のメールに置きかえ、次を実行します。

```sql
insert into public.members(user_id)
select id from auth.users where email = '<owner e-mail>'
on conflict (user_id) do nothing;
```

6. **prod** の Auth 設定で「Allow new users to sign up」をオフにします。本番を再読み込みします。両側に記録がある場合だけ、Mac の記録を残すなら「この端末の記録を使う」を選びます。サーバーが空なら自動アップロードです。
7. Mac の同期後、iPhone で Google ログインします。サーバーの記録が見えることを確認します。
8. iPhone をオフラインにして復習→オンライン→「今すぐ同期」。Mac でも同期し、枚数と次の復習日を比較します。「戻す」の tombstone も両側で確認します。この実機の本番確認はまだ未実施です。

Google OAuth / provider / redirect の基本設定は、仕様に完了記録があります。ここで agent が変更したり、管理用 key を取得したりする作業はありません。

## 7. 今回の範囲と Next

- 変更はこの文書だけです。最新のオーナー指示により HANDOFF / DECISIONS / 実装 / テストファイルは変更しません。
- 見えない検査上の選択：既存テストに加え、ファイルを追加しない engine 再現と fake-backend browser 再現を使い、接続あり/なしの parity を分けて記録しました。
- 判断が必要な質問：なし。
- 開始：2026-12-22 16:44 JST、検査終了 16:54 JST。検査と文書作成は約 10 分（commit / push の時間は別）。見積もり 45–60 分。
- Next: builder — G4-F1/F2 を修正し、G4-F3 のテスト条件と G4-N1 の古い記録を整理。その後、新しいセッションで再 gate。PR は draft のまま。

---

## Re-gate 2 — PASS（2026-12-22、Codex-gate）

対象：`339afa23943cfa01e840f5ca6ffd0328e0b6f33b`。新しいセッションで実装を担当せず、上の FAIL の再現条件を独立して実行しました。上の記録は履歴として残します。**今回の判定は PASS。未解決の BLOCKER / SHOULD-FIX / NIT は各 0 件です。** 本物の Google ログインと本番の Mac/iPhone 受け入れ検査は、オーナーに残っています。

### 前回の指摘と、確認した証拠

| 指摘 | 再確認の結果 |
|---|---|
| G4-F1 / BLOCKER | 解消。`src/sync/local.js:22` は保存済みの有効な deck 設定から学習日を計算。`:26`、`:121`、`:128` は setting→daily の順に適用。`src/sync/engine.js:197` は cursor より前の cached daily も新しい開始時刻で再適用する。元と同じ ID・日時による独立 engine 8 ケースと Chromium 8 ケースが成功。 |
| G4-F2 / BLOCKER | 解消。`src/sync/engine.js:328`、`:391` はログアウト時に owner を null にし、完了した baseline を保持。`:335` は最後に確認した同じ利用者だけ再開。元の node snippet の実出力は `synced 1` / `synced false`。独立した別の engine 検査でも、A→ログアウト中の復習→A と別端末の復習が union され、両端末・サーバーに 3 件を保持。A→B は choice、B のログ 0、A のログ 3 のまま。 |
| G4-F3 / SHOULD-FIX | 解消。`.env.local` がある通常条件の一括検査で parity 23/23、接続値を空にした条件でも全 23/23。`scripts/build-parity-test.mjs:3` は子プロセスの接続値を空に固定し、専用 build / port を使う。`tests/browser/lib/parity.js` の差分は import と接続先だけ。比較・許容値・checkpoint を緩めていない。設定ファイルは変更していない。 |
| G4-N1 / NIT | 解消。`docs/STAGE4_OWNER_SETUP.md` は dev migration / prepare SQL / RLS 44 成功と、PR #7 の base main / draft を現在の状態として記載。将来用 prepare 手順と、現在は再実行しないことを区別している。 |

### G4-F1 の独立再現と「導入済み・未回答」の意味

ファイルを追加しない node スクリプトで、engine と Chromium の両方を検査しました。`Asia/Tokyo`、**2026-11-24 10:00 JST**、新規上限 2、`vi.new=["w00126","w00466"]`、`base=2`、`extra=0`。12 時開始なら daily は `2026-11-23`、4 時開始なら `2026-11-24`。daily を setting より先にサーバーへ入れ、入力順に依存しないことも確認しました。

- 開始時刻 4→12 と 12→4 のそれぞれについて、自動 download、server を選ぶ置換、local を選ぶ置換、通常 pull の計 8 通りを、engine と Chromium でそれぞれ実行（16/16 成功）。
- 全ケースで synced、daily の日付・2 ID・base=2 を一致確認。engine は再同期後も一致。Chromium は既存 2 ID だけを Easy で回答し、異なる 2 枚を回答した後に `#flip` が 0、新しい 3 枚目なし、daily が同じままであることを確認。
- builder の既存回帰も成功。`tests/unit/sync/gate-regressions.test.js:29` 以降の F1 9 ケースは、両方向の置換・pull に加え、cursor より前の当日行が setting だけの変更で戻るケースを含む。browser `tests/browser/sync.spec.js:197` も両方向と cached day を確認。

「導入」は最初の表示で ID を daily に入れることです。回答済みを意味しません。`docs/STAGE3_SPEC.md:303`（§5.1 item 5）は、導入済みカードは回答まで queue に残すと明記しています。`src/app/srs/queue.js:87` 以降は未回答の既存 ID を先に残し、`:98` の `newPlacesLeft()` で新しい ID の追加を制限します。`src/app/srs/today.js:66` の式は max(設定上限, base) + extra − 導入数です。この fixture では 2−2=0 なので、既存 2 枚の続きは可能でも 3 枚目を追加できません。

queue / today / SM-2 本体は main と差分 0。上限を下げた場合、known / skip、+5 と base の既存の数え方も変更されていません。`tests/unit/srs/queue.test.js:167`、`:180` と extra-new のテストも今回成功しています。新しい製品判断はありません。

### 実行結果

| 検査 | 結果 |
|---|---|
| 開始条件 | 指定 worktree、stage4、clean、origin と一致。ignored `.env.local` の存在だけ確認し、値は表示していない |
| `npm run test:unit` | 34 ファイル、443/443 成功 |
| `npm run build` | dev 設定ありで成功 |
| `npm run test:build` | 6/6 成功。本番への fake backend 混入なし、データ hash と資格情報検査も成功 |
| sync / parity / sm2 / upgrade browser | 44/44 成功、スキップ 0、4.3 分。sync 16、parity 23、sm2 4、upgrade 1 |
| 接続値が空の parity 全件 | 23/23 成功、スキップ 0、3.9 分 |
| 元の F2 snippet | `synced 1` → `synced false`（choice なし） |
| 独立追加検査 | F1 engine 8 + Chromium 8 成功。F2 同じ利用者の 3 ログ union と A→B ガード成功 |
| `npm run test:rls` | 許可された 1 回だけ、dev で 44 成功。prepare は実行していない |
| 公開ファイル | 追跡テキスト 196 ファイルの JWT / SDK key / private key / Google key / GitHub token パターン検出 0。絶対ホームパス guard 2 件成功、追跡ファイルの禁止パス検出 0。`.env.local` は未追跡・ignored |
| `git diff --check` | 成功。変更はこの文書だけ |

一括検査：

```sh
KB_PREVIEW_PORT=4450 KB_BASELINE_PORT=4451 KB_SYNC_TEST_PORT=4452 KB_PARITY_PORT=4453 \
  npx playwright test tests/browser/sync.spec.js tests/browser/parity.spec.js \
  tests/browser/sm2.spec.js tests/browser/upgrade.spec.js --reporter=list
```

接続値を空にした全件検査（`.env.local` はそのまま）：

```sh
VITE_SUPABASE_URL= VITE_SUPABASE_ANON_KEY= \
KB_PREVIEW_PORT=4450 KB_BASELINE_PORT=4451 KB_SYNC_TEST_PORT=4452 KB_PARITY_PORT=4453 \
  npx playwright test tests/browser/parity.spec.js --reporter=list \
  --output=/tmp/kanjibridge-stage4-regate2-noenv
```

RLS の今回の実出力：

```text
RLS: 44 checks passed (dev only). Save this output in the gate report.
```

### 回帰と画面

- **D87**：`src/app/srs/upgrade.js` は main と差分 0。raw 退避・検証・失敗時の復元と起動停止を保持。unit `sync/engine.test.js:273` は archive と flag の読み取りを例外にして、upload されず server 置換でも残ることを確認。browser `sync.spec.js:177`、sm2 4 件、upgrade 1 件も成功。
- **D77 / D84**：`sync/merge.test.js:13`、`:30`、`:41`、`:55` は tombstone 優先、共有 SM-2 と一致する再生、UUID の同時刻順、削除ログの除外を検査。browser の同時オフライン復習と undo が成功。fuzz 本体は main と差分 0。
- **outbox / retry / cursor**：単体の失敗→再読込、送信中の新しい編集、500 行 batch、timestamp 同値境界、backoff、途中書き込み→再適用、容量整理と undo の区別が成功。既存 assertion の削除・緩和は修正差分にない。
- **初回 / アカウント**：初回 4 通り、両側の置換、cancel、A→B、招待外、signed-out の grade/undo と metadata を作らないことが browser で成功。F2 の reload / auth sign-out / 旧 metadata も単体成功。
- **日本語**：375 / 390 / 768 / 1280 px の offline menu 画像を実際に見た。375 px の signed-out と初回選択、390 px の招待外画像も見た。横はみ出し、選択中 nav、menu の画面内位置、keyboard を browser で検査し成功。en/ko は main と差分 0。文言の最終確認はオーナーの Preview で行う。

ローカルで全 `npm test` は実行していません。browser は 1 worker、4450–4453 だけです。資格情報や `.env.local` の内容を表示・変更せず、管理用 key と prod は使っていません。指定外の元の作業ツリーのファイル、禁止された private フォルダーは開いていません。起動したブラウザーは各検査の finally と Playwright により終了。終了後、4450–4453 の LISTEN が 0 件であることも確認しました。

### PR #7 の CI

`gh pr checks 7` と run の実ログを読みました。対象 head は `339afa2`、draft、base `main`。

- [PR #7](https://github.com/hanjejeme2023-oss/kanjibridge-app/pull/7)
- [build-and-test](https://github.com/hanjejeme2023-oss/kanjibridge-app/actions/runs/51008717636)：pass、15 分 50 秒。単体 443、build 6、browser 149 成功 / 67 の既存 D71 スキップ、失敗 0。browser は 14.8 分。
- Cloudflare Pages：pass。

これは実装 head の結果です。この gate 文書だけの commit 後に走る CI と区別します。

### 正確な残りのオーナー作業

**dev の片付け**：prepare は再実行しません。kanjibridge-dev の Authentication → Users で、最初に準備した A/B の 2 UUID、または本人だけが ignored `.env.local` の `KB_RLS_A_EMAIL` / `KB_RLS_B_EMAIL` を見て一致を確認し、その 2 利用者だけ削除します。オーナーの Google 利用者は残します。外部キーの cascade で、その 2 利用者の member/profile/item/review_log（今回追加した検査行も含む）が消えます。全体削除 SQL は不要です。ローカルの `.env.local` から `KB_RLS_` 行だけ消し、dev の `VITE_SUPABASE_` 2 行は残します。値や利用者情報を公開場所へ貼りません。

**Preview と prod**（オーナーだけ）：

1. Preview は dev の 2 接続値を Cloudflare Pages に設定して新しく build。本物の Google ログインで、必要なら dev の自分の members 行を追加し、日本語と初回選択を確認。
2. prod の SQL Editor で `supabase/migrations/202612210001_stage4_sync.sql` を一度だけ実行。
3. Cloudflare Pages の Production に prod の `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` を設定。Preview は dev のまま。
4. 修正 head と gate 文書の CI、今回の PASS を確認して、オーナーが PR #7 を main に merge。base の変更は不要。
5. 本番 build 後、Mac で Google ログイン。prod の SQL Editor の中だけでメールを置きかえ、次の SQL で自分を招待。

```sql
insert into public.members(user_id)
select id from auth.users where email = '<owner e-mail>'
on conflict (user_id) do nothing;
```

6. prod の「Allow new users to sign up」をオフにして再読み込み。両側に記録がある初回だけ、Mac の記録を残すなら「この端末の記録を使う」。サーバーが空なら自動 upload。同じ利用者の再ログインは通常同期へ戻る。
7. Mac 同期後に iPhone でログインし、同じ記録を確認。iPhone をオフラインにして復習→オンライン→「今すぐ同期」。Mac も同期し、枚数と次の復習日を比較。「戻す」の tombstone も両側で確認。

Google OAuth / provider / redirect の基本設定は完了済みで、作り直しは不要です。上の本番実機確認は未実施であり、この PASS は完了を代わりに証明しません。

### 範囲・判断・Next

- 変更は `docs/STAGE4_GATE.md` への追記だけ。HANDOFF / DECISIONS / 実装 / テストは変更しないという今回の指示を優先。
- 見えない検査の選択：元と同じ ID の独立 engine / Chromium 検査、接続値の 2 条件を別々に全件検査。製品の判断はなし。
- オーナーへの質問：なし。
- 開始：2026-12-22 19:14 JST、検査終了 19:24 JST。検査と文書作成は約 10 分（commit / push は別）。当初見積もりは 35–45 分。
- Next: オーナー — dev のテスト利用者を片付け、Preview の Google 確認と prod の準備・merge・Mac/iPhone 受け入れ検査。PR は draft のまま。
