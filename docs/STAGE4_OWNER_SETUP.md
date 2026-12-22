# Stage 4：オーナーの設定（完了）

**バックアップ追加（D93–D103）：** Stage 4 の設定は下の記録どおり完了済みです。今回の追加 SQL はまだ適用していません。新しい `test:rls` には `supabase/migrations/202612220001_backup_generation.sql` も必要です。既存の Stage 4 migration は再実行しません。適用順と旧タブの再読みこみは [BACKUP.md](BACKUP.md) を見てください。エージェントは今回、外部サービスを操作していません。


**2026-12-22：設定は完了しました（オーナーの報告）。** Stage 3.3（PR #6）と Stage 4（PR #7）は本番で動いています。本番の migration は適用済み、members はオーナーだけ、新規登録は OFF です。Cloudflare Production は prod、Preview は dev の値です。dev のテスト利用者も片付け済みです。

次はカードが勝手に戻る不具合を直し、その後バックアップの書き出し、例文の翻訳の強調表示へ進みます。以下は実行時の手順・記録として残します。未完了の設定一覧ではありません。エージェントは今回、外部サービスを操作していません。

## 完了した設定の手順（履歴）

2026-12-22。Google と Supabase の基本設定は、仕様 §2 のとおり終わっています。
ここには、まだ必要な作業だけを書きます。設定画面の操作と SQL の実行は、オーナーが行います。

D87 により、古い FSRS のテスト記録は端末の中だけに退避します。同期には使いません。すでに SM-2 の記録がある場合は、その記録を保ちます。

## 1. dev の接続情報を入れる

現在の Stage 4 worktree は準備済みです。値の表示や作り直しは不要です。以下は、新しい環境を作るときの手順です。

Stage 4 の worktree で、`.env.local` を作ります。値は **dev** プロジェクトの画面からコピーします。

```dotenv
VITE_SUPABASE_URL=<dev の Project URL>
VITE_SUPABASE_ANON_KEY=<dev の anon key>
```

このファイルは Git の対象外です。チャットや PR に貼らないでください。
テスト用のパスワードも、後のコマンドがこのファイルだけに保存します。
Node は `.nvmrc` のバージョンを使います。

## 2. dev に SQL を入れる

**2026-12-22：dev で実行済みです。もう一度実行しません。**

Supabase の **kanjibridge-dev** を開きます。SQL Editor で、次のファイルの内容を全部実行します。

`supabase/migrations/202612210001_stage4_sync.sql`

この SQL は、一つのトランザクションです。同じプロジェクトでは一度だけ実行します。
4 個のテーブル、RLS、サーバー時刻、復習ログの変更制限を作ります。

## 3. dev の RLS テスト

**2026-12-22：dev で prepare の SQL と RLS テストが終わりました。44 件成功です。**
オーナーの実行結果を gate でも再確認しました（`docs/STAGE4_GATE.md`）。今回の修正では再実行していません。
準備済みのテスト利用者と `KB_RLS_` 行の片付けは、オーナーが行います。今は prepare を再実行しません。

以下は、将来 RLS をもう一度検査するときの手順です。接続情報と、上の SQL が必要です。
GitHub CI では実行しません。本物の Google ログインも、このテストには不要です。

Stage 4 の worktree で実行します。

```sh
npm run test:rls -- --prepare
```

このコマンドは anon key でテスト利用者 A と B を作ります。パスワードは表示しません。
作成後、実際の UUID が入った SQL を **4 行**表示します。
その 4 行を、**dev の SQL Editor** で実行します。形は次のとおりです。
`<A の UUID>` などを手で考えず、表示された行をそのまま使います。

```sql
insert into public.members(user_id) values ('<A の UUID>') on conflict do nothing;
insert into public.profiles(user_id) values ('<B の UUID>') on conflict do nothing;
insert into public.items(user_id,kind,item_id,value) values ('<B の UUID>','rls_fixture','b','true'::jsonb) on conflict do nothing;
insert into public.review_logs(user_id,log_id,card_key,reviewed_at,payload) values ('<B の UUID>','<表示されたログ UUID>','rls:zh:r',now(),'[0,0,3,0,-600,0,0,0]'::jsonb);
```

