# Stage 3.3 ゲートレビュー

> 2026-12-21 builder note: this is the historical gate for `a689074`. D87 supersedes the FSRS conversion remedies and preview migration instructions below. The fixed branch requires a fresh independent gate; this report is not a PASS for the fixes.

判定: **FAIL — マージ前に BLOCKER 2件を直す必要があります。**

2026-12-21、Codex の独立した新規セッションで確認しました。対象は `stage3-3` の `a689074`（PR #6）です。開始時の fetch / switch / pull は成功し、作業ツリーは空でした。参照のスケジューラー・そのテスト・X7 レポートだけを読み、参照側には書き込んでいません。非公開フォルダー、本番の保存データ、Stage 4 の作業場所には触れていません。

アプリ、テスト、文字列は変更していません。この報告書だけを追加します。今回の依頼の制限に従い、HANDOFF / CHANGELOG は更新しません。

## a–k の確認

| 項目 | 判定 | 確認した証拠 |
|---|---|---|
| a. 間隔計算 | PASS | `src/srs/sm2.js:169` の最初の Hard は 330秒、次のステップでは同じステップを繰り返す。卒業・学習中の Easy は `:228` / `:241`、復習の遅れ・前より1日以上の条件は `:190`、失敗時の間隔・ease は `:224` / `:280`、再学習は `:329`、倍率と上限は `:178`。参照との62,208入力比較でカード状態・予告間隔の差は0件。全 Good は、ゆらぎなしで1→3→8→20日。下の比較条件も参照。 |
| b. 決定的なゆらぎ D84 | PASS | `src/srs/sm2.js:56` / `:79` / `:101` / `:152`。種はカードキーと回答回数。参照との12,600入力で種・ゆらぎの差は0件。境界 2.49 / 2.5 / 7 / 20日、最小・最大制限も確認。学習の追加時間は `:153` で25%・最大300秒。 |
| c. 移行 D86 | **FAIL** | コピーを先に保存する `src/app/srs/upgrade.js:11`、版を最後に保存する `:71` は確認。6か所の保存失敗からの再実行は成功し、通常の2回目実行は新しい undo も消さない。非カード12キーはそのまま。ただし履歴が一部だけあるカードは進捗を失う（B1）。移行失敗後も回答できる（B2）。履歴なしの通常日付は保持するが、不正な期限の補修が足りない（S1）。 |
| d. FSRS の除去 / owner | PASS | `src`、`package.json`、lockfile に ts-fsrs の import・依存なし。日本語の表示に R / S / retention の説明なし。英韓カタログは変更なし。互換用の `kb_fsrs_*` と legacy の名前は残る。`src/app/owner/panel.js:23` / `:85` は SM-2 の間隔・ease を表示。`tests/browser/nav-owner.spec.js:83` 以降の owner 表示・検索・JSON ダウンロード確認も成功。 |
| e. D83 | PASS | 習得は `src/app/srs/scheduler.js:50` の21日以上。聴き取り誕生は `:26` の7日以上で、既存の born とカードを確認するため1回だけ。Off の間は生まず、On に戻したあとの回答で生む従来の D43 を保持（`tests/unit/srs/listening.test.js:51` / `:80`）。期限順と日ごとの安定した並びは `src/app/srs/queue.js:53` / `:60`。言語別の上限は `:79`、新規枠は `src/app/srs/today.js:66`。04:00 は `src/app/srs/day.js:2` / `:9`。独立した12確認も成功。 |
| f. 設定 D80 | PASS | §4 の20入力（言語別新規数を別々に数える）と固定の「印だけ」説明を確認。`src/app/views/deck-options.js:9` / `:53`、`src/app/srs/config.js:54`。20項目すべてを変更して保存し、別ページで読み直して一致。14種類の不正入力は保存されない。初期値復帰も保存される。375px でダイアログ内に横のはみ出しなし、折り返したラベルも読める。既存ブラウザテストでは390px / Together の配置も成功。ラベルは下表。 |
| g. リーチ D81 | PASS | `src/srs/sm2.js:219` / `:282` は復習中の8回目の失敗で印を付け、停止しない。再学習中の失敗は lapses を増やさない。印は `:458` / `:477` で保持。カードの表示は `src/app/views/cards.js:178`、設定の枚数は `src/app/views/deck-options.js:49`。`tests/browser/sm2.spec.js:45` の8回失敗・印・設定1枚の確認が成功。 |
| h. Undo | PASS | `src/app/srs/undo.js:111` は前後の配列と8要素のログを保存、`:159` は前の配列を戻してログを削除する。unit の失敗・聴き取り誕生・42回連続 undo、ブラウザの再読込・Learn 共通履歴・04:00境界が成功。⌘Z 条件は `src/app/keyboard.js:13` のまま（このファイルに差分なし）。 |
| i. Revlog D85 | PASS（注記あり） | `src/app/srs/store.js:203` / `:232` は `[id(ms), key index, button, duration(ms), ivl, lastIvl, ease, type]`。キーは `kb_revkeys` で解決。id の衝突を避け、古い秒・4要素行は `:208` で変換する。移行の grade 0 は削除せず保持する。早めの復習は参照の type 3 に対して type 1。D85 の0/1/2という仕様に合い、間隔計算は同一。将来 Anki とログを交換する際は区別が失われている点に注意。 |
| j. 公開リポジトリ / 文書 | **FAIL（SHOULD-FIX）** | 追加1,991行を検索。参照の非公開データ・非公開ファイルへの import・秘密値の既知パターンは見つからない。ただし spec に個人のホームパスが2行残る（S2）。D79–D86 は `docs/DECISIONS.md:89`、エンジン変更は `PROMPT.md:41`、旧仕様の注記は `docs/STAGE3_SPEC.md:58` / `:247`、Stage 4 v2 は `docs/STAGE4_SPEC.md:1` / `:101`。HANDOFF / CHANGELOG のビルダー更新も確認。 |
| k. 本番のバックアップ → preview | 手動なら可能 / アプリ内の往復機能はない | `src/app/owner/panel.js:108` の出力は `src/app/srs/store.js:303` の履歴・キー・legacy のみ。現在のカード、設定、既知・スキップ・他の練習進捗は全部入りではない。読み込みボタンもない。owner 出力を完全なバックアップとは呼べない。下に全 `kb_` キーを保存・復元する手順を記載。合成13キーの往復、余分な preview 版フラグの除去、無関係キーの保持をローカル Chromium で確認。本物の記録・実機 Safari は未確認。 |

## 問題と直し方

### B1 — BLOCKER: 履歴が一部だけ残ると、学習済みカードが新規から計算される

場所: `src/app/srs/upgrade.js:19` / `:30` / `:48`。履歴のないカードだけに旧状態からの補完を使い、1件でも評価があると必ず空のカードから再生します。

再現した入力は、旧 Review カード `[29967540,30,5.5,2,100,3,0,29924340]`、キー `a:vi:r`、2026-11 の残存ログ `[[1000000,0,3,10]]`。ゆらぎなしの移行後は `[29908196.666666668,0,0,1,1,0,1,29908186.666666668]` でした。100回答・3失敗の復習カードが、1回答・0失敗の学習カードになります。期限も12月24日から11月の過去へ戻ります。legacy コピーは残りますが、実際に使う進捗は失われています。

古い月を削る正規の処理は `src/app/srs/store.js:332` にあります。また v2 インポートの grade 0 のあとに Good が1件あるケースでも同じ巻き戻りを再現しました。grade 0 は `upgrade.js:29` で再生対象外になるため、インポート時の状態が計算の出発点になりません。

直し方（1行）: **履歴が完全かを判別し、不完全・grade 0 始まりのカードは旧状態を保つ補完経路を使って、残ったログも保持する。**

### B2 — BLOCKER: 移行に失敗しても、旧 FSRS 配列へ SM-2 の回答を書ける

場所: `src/app/views/cards.js:397` / `:343`、`src/app/srs/upgrade.js:15` / `:67`、`src/app/srs/scheduler.js:23`。

`kb_legacyFsrs` の保存だけを QuotaExceededError にした独立ブラウザ確認で、版フラグがないまま通常のカード画面が表示されました。「答えを見る」→「OK」で回答でき、旧配列の difficulty `5.5` が ease として読まれます。書き戻しは間隔34日・ease `6`（0.6%）でした。通常の250%初期値や130%下限を守った移行後の状態ではありません。途中の言語保存で止まる場合は、新旧の配列が混ざる可能性もあります。

保存失敗後、何も学習せず再実行すれば同じ結果に戻ることは確認しました。それだけでは、画面を使い続けられる現在の失敗経路の安全性を満たしません。

直し方（1行）: **移行の版確定までカードの読取り・回答・undo を開始せず、失敗時は旧データを保ったまま再試行できるようにする。**

### S1 — SHOULD-FIX: 履歴なしの不正な期限を1970年のまま残す

場所: `src/app/srs/upgrade.js:49` / `:51`、`src/app/srs/store.js:65`、`src/srs/sm2.js:402`。

通常の due / last の差から間隔を推定し、due・last・回答数を保つ方針は妥当です。たとえば B1 と同じ旧カードでログが0件なら、期限はそのまま、間隔30日・ease2500・回答100回・失敗3回になりました。

ただし旧配列 `[0,30,5,2,100,3,0,29900000]` は移行後も due=0、間隔1日です。2026-12-21の Good を入れると「大きな遅れ」と計算し、次は26,013日、2098年の期限になりました。壊れた期限を0に補修する既存の読取り規則からもこの入力が生じます。

直し方（1行）: **0・補修済み・last より前などの不正な期限を移行時点の「今日」に補修し、旧状態の進捗から妥当な間隔を保持する。**

### S2 — SHOULD-FIX: 公開文書に個人のホームパスが残る

場所: `docs/STAGE3_3_SPEC.md:13` / `:14`、検出漏れは `tests/unit/public-repo.test.js:10`。

spec の2行に実名のホームディレクトリが入っています。既存の検査は Unix パスの直前のバッククォートを認めていないため、Markdown のコード表記を見逃します。内容はここに再掲しません。秘密値や参照側の非公開コンテンツがコピーされた証拠は見つかりませんでした。

直し方（1行）: **パスを `<home>/Projects/…` にし、公開リポジトリ検査にバッククォート付き Unix パスの例を加える。**

NIT: なし。

## 実行結果と比較方法