A だけを `members` に入れます。B は入れません。B のデータは、他人の実在する行を読めないことの確認に使います。

```sh
npm run test:rls
```

成功した件数が表示されます。その出力だけを gate の記録に残します。
他人の行、招待のない利用者、ログの変更・削除・復活、サーバー時刻を確認します。
テスト後は、オーナーが準備コマンドの表示で確認した **2 個のテスト利用者 A/B だけ**を dev の Authentication → Users で削除します。
関連するテスト行も消えます。オーナーの Google 利用者は消しません。`.env.local` の `KB_RLS_` で始まる行もオーナーが削除し、dev の `VITE_SUPABASE_` 2 行は残します。
準備コマンドは二度続けて実行しないでください。途中で失敗した場合は、dev のテスト利用者を確認してから再開します。

## 4. Preview の接続先と、自分の招待

Cloudflare Pages の Preview 用に、次の二つを設定します。値は **dev** です。

```dotenv
VITE_SUPABASE_URL=<dev の Project URL>
VITE_SUPABASE_ANON_KEY=<dev の anon key>
```

環境変数はビルド時に入ります。設定後、新しい Preview をビルドします。
Preview で最初に Google ログインすると、招待の案内が出ます。
dev の SQL Editor で、次を実行します。メールアドレスは SQL Editor の中だけで置きかえます。

```sql
insert into public.members(user_id)
select id from auth.users where email = '<owner e-mail>'
on conflict (user_id) do nothing;
```

Preview を再読み込みします。初回に両方の記録がある場合は、使う方を選びます。
「キャンセル」を押すと、ログインしたまま同期を止めます。上の「同期する記録を選ぶ」から選び直せます。

## 5. prod の準備（オーナーだけ）

PR #6 はマージ済み、PR #7 の base はすでに `main`、draft です。Stage 4 の修正後の再 gate が PASS し、本番へ進めると決めた後に行います。

1. **kanjibridge-prod** の SQL Editor で、同じ migration ファイルを一度実行します。
2. Cloudflare Pages の **Production** 用に、二つの `VITE_SUPABASE_` 環境変数を設定します。値は **prod** です。
3. PR #7 の修正後の CI と再 gate を確認し、オーナーが `main` に入れます。base の変更は不要です。
4. 本番ビルドが終わったら、Mac で最初に Google ログインします。
5. **prod** の SQL Editor で、上と同じ `insert into public.members ...` の 3 行を、自分のメールアドレスで実行します。
6. Supabase の **prod** で「Allow new users to sign up」をオフにします。
7. 本番を再読み込みします。初回に両側に記録がある場合、Mac の記録を使うなら「この端末の記録を使う」を選びます。サーバーが空なら自動アップロードです。同じ利用者の再ログインは通常同期へ戻ります。

Google OAuth、Email provider、redirect URL の設定は、仕様 §2 で完了済みです。ここで作り直す必要はありません。

## 6. Mac と iPhone で最後の確認

Mac の記録を同期した後、iPhone でログインします。新しいブラウザーならサーバーの記録を読み込みます。
iPhone をオフラインにして復習し、オンラインへ戻して「今すぐ同期」を押します。
Mac でも同期し、枚数と次の復習日が同じか確認します。「戻す」も一度確認します。
この本番確認は、オーナーが行います。エージェントは実行しません。

## ローカル確認の記録

実装は fake backend で確認しました。dev の実 RLS は 2026-12-22 に 44 件成功しています。本物の Google ログイン・Mac/iPhone の最後の確認は、引き続きオーナーが行います。
開発用のブラウザーテストは `KB_PREVIEW_PORT=4410 KB_BASELINE_PORT=4411 KB_SYNC_TEST_PORT=4412 KB_PARITY_PORT=4413` を使いました。
`npm test` 全体はローカルで実行していません。

parity は `npm run build:parity-test` の専用ビルドを使います。接続値を空に固定するため、`.env.local` の有無で比較条件は変わりません。通常の build と sync-test は別です。