| 実行 | 結果 |
|---|---|
| `npm run test:unit` | 28ファイル、319件成功、失敗0 |
| `npm run build` | 成功 |
| `npm run test:build` | 5件成功、失敗0 |
| Stage 3.3 関連ブラウザ5 spec | 59件成功、16件スキップ（凍結中の英語・韓国語）、失敗0、約1.9分 |
| 参照との同一入力 | 62,208件、カード状態の差0・予告の差0。ログの type の差5,184件はすべて早めの復習の3→1のみ |
| 参照とのゆらぎ比較 | 12,600件、種・結果の差0 |
| 独立した移行の保存失敗 / 再試行 | 6か所すべて、学習を挟まない再試行は正常完了と同じ保存結果 |
| 非カードデータ保持 / 再実行 | 12キー一致、新 SM-2 undo の保持も確認 |
| 独立した設定ブラウザ確認 | 20入力の保存・再読取り、14種類の不正入力拒否、初期値復帰が成功 |
| 独立した queue / 日付 / 習得 / 誕生確認 | 12確認成功 |
| 手動の全キー保存 / 復元 | 合成13キーが完全一致。無関係キー保持、余分な preview キー・版フラグ除去も成功 |
| 掲載した書き出し・読み込みコード2本 | ローカルの模擬 origin で、リンクからのJSON保存・ファイル選択・復元後検証が成功。実機 Safari は未確認 |
| 報告書追加後の公開リポジトリ検査 | 既存の2件を再実行して成功（319件に含まれるテスト） |
| PR #6 `gh pr checks 6` | アプリ対象 `a689074` は `build-and-test` 成功（15分27秒）、Cloudflare Pages 成功。報告書だけの初回push後は新しいCIの実行中も確認 |

ブラウザ実行:

```sh
KB_PREVIEW_PORT=4450 KB_BASELINE_PORT=4451 npx playwright test \
  tests/browser/sm2.spec.js tests/browser/cards.spec.js \
  tests/browser/undo.spec.js tests/browser/nav-owner.spec.js \
  tests/browser/odd-storage.spec.js --workers=1
```

`npm test` 全体は実行していません。独自の確認スクリプトはリポジトリ外に置きました。追加確認には4452を使用し、開始したブラウザ・サーバーはすべて終了しました。

参照 `xmas/src/sched/sm2.ts` は Node の型除去でメモリー内の JS にし、日付モジュールの import だけをアプリの日付関数へ接続しました。参照の設定読込みやビルドは実行していません。この比較はスケジューラー本体の移植を確認するもので、参照側の日付モジュール全体を検証するものではありません。

比較の直積は、8設定 × 4状態 × 9間隔（1,2,3,7,10,20,21,100,36500）× 6遅れ（-10,-1,0,1,7,30）× 3 ease（1300,2500,3100）× 3時刻（03:55,04:55,10:55、日本時間）× 4評価。設定は初期値、ゆらぎなし、1ステップ、空ステップ、新間隔50%・最短3日、倍率0.5・上限30日、Hard倍率1・全体倍率1.5、日をまたぐステップです。参照は初期値の ease 変化なので、追加の編集可能な ease 設定はアプリ単独の保存・機能確認で調べました。

Anki の式・範囲は公式の [review.rs](https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/review.rs)、[steps.rs](https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/steps.rs)、[learning.rs](https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/learning.rs)、[relearning.rs](https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/relearning.rs)、[fuzz.rs](https://github.com/ankitects/anki/blob/main/rslib/src/scheduler/states/fuzz.rs) と照合しました。参照とアプリに共通する独自の種は、Anki 本体と同じ乱数列を約束するものではありません（D84）。

## オーナー用: 設定に出るラベル

開くボタンは「復習の設定」、見出しは「復習の設定（Anki と同じ）」です。出典: `src/i18n/ja.json:2`。

| ラベル | 初期値 |
|---|---|
| 1日の新しいカード（中国語） | 10（既存の値があれば保持） |
| 1日の新しいカード（ベトナム語） | 10（既存の値があれば保持） |
| 1日の復習上限（各言語・枚） | 200 |
| 学習ステップ | 1m 10m |
| 卒業後の間隔（日） | 1 |
| 「簡単」で卒業した後の間隔（日） | 4 |
| 再学習ステップ | 10m |
| 間違えた後の最短間隔（日） | 1 |
| 間違えた後に残す間隔（%） | 0 |
| 最初の易しさ（%） | 250 |
| 「簡単」のボーナス（%） | 130 |
| 復習間隔の倍率（%） | 100 |
| 「難しい」の間隔倍率（%） | 120 |
| 最長の復習間隔（日） | 36500 |
| 「もう一回」での易しさの変化（%） | -20 |
| 「難しい」での易しさの変化（%） | -15 |
| 「簡単」での易しさの変化（%） | 15 |
| 易しさの下限（%） | 130 |
| リーチになる間違いの回数 | 8 |
| 1日の開始時刻（0〜23時） | 4 |

説明は「リーチは N 枚です。印だけを付け、復習は続けます。」。操作は「初期設定に戻す」「閉じる」「保存する」。ステップの説明は「m は分、h は時間、d は日」です。

## オーナー用: バックアップと preview への読み込み

### 今ある出力ボタン

1. 実際に勉強している端末・ブラウザーで、本番の `/app/#owner` を開く。
2. 「Storage and log」の「Export the review log (JSON)」を押す。
3. `kb-review-log.json` を保存する。

これは履歴の控えです。**全進捗のバックアップではなく、アプリ内にこの JSON の読み込みボタンもありません。** 本番 main の実装も同じ制限です。Stage 3.3 の出力には legacy が増えましたが、現在の全状態を復元できる形式にはなっていません。

### 全進捗の控えを作る手動手順（本番の記録がある iPhone Safari）

必ず本物の記録がある同じ端末・同じブラウザーで行います。別ブラウザーの本番サイトには、その記録はありません。下の書き出しは本番の保存値を変更しません。今回、レビュー担当は本番で実行していません。

オーナーの回答で、本番の記録は iPhone Safari と確認しました。Mac 上の本番ページを開くだけでは、その記録を取得できません。

1. iPhone の、いつも勉強している Safari で `https://kanjibridge.app/app/` を開いたままにする。
2. iPhone の「設定」で「Safari」を検索して開き、「詳細」→「Webインスペクタ」をオンにする。
3. Mac の Safari で「Safari」→「設定」→「詳細」→「ウェブデベロッパ用の機能を表示」をオンにする。
4. iPhone を Mac にケーブルでつなぐ。自分の Mac を信頼する確認が出たら、オーナーが確認する。
5. Mac Safari の「開発」→接続した iPhone →`kanjibridge.app` の学習ページを選ぶ。開いた Web インスペクタの「コンソール」を選ぶ。ホーム画面のアプリを使っている場合は、その実際に勉強するページを選ぶ。
6. この iPhone ページのコンソールに下の書き出しコードを貼り、Enter を押す。
7. iPhone のページ上部に出る「学習記録をJSONで保存」をタップする。確認が出たら「ダウンロード」を押す。
8. iPhone の「ファイル」→「ブラウズ」→「iCloud Drive」または「このiPhone内」→「ダウンロード」で `kanjibridge-progress.json` を確認する。保存先を変更している場合はそのフォルダーを見る。Safari のダウンロードボタンからも開ける。
9. JSON を長押し→「共有」→「AirDrop」で自分の Mac に渡す。すでに自分の iCloud Drive で Mac と共有している場合は、Mac の Finder から同じファイルを開いてもよい。公開の PR やチャットへ中身を貼らない。

接続・検査は [WebKit の説明](https://webkit.org/web-inspector/enabling-web-inspector/)、Mac の項目名は [Apple の説明](https://support.apple.com/ja-jp/guide/safari/sfri20948/mac)、ファイルの場所は [Apple のダウンロード説明](https://support.apple.com/ja-jp/102440) に基づきます。実機 Safari のファイル保存・受渡しは未確認です。

```js
(() => {
  if (location.origin !== 'https://kanjibridge.app') {
    throw new Error('本番の学習ページで実行してください');
  }
  const storage = Object.fromEntries(Object.keys(localStorage)
    .filter(k => k.startsWith('kb_')).sort()
    .map(k => [k, localStorage.getItem(k)]));
  const backup = {
    format: 'kanjibridge-local-backup', version: 1,
    origin: location.origin, createdAt: new Date().toISOString(), storage
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)],
    { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'kanjibridge-progress.json';
  a.textContent = '学習記録をJSONで保存';
  a.style.cssText = 'position:fixed;top:10px;left:10px;z-index:99999;background:white;color:black;padding:16px';
  a.onclick = () => setTimeout(() => {
    a.remove(); URL.revokeObjectURL(url);
  }, 10000);
  document.body.append(a);
})();
```

### 保存した記録を preview へ読み込む（修正後に行う）

**B1 / B2 を直してから、本物の記録で移行を試してください。** 以下は preview の練習記録を置き換えます。本番には書きません。手動復元のデータ部分はローカルの合成データで検証しましたが、実機のファイル選択・保存先はオーナーの確認が必要です。

1. Mac の Chrome で `https://stage3-3.kanjibridge-app.pages.dev/app/` を開く（レビュー時に HTTP 200 を確認）。本番の記録は前の手順で iPhone から取り出した JSON を使う。
2. `⌘⌥J` →「Console」を開く。
3. 下の読み込みコードを貼り、Enter を押す。
4. ページ上部に出るファイル選択で、先ほどの `kanjibridge-progress.json` を選ぶ。
5. 「読み込みました。ページを再読み込みしてください」が出たら OK を押し、`⌘R`。この再読込みで移行が走る。
6. カード数・習得数・既知リスト・設定・聴き取りの有無を本番と比較する。移行前と方式が変わるため習得数の変化だけでは故障と断定しない。問題があれば本番はそのまま、JSON を保持する。

```js
(() => {
  const preview = 'https://stage3-3.kanjibridge-app.pages.dev';
  if (location.origin !== preview) {
    throw new Error('Stage 3.3 の preview だけで実行できます');
  }
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.json,application/json';
  input.style.cssText = 'position:fixed;top:10px;left:10px;z-index:99999;background:white;color:black;padding:16px;max-width:90vw';
  input.onchange = async () => {
    if (!input.files.length) return;
    try {
      const b = JSON.parse(await input.files[0].text());
      if (location.origin !== preview ||
          b.format !== 'kanjibridge-local-backup' || b.version !== 1 ||
          b.origin !== 'https://kanjibridge.app' || !b.storage ||
          typeof b.storage !== 'object' || Array.isArray(b.storage)) {
        throw new Error('バックアップの形式が違います');
      }
      const rows = Object.entries(b.storage);
      if (!rows.length || !rows.every(([k, v]) =>
          k.startsWith('kb_') && typeof v === 'string')) {
        throw new Error('保存データの形式が違います');
      }
      for (const k of Object.keys(localStorage)) {
        if (k.startsWith('kb_')) localStorage.removeItem(k);
      }
      for (const [k, v] of rows) localStorage.setItem(k, v);
      if (Object.keys(localStorage).filter(k => k.startsWith('kb_')).length !== rows.length ||
          !rows.every(([k, v]) => localStorage.getItem(k) === v)) {
        throw new Error('保存の確認に失敗しました');
      }
      input.remove();
      alert('読み込みました。ページを再読み込みしてください');
    } catch (e) {
      alert('読み込み失敗。再読み込みせず、元の JSON を保持してください: ' + e.message);
    }
  };
  document.body.append(input);
})();
```

preview を先に開くと空の `kb_sm2_version` が作られます。復元前に preview の `kb_` キーを除去するのは、その版フラグが本番データの移行を飛ばすのを防ぐためです。削除は上の完全一致した preview origin だけに限定しています。保存容量が足りない場合の復元は自動ロールバックしません。元の JSON を残して、preview への復元を再試行します。

iPhone 上の preview でも試す場合は、iPhone Safari で preview を開き、Mac Safari の「開発」でその preview ページを選び直して、同じ読み込みコードを実行します。ファイル選択は iPhone 側で行います。この実機操作は未確認です。

## 引き継ぎ

判断: 製品仕様は変更していません。参照の TypeScript はリポジトリ外で型を除去して比較し、本物の学習記録の代わりに合成データを使いました。

オーナーへの仕様上の質問: なし。本番記録は iPhone Safari という回答を受け、iPhone からの書き出し → Mac の preview での確認を具体的な手順にしました。

所要時間: 約22分。開始17:28 JST。計算・保存の独立確認と対象ブラウザ確認はローカルで完了しました。

Next: Codex builder — B1 / B2 と S1 / S2 を修正し、再現入力を回帰テストに追加。その後、新規セッションでゲートを再実行し、オーナーがバックアップ・preview 確認をしてからマージする。

## Re-gate — 2026-12-21

判定: **FAIL — D87 のアーカイブ対象の判定に SHOULD-FIX 1件が残ります。BLOCKER 0件、NIT 0件。**

独立した Codex gate セッションで `9998f7b` を確認しました。fetch / switch / pull 成功、ブランチは `stage3-3`、開始時の作業ツリーは空でした。比較元は初回ゲートの `a689074` です。D87 が D86 に優先します。アプリ・テスト・文字列・HANDOFF・CHANGELOG は変更せず、この節だけを追加しました。Stage 4 の別チェックアウト、参照リポジトリ、非公開フォルダー、本番には触れていません。

### R1 — SHOULD-FIX: 部分的な旧ストアを未アーカイブのまま完了にする

場所: `src/app/srs/upgrade.js:15` / `:16` / `:31` / `:36` / `:49`。完了後の早期 return は `:26`。元の値を次の回答で上書きする経路は `src/app/srs/store.js:103` / `:139` です。

版がないとき、旧カード・履歴・日別情報などの一部に「JSON として読める、空でないオブジェクト」がある場合だけ FSRS と判定しています。壊れたカード JSON だけのストアや、カードが空で他の練習進捗だけ残るストアでは `fsrs = false` になります。他の練習キーはアーカイブ対象リストにはありますが、検出条件にはありません。

次の生の保存値（SM-2 版・完了フラグなし）で、Node と実際の Chromium の両方から再現しました。

```js
{
  kb_fsrs_vi: '{broken',
  kb_ffcard: '{"old":{"ok":2}}',
  kb_read: '["old"]'
}
```

結果:

1. 起動は成功扱い。`kb_archive_fsrs` は作られず、`kb_sm2_version` と `kb_fsrs_archive_version` は両方 `1` になる。
2. 旧 `kb_ffcard` / `kb_read` は消えずにライブの進捗として残る。
3. 「答えを見る」→「OK」で `kb_fsrs_vi` の元の生文字列が新しい SM-2 カードで上書きされる。元の控えはない。
4. 再読み込みしても完了フラグで処理を飛ばし、アーカイブは作られない。

別入力 `{ kb_fsrs_vi: '{}', kb_ffcard: '{"a":{"ok":2}}' }`、練習進捗のみの入力でも、未アーカイブ・未リセットのまま完了しました。通常の FSRS ストア全体のアーカイブは成功しており、この指摘は部分的なストアについてです。D87 の「旧学習値を正確な生の値で保管してから再開始」を満たしません。既存テスト `tests/unit/srs/upgrade.test.js:32` は正常な旧カード等と壊れた undo を一緒に入れるため、この検出漏れを捉えません。`tests/browser/cards.spec.js:375` の壊れた保存値テストも、元の生の値のアーカイブは検査しません。

修正の方向: **JSON の読取り成功や一部の学習キーの中身だけで未移行を空ストアと判断しない。v2-only の扱いを保ちつつ、部分的・不正な旧ストアも生の値を保管してから完了し、上記入力を回帰テストにする。** このゲートではコードを変更していません。

### 依頼項目の確認

| 項目 | 結果・証拠 |
|---|---|
| D87: 形式・版による判定 | 通常ケース PASS。`src/app/srs/upgrade.js:27` は `kb_sm2_version = 1` で SM-2 と判定し、歴史的なカードキー名では消さない。ただし部分ストアの検出は R1。 |
| 先に保管・時刻・検証 | 通常ケース PASS。`:43` で `{ format, version, createdAt, values }` を作り、`:47` より先に書く。`src/app/storage.js:16` / `:20` で書込み直後に生文字列の完全一致を検査。旧20キー（不正JSONも含む）の完全保存を独立確認。 |
| 設定・キー名・再実行 | PASS。`upgrade.js:9` の削除対象に設定は含まれない。新規数・復習上限・listening・autoplay・mute・target・例文表示・pairs方向・言語設定・無関係キーの生文字列を保持。再実行で全保存値一致。SM-2版ありではカード・履歴・日別・undoを保持し、legacyだけがあればそれだけを保管（既存unitも実行）。ライブキー名の変更なし。 |
| アーカイブの隔離 | PASS。`src/app/srs/store.js:295` の出力にarchive/legacyなし、`:318` で容量ガードから除外、`src/app/srs/reset.js:9` の削除対象外。独立確認で再起動・容量計算・ログ出力・replay・回答・Reset中のarchive読取りは0回、保存値不変。現ブランチに通信同期の実装はなく、archiveを送る経路もない。将来のStage 4の実装は今回の確認対象外。 |
| 失敗時 | PASS。`src/app/main.js:23` は失敗時に初期化・イベント登録前に停止し、`:27` でD87の日本語文を表示。`src/app/srs/scheduler.js:13` / `:19`、`src/app/srs/undo.js:129` / `:137` / `:189` が操作を止める。`storage.js:26` で生の値を復元。独立49ケースで全保存値不変・回答/preview/undo拒否・失敗解除後の再試行成功。ブラウザでも保存失敗→Space/3で変更なし→再読み込み成功。 |
| 旧B1・S1 | 解消。`upgrade.js` からFSRS状態変換、日付からの間隔推定、旧ログ変換が削除された。初回ゲートの100回答カード・due=0カードを含む旧値は生のまま保管し、ライブは空になる。SM-2として再計算しない。 |
| 旧B2 | 解消。失敗時に起動と回答を止める上記経路を独立確認。R1は成功扱いの検出漏れであり、旧B2の継続ではない。 |
| S2・公開パス | PASS。全trackedファイル（バイナリも含む）を生バイト検索し、Unixの個人ホーム接頭辞は0件。`tests/unit/public-repo.test.js:21` はpublic配下・自身を含む全trackedテキストを検査し、`:10` はMarkdown・引用・Windows形式の検出を確認。2件成功。 |
| 設定・リーチ・undo・D83 | PASS。`sm2.spec.js` の375px設定編集/保存/再読込/初期化・リーチ表示、`cards.spec.js` の言語別上限/聴き取り/日付、`undo.spec.js` の共通履歴/再読込/誕生取り消し/04:00を再実行。unitでもリーチ8回・21日習得・7日誕生1回・期限順/安定した同期限順・日別上限を確認。 |

### `a689074` からの差分（計算・ゆらぎ・revlog・再生）

次のコマンドは差分0、終了コード0でした。

```sh
git diff --exit-code a689074 9998f7b -- \
  src/srs/sm2.js src/app/srs/queue.js src/app/srs/day.js \
  src/app/srs/config.js src/app/views/deck-options.js src/app/keyboard.js
```

純粋なSM-2スケジューラーとD84のseed/fuzzは同一blob `2f40a3964243afaa47b42eb00853809f21449331` です。D83のqueue/日付、設定UIのコードも同一です。スケジューラー接続部の差分はD87の停止確認3行だけです。

```diff
--- a689074:src/app/srs/scheduler.js
+++ 9998f7b:src/app/srs/scheduler.js
@@
+import { assertStudyReady } from './upgrade.js';
@@ export function loadCard(key, now) {
+  assertStudyReady();
@@ export function grade(key, rating, { now, duration = 0 } = {}) {
+  assertStudyReady();
```

`src/app/srs/store.js` の差分は、`KEYS.legacyFsrs` と旧4要素行の `convertRow()` の削除、`readLog()` のlegacy出力削除、`kbSize()` のarchive除外だけです。D85の `revRow()` / `appendLogEntry()` / `appendLogBatch()` は比較元とバイト一致。行は引き続き `[id(ms), key index, rating, duration(ms), ivl, lastIvl, ease, type]` です。undoの差分はimportと3つの操作入口の停止確認だけです。

独立したSM-2 replayファイルは比較元にはなく、旧 `upgrade.js` 内の再生からFSRS変換を切り離した新規追加です。「ファイルが無変更」とは扱っていません。新ファイルの全文差分は次のとおりです。

```diff
--- /dev/null
+++ 9998f7b:src/srs/replay.js
@@ -0,0 +1,13 @@
+// D77/D84/D85: pure SM-2 replay for sync. Rows belong to one resolved card key;
+// callers resolve kb_revkeys indices and remove tombstones before calling.
+import { createScheduler, newCard } from './sm2.js';
+
+export function replaySm2(key, rows, options = {}) {
+  const { answerCard } = createScheduler(options);
+  let card = newCard(0);
+  for (const row of [...rows].sort((a, b) => a[0] - b[0])) {
+    if (row.length !== 8 || row[2] < 1 || row[2] > 4) throw new Error('invalid SM-2 revlog row');
+    card = answerCard(card, key, row[2], row[0]).card;
+  }
+  return card;
+}
```

同じSM-2の `answerCard` を同じキー・評価・ms時刻順で呼びます。独立120系列（4設定×30キー、計3,600回答）で、直接回答した最終状態と逆順入力のreplayの全状態が一致。FSRS状態・archiveの参照なし。既存unitでは入力配列を変えないことも成功しています。

### 実行結果

| 実行 | 結果 |
|---|---|
| `npm run test:unit` | 28ファイル、348件成功、失敗0 |
| `npm run build` | 成功 |
| `npm run test:build` | 5件成功、失敗0 |
| Stage 3.3 関連ブラウザ6spec（下記） | 68件成功、16件D71スキップ、失敗0、2.4分、1 worker |
| 独立した失敗注入 | 49ケース成功。archive/版/完了の書込み例外・無反映、旧20キーの削除例外・無反映、3書込みの検証読取り例外。各ケースで全生値復元、操作拒否、再試行と冪等性まで確認 |
| 独立したSM-2 replay | 120系列一致、3,600回答 |
| 独立したD87境界入力 | 3入力でR1を再現。うち1入力はChromiumでも回答・再読み込みまで再現 |
| `gh pr checks 6` | `9998f7ba3193ed758a12d41af22c83bf519a59d2` の `build-and-test` 成功（16分25秒）、Cloudflare Pages成功。PRのheadとrunのheadShaの一致も確認 |

CIの証拠: [対象コミットの成功run](https://github.com/hanjejeme2023-oss/kanjibridge-app/actions/runs/50780028111)。CI成功だけではR1を否定できません。

```sh
KB_PREVIEW_PORT=4450 KB_BASELINE_PORT=4451 npx playwright test \
  tests/browser/sm2.spec.js tests/browser/cards.spec.js \
  tests/browser/undo.spec.js tests/browser/nav-owner.spec.js \
  tests/browser/odd-storage.spec.js tests/browser/gate.spec.js --workers=1
```

フル `npm test` は実行していません。独立確認は追跡ファイルを追加しないNodeスクリプトで行いました。Chromium確認は同じローカル4450を使用しました。開始したサーバー・ブラウザーは終了済みです。

判断: 製品仕様は変更なし。通常ストアの成功と部分ストアの検出漏れを別に記録し、D87の完了条件が未達のためFAILとしました。オーナーへの仕様上の質問: なし。

時間: 実作業は約10分（途中の中断時間を除く）。確認開始21:11 JST、再開後の最終確認23:31 JST。文書追加後の公開パス検査2件も成功しました（上記348件のうち2件の再実行）。

Next: Codex builder — R1の検出漏れと回帰テストを修正し、新しい独立セッションで再ゲート。その後、オーナーがpreviewを確認する。

## Re-gate 2 — 2026-12-22 JST（2026-12-21 UTC）

判定: **PASS — R1 は解消。BLOCKER 0件、SHOULD-FIX 0件、NIT 0件。**

独立した新規 Codex gate セッションで、`stage3-3` の `29b7aaa101dc8edc1a1c2cefc2d02479534ec2af`（PR #6）を確認しました。指定フォルダーとブランチを確認し、fetch / switch / pull 成功、開始時の作業ツリーは空でした。AGENTS / PROMPT / HANDOFF、Stage 3.3 spec、当ゲートの全節、D79–D87を確認しました。D87が旧D86に優先します。この節だけを追記し、アプリ・テスト・HANDOFF・CHANGELOGは変更していません。Stage 4の別チェックアウト、参照側の非公開フォルダー、本番には触れていません。

### R1 の独立した再現確認

次の入力を既存テストから実行するだけでなく、独自のNodeスクリプトと実際のChromium 159.0.8154.6でも確認しました。スクリプトはリポジトリ外の一時ファイルです。

```js
A = {
  kb_fsrs_vi: '{broken',
  kb_ffcard: '{"old":{"ok":2}}',
  kb_read: '["old"]'
};
B = {
  kb_fsrs_vi: '{}',
  kb_ffcard: '{"a":{"ok":2}}'
};
C = {
  kb_ffcard: '{"old":{"ok":2}}',
  kb_read: '["old"]'
};
```

3入力すべてで以下が成功しました。

1. `kb_archive_fsrs.values` は入力の全キー・生文字列と完全一致し、時刻も有効。JSONを補修・再構成せず、`'{broken'` もそのまま残る。
2. Storageの操作を記録し、archiveの書込みと読戻し検証が、旧学習値の削除および両フラグの保存より先であることを確認。未検証の削除・フラグ保存は0件。
3. 起動後の旧値はライブから除去され、両フラグは `1`。Nodeでは日別新規数・復習上限・listening・autoplay・mute・target・例文表示・pairs方向・言語設定と無関係キーの生文字列も一致。
4. カードを1回回答してもarchiveの生文字列は不変。SM-2カードの回答数は1、保存されたrevlogも1件。
5. キャッシュ再初期化／ページ再読込み後も、新しいカードとarchiveは不変。Chromiumの再読込みではarchiveへの書込み0回、履歴の重複0件。

根拠: `src/app/srs/upgrade.js:9`–`:17` の旧学習キー集合、`:34`–`:38` の存在判定、`:44`–`:51` のarchive→削除→フラグの順序。`src/app/storage.js:16`–`:20` は各操作を生文字列で読戻し検証します。`b05bd96` は中身のJSON解析・空判定に依存した検出を除去しており、前回のR1を再現したA/B/Cを保管できています。

### 境界・失敗・回帰の確認

| 項目 | 独立確認・結果 |
|---|---|
| 新規／設定のみ | Node・Chromiumの両方でarchiveなし。設定を保持し、Chromiumの再読込みでもarchiveなし。 |
| v2-only | `kb_srs` と旧練習進捗だけの入力はarchiveせず、従来のv2移行が動く。Node・Chromiumともbox 3のカードは間隔7日・ease 2500、元のv2値と練習進捗は生のまま保持。再読込みでカードを再作成しない。 |
| 版付きSM-2 | unitと `sm2.spec.js` でカード・revlog・日別値・undoを保持。歴史的な `kb_fsrs_*` 名だけで旧形式扱いしない。legacyだけの保管もunit成功。 |
| D87の失敗 | 独自Nodeで49ケース成功。archive／版／完了の書込み例外・無反映、旧20キーそれぞれの削除例外・無反映、3書込みの検証読取り例外。すべてで元の全生値へ復元し、grade・preview・gradeWithHistory・known・skip・undoを拒否。失敗解除後は保管／再実行成功。 |
| Chromiumの失敗 | A/B/Cそれぞれでarchive書込み例外と無言の破損の計6ケース成功。承認済み日本語エラーを表示し、回答・undo要素なし。Space／3でも保存値不変、再読込みで正常に保管・開始。既存の失敗specも成功。 |
| 設定・undo・D83・リーチ | 対象specで375px設定編集・検証・保存・再読込み・初期値、日別上限、04:00、聴き取り誕生／取消し、共通undo／再読込み、リーチ表示を確認。unitでは間隔・並び・8回リーチ・21日習得・7日誕生の確認も成功。 |
| revlog・replay | D85の8要素行は保持。独自120系列・3,600回答（4設定×30キー×30回答）で、直接SM-2回答した全状態と逆順ログからの `replaySm2()` が一致。入力ログも不変。 |
| 公開パス | 全tracked 189ファイルをバイナリも含め生バイト検索し、個人ホーム接頭辞0件。追記後に公開リポジトリ検査2件も再実行。 |

### テスト差分の監査

`git diff a689074..HEAD -- tests/` の全14ファイルを比較しました。**仕様と関係のないassertionの削除・緩和、skip追加、比較許容値の拡大はありません。** 旧仕様のassertionがすべて残っている、という意味ではありません。変更理由は次のとおりです。

- `29b7aaa` はparityのP2の2入力とP4-nullの1入力にSM-2版を付けただけです。旧練習進捗をライブとして比較する目的が戻り、操作・checkpoint・比較・許容値は一切変更なし。変更された2テストを独立再実行して成功しました。
- 他のライブカード用fixtureはSM-2版とease 2500等を明示。設定・上限・誕生・undo・owner・pairsの既存assertionは維持されています。
- D86の変換・legacy出力・日別保持のassertionは、D87で廃止された動作なので置換されています。代わりに全生値保管、リセット、SM-2保持、失敗時停止、再試行、純粋replayのassertionを追加。旧変換テストの削除を、未変更とは扱っていません。
- 保存不可時のCards／P5／言語検査は、従来の続行・baseline比較からD87の起動停止と日本語エラーの検査へ変更。P5も再実行して成功しました。
- Resetの正規表現はライブ言語キーを正確に指定し、完了フラグをカードと誤認しないように修正。両フラグ保持のassertionも追加。public-repo検査はMarkdown・自身・public配下も含める方向に強化されています。
- parityのN10除外にはアプリ専用のarchive／完了キーを反映。archive自体の正確性はupgradeのunit・browserと上記独立確認で検査しています。

### スケジューラー・ゆらぎが不変である証拠

`9998f7b..HEAD` のアプリ差分は `src/app/srs/upgrade.js` だけです。次は差分0、終了コード0でした。

```sh
git diff --exit-code 9998f7b..HEAD -- \
  src/srs/sm2.js src/srs/replay.js \
  src/app/srs/scheduler.js src/app/srs/store.js src/app/srs/undo.js \
  src/app/srs/config.js src/app/srs/queue.js src/app/srs/day.js \
  src/app/views/deck-options.js src/app/keyboard.js src/app/storage.js
```

SM-2本体とD84のseed／fuzzは、両コミットともblob `2f40a3964243afaa47b42eb00853809f21449331` です。初回ゲートの `a689074` からも本体・設定・queue・day・設定UI・keyboardの差分はありません。今回は参照側との数万入力比較をやり直したという意味ではなく、同じコードである証拠とunit・browserの再実行で回帰を確認しました。

### 実行結果

| 実行 | 結果 |
|---|---|
| `npm run test:unit` | 28ファイル、372件成功、失敗0 |
| `npm run build` | 成功 |
| `npm run test:build` | 5件成功、失敗0 |
| Stage 3.3関連7 browser spec | 69件成功、16件D71スキップ、失敗0、2.4分、1 worker |
| parityのP2 seeded／P4-null／P5 | 3件成功、失敗0、21.1秒 |
| 独自Chromium確認 | 12シナリオ成功（A/B/C、新規、設定のみ、v2、失敗6ケース） |
| 独自Node確認 | A/B/C・新規／設定のみ・v2成功、失敗注入49ケース成功、replay 120系列／3,600回答一致 |
| `gh pr checks 6` | 対象 `29b7aaa` の `build-and-test` 成功（16分56秒）、Cloudflare Pages成功 |

CIはPRのheadとrunの `headSha` がともに `29b7aaa101dc8edc1a1c2cefc2d02479534ec2af` であることも確認しました。[対象コードの成功run](https://github.com/hanjejeme2023-oss/kanjibridge-app/actions/runs/50827872354)。この報告書のpushで始まる文書のみのCIは別の実行です。

```sh
KB_PREVIEW_PORT=4450 KB_BASELINE_PORT=4451 npx playwright test \
  tests/browser/upgrade.spec.js tests/browser/sm2.spec.js \
  tests/browser/cards.spec.js tests/browser/undo.spec.js \
  tests/browser/nav-owner.spec.js tests/browser/odd-storage.spec.js \
  tests/browser/gate.spec.js --workers=1

KB_PREVIEW_PORT=4450 KB_BASELINE_PORT=4451 npx playwright test \
  tests/browser/parity.spec.js \
  --grep 'P2 seeded wrong|P4-null|P5 unavailable' --workers=1
```

フル `npm test` は実行していません。独立Chromiumは4452を使用。開始したサーバーとブラウザーはすべて終了しました。

判断: 製品仕様の変更なし。D87とv2-onlyの既存例外を基準に、コード差分・操作順序・実行結果を確認してPASSとしました。オーナーへの質問: なし。

所要時間: 約6分（00:17 JST開始）。

Next: オーナー — previewで回答・設定・空のSM-2開始を確認し、PR #6のマージを判断する。Stage 4は修正済みStage 3.3を取り込んでから、その別のゲートへ進む。
