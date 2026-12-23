# PR #9 Japanese highlight gate — FAIL

2026-12-22 / Codex-gate（独立レビュー）

実作業: 14:40 UTC 開始。開始前の容量不足による待ち時間は含めません。見積もり75〜90分。検査と集計は約16分、commit/push と文書CIの確認はこのあと行います。

対象: [PR #9](https://github.com/hanjejeme2023-oss/kanjibridge-app/pull/9)、`feat/ja-highlight`、製品 HEAD `a3183e84fd728901859863ac6b7cd0fc9f28fc66`。比較元は PR #8 マージ後の `dc726d3`。

**判定: FAIL。注釈を直して、別の標本で再 gate が必要です。** 無作為400件の「別の語＋例外にすべき」は **5/400 = 1.25%** で、依頼の1%を超えました。隣の語や複合語全体を巻き込む共通の誤りもあります。構造の単体テストや緑のCIだけでは D91/D92 を確認できません。

変更したリポジトリ内のファイルはこの文書だけです。製品コード・データ・他の worktree は変更していません。

## 指摘

| ID | 重要度 | 指摘・必要な対応 |
|---|---|---|
| G1 | **BLOCKER** | D91/D92 の意味の誤り。A は28/400（7.00%）、B は15/236（6.36%）。うち重大な2分類は A 5/400（1.25%）、B 4/236（1.69%）。A/B の問題は重複を除き38キー。下の全指摘表を直すだけで終えず、同じ種類の例を再注釈する。 |
| G2 | **SHOULD-FIX** | N14 は `mark[data-ja]` だけを外していない。翻訳要素の子をすべて文字に変えるため、別の要素やスタイルの差も隠す。また、復元先を本文の一致だけで探すため、同じ本文の別要素へ mark を戻せる。実コードの測定関数で両方を再現した。 |
| G3 | **SHOULD-FIX** | 既存23例外のうち2件は明確な候補がある。`w03613:zh:ff` 届 → 回、`w04219:zh:card` 只见 → みると。例外を再確認する。 |

NIT: なし。ビルドの大きい chunk 警告は既知の事実として下に記録し、新たな表示の判断はしていません。

### G1: 再注釈が必要な範囲

- vi/zh の **ff の短い対象語、複合語の一部分が対象の例**。例: mông / khai mông、suất / năng suất、quyển / khí quyển、nha / nha khoa。文全体の意味と、対象範囲だけの意味を分けて読む。
- zh の **機能語・構造助詞・結果補語・使役/受身・量詞**。訳の動詞全体を助詞の意味として強調しない。日本語に融合していれば、粒子・affix・merged 等の例外を正しく使う。vi の助数的用法・機能語も同様。
- **長い span、隣の名詞・動詞・形容詞・副詞を含む span**。原文の隣の語がその日本語を担当していないか確認する。下の「範囲が広い」はこの共通パターン。
- **訳が言い換え・省略・分散している例**。近い内容語を強調するだけで例外を回避しない。重複する日本語がある全24キーでは、原文の対象位置と occurrence も併せて読む。

意味の判定は、対象語・原文・訳・現 span を1件ずつ読んで行いました。漢字の一致で正誤を決めていません。活用・丁寧形・受身・否定形だけの差、自然な品詞変換、文脈に合う名詞の中心部だけの強調は、それだけで誤りにしていません。例: Bản chất → 本来、发动 → エンジンがかから、hạch → リンパ節の腫れは再読して正しい側に残しました。

途中の連絡にある2.0%は再読前の仮集計です。この文書の **1.25%** が最終値です。

## 標本と率

### A: 無作為400件

seed **20261222**。4層から100件ずつ、復元なし。入力は pinned `KB_DATA.examples` の順序。層の処理順は vi/card → vi/ff → zh/card → zh/ff。LCG の状態を層間でも引き継ぎ、Fisher–Yates で層全体を shuffle して先頭100件を取りました。標本は読む前に固定しました。

| 層 | 母集団 | 読んだ数 | 正しい | 広い | 狭い | 別の語 | 例外にすべき |
|---|---:|---:|---:|---:|---:|---:|---:|
| vi:card | 3909 | 100 | 93 | 6 | 1 | 0 | 0 |
| vi:ff | 115 | 100 | 87 | 9 | 1 | 1 | 2 |
| zh:card | 5783 | 100 | 96 | 4 | 0 | 0 | 0 |
| zh:ff | 560 | 100 | 96 | 2 | 0 | 0 | 2 |
| 合計 | 10367 | 400 | 372 | 21 | 2 | 1 | 4 |

全誤り **28/400 = 7.00%**。重大2分類 **5/400 = 1.25%**。これは依頼の標本内の判定率です。**全10,367件の1.25%が誤りだと主張する値ではありません。** ff は少ないため意図的に多く取りました。層の大きさで重みを戻した点推定は、全誤り 5.231%、重大2分類 0.141% です。どちらも標本推定で、全件保証ではありません。FAIL は依頼の標本基準と、独立して見つかった系統的な誤りによります。

再現用の乱数部分（`data` は pinned KB_DATA）:

```js
let state = 20261222;
const rand = () => {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return state / 4294967296;
};
const shuffle = input => {
  const a = input.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const sample = [];
for (const lang of ['vi', 'zh']) for (const use of ['card', 'ff'])
  sample.push(...shuffle(data.examples.filter(r => r[1] === lang && r[2] === use)).slice(0, 100));
```

### B: 重点236件

A と別に選び、**236の異なるキー**を読みました。A との重複は30キーです。B は母集団率を推定する標本ではありません。ラベルは重複します。全件のキー・対象・原文・訳・occurrence・分類は付録Bにあります。

| 選び方 | 件数 |
|---|---:|
| zh 機能語・量詞・方向/結果補語の候補 | 31（全候補） |
| zh 1文字対象 | 65 |
| vi 機能語（Sở dĩ） | 1 |
| vi 助数的用法・機能/接辞の候補 | 7（thang、suất、quyển、trận、hạng、hệ、cấp） |
| 日本語 span が1文字 | 40 |
| 日本語 span が8文字以上 | 45 |
| 同じ span が訳文内に複数ある | 24（全候補） |
| 5文字以上で は/が/の/を/に/で/と を含む（隣語の巻き込み候補） | 45 |

文法語の候補でも、実際の文中で名詞や動詞であることがあります。ラベルだけでは判定せず、文を読んで用法を確認しました。vi の原データには普通の短い機能語の独立例がほぼなく、ある助数的・接辞的用法をすべて追加しました。B の抽出は A の shuffle の後の同じ乱数状態を使い、各候補群を shuffle して上の件数を取り、キーで重複排除。vi の追加7件は原データ順です。

正しい221、広い11、狭い0、別の語0、例外にすべき4。全誤り **15/236 = 6.36%**、重大2分類 **4/236 = 1.69%**。A/B の率は混ぜていません。

## オーナーが見られる10例

【】は原文の対象、または現在の強調範囲です。訂正案はレビュー案で、製品データへは反映していません。

| Key | 対象 / 意味（データにあるもの） | 原文 | 現在の日本語 | 判定・案 |
|---|---|---|---|---|
| `w00824:vi:ff` | khắc / 打ち勝つ、克服する | Nhu có thể thắng cương, yếu có thể 【khắc】 mạnh. | 柔は剛に【勝ち】、弱は強を制することができる。 | 別の語 → 制する |
| `w04844:vi:ff` | mông / 暗い、無知な、こうむる（漢越字義） | Việc mở trường dạy học đã giúp khai 【mông】 cho trẻ em ở vùng sâu. | 学校を開いて教えることは、奥地の子どもたちの【啓蒙】に役立った。 | 例外にすべき → merged |
| `w09239:vi:ff` | suất / 割り当て分、比率、率いる | Nhà máy đã đầu tư máy móc mới để nâng cao năng 【suất】 lao động. | 工場は労働【生産性】を高めるために新しい機械に投資した。 | 例外にすべき → merged |
| `w04280:zh:ff` | 挨 / 被る、耐え忍ぶ、時間を引き延ばす | 他因为迟到【挨】了老师一顿批评。 | 彼は遅刻したせいで先生からこっぴどく【叱られた】。 | 例外にすべき → merged |
| `w00768:zh:ff` | 讲 / 話す、説明する、重んじる | 奶奶每天晚上给我们【讲】故事。 | 祖母は毎晩私たちに昔話を【して】くれます。 | 例外にすべき → merged |
| `w12353:zh:ff` | 根性 / 本性、生まれつきの素質（仏教） | 高僧说这位弟子【根性】聪慧，很容易领悟佛法。 | 高僧はこの弟子は【生まれつき聡明な素質】があり、仏法を悟りやすいと言った。 | 範囲が広い → 素質 |
| `w09850:zh:ff` | 下海 / 海に出る、（安定職を辞めて）実業界に身を投じる | 他辞去了机关的工作，决定【下海】经商。 | 彼は役所の仕事を辞め、【実業界に身を投じて商売をする】ことに決めた。 | 範囲が広い → 実業界に身を投じて |
| `w08204:zh:card` | 冒昧 / 独立した意味欄なし | 【冒昧】问一下，您今年多大年纪了？ | 【ぶしつけな質問ですが】、今年おいくつになられましたか。 | 範囲が広い → ぶしつけな |
| `w08083:vi:card` | lưu ý / （独立した意味欄なし・文脈で判定） | Hành khách xin 【lưu ý】 kiểm tra kỹ hành lý cá nhân trước khi rời khỏi tàu. | 乗客の皆様は、降車の際にお手荷物をよく【ご確認くださいます】ようお願いいたします。 | 例外にすべき → merged |
| `w03564:zh:card` | 或是 / あるいは、または | 无论坐火车【或是】坐飞机，我都能准时到达。 | 列車に乗る【にせよ】飛行機に乗るにせよ、時間通りに到着できる。 | 例外にすべき → other |

## A/B で見つかった全38キー

「広い」「狭い」も含めた全指摘です。語の一部を候補とした箇所は、自然な対応と認められなければ merged とする旨を明記しました。近くの別語への置き換えは勧めていません。

| Key / 標本番号 | 対象 | 現 span / occurrence | 分類 | 案または例外理由 |
|---|---|---|---|---|
| `w03406:vi:card` / A5 | đẳng cấp | 実力の差 / 1 | 範囲が広い | 実力 — 「差」は比較・優越を含む。đẳng cấp 自体の中心は実力。 |
| `w02010:vi:card` / A23 | vệ sinh | 公衆衛生 / 1 | 範囲が広い | 衛生 — 「公衆」は chung の分。 |
| `w08885:vi:card` / A26 | như ý | 万事うまくいく / 1 | 範囲が広い | うまくいく — 「万事」は vạn sự の分。 |
| `w03250:vi:card` / A50 | biên tập | 編集部 / 1 | 範囲が広い | 編集 — 「部」は Ban の分。 |
| `w11106:vi:card` / A51 | thoát y | ストリップショー / 1 | 範囲が広い | ストリップ — 「ショー」は múa の分まで含む。 |
| `w02239:vi:card` / A67 | bách hóa | 百貨店 / 1 | 範囲が広い | 百貨 — 「店」は cửa hàng の分。 |
| `w12461:vi:card` / A76 | thủy lực | 水力 / 1 | 範囲が狭い | 油圧・水力 — 訳では同じ語に油圧と水力の二つを並記している。 |
| `w04844:vi:ff` / A108 | mông | 啓蒙 / 1 | 例外にすべき | merged — khai mông 全体が「啓蒙」。対象 mông（蒙・無知）のみの独立した対応がない。 |
| `w09750:vi:ff` / A110 | vô tỷ | 無理数 / 1 | 範囲が広い | 無理 — 「数」は số の分。 |
| `w07704:vi:ff` / A128, B235 | quyển | 大気圏 / 1 | 範囲が広い | 圏 — 「大気」は Khí の分。 |
| `w00687:vi:ff` / A131 | cương | 剛直 / 1 | 範囲が広い | 剛 — 「直」は trực の分。 |
| `w13061:vi:ff` / A132 | giảng nghĩa | 意味 / 1 | 範囲が狭い | 解説した — giảng nghĩa は意味を解説すること。「意味」だけでは説明する動作を落とす。 |
| `w01775:vi:ff` / A141 | niệm | 念仏を唱えて / 1 | 範囲が広い | 唱えて — 「念仏」の仏は Phật の分。 |
| `w09239:vi:ff` / A166, B236 | suất | 生産性 / 1 | 例外にすべき | merged — năng suất 全体が生産性。suất（率・割当）単独に対応する日本語はない。 |
| `w00824:vi:ff` / A168 | khắc | 勝ち / 1 | 別の語 | 制する — 「勝ち」は前半の thắng。対象 khắc は後半の「制する」。 |
| `w00135:vi:ff` / A170 | hoàn | 返金 / 1 | 範囲が広い | 返（語の一部。自然な単独表示ができなければ merged） — 「金」は tiền の分。 |
| `w03053:vi:ff` / A182 | nha | 歯科 / 1 | 範囲が広い | 歯 — 「科」は khoa の分。 |
| `w02891:vi:ff` / A183 | soái | 元帥 / 1 | 範囲が広い | 帥（語の一部。自然な単独表示ができなければ merged） — 「元」は nguyên の分。 |
| `w00091:vi:ff` / A190 | đô | 遷都 / 1 | 範囲が広い | 都 — 「遷」は dời の分。 |
| `w13215:vi:ff` / A199 | lục lộ | 道路局 / 1 | 範囲が広い | 道路（業務が局に融合しているため merged も要検討） — 「局」は sở の分。 |
| `w05921:zh:card` / A207 | 稠密 | 非常に高い / 1 | 範囲が広い | 高い — 「非常に」は 非常 の分。密度が高いという文脈は訳全体で確認する。 |
| `w02048:zh:card` / A223 | 消费 | 価格帯 / 1 | 範囲が広い | 価格 — この文脈で 消费 は店で使う費用。価格帯の「帯」は 水平 の分まで含む。 |
| `w06436:zh:card` / A229 | 发作 | 出やすくなる / 1 | 範囲が広い | 出（活用の一部） — 「やすくなる」は 容易 の分。 |
| `w06488:zh:card` / A273 | 放过 | みすみす逃したり / 1 | 範囲が広い | 逃したり — 「みすみす」は 白白 の分。 |
| `w04280:zh:ff` / A313 | 挨 | 叱られた / 1 | 例外にすべき | merged — 「叱る」は 批评。挨 の被害・受ける意味は「られた」に融合し、叱られた全体を指すのは誤り。 |
| `w12353:zh:ff` / A353, B152 | 根性 | 生まれつき聡明な素質 / 1 | 範囲が広い | 素質 — 根性 は本性・素質。「聡明な」は 聪慧 の分。生まれつきの意味もあるが、現 span に隣の形容詞を含めない。 |
| `w00768:zh:ff` / A367, B50 | 讲 | して / 1 | 例外にすべき | merged — 讲故事 全体が昔話をする。「して」だけでは話す意味を独立して示せない。 |
| `w12744:zh:ff` / A368, B135 | 温存 | 優しくいたわり合いながら / 1 | 範囲が広い | 優しくいたわり — 「合いながら」は 互相 と 聊着 の関係まで含む。 |
| `w03150:zh:ff` / B11 | 着 | 眠りについた / 1 | 範囲が広い | ついた — 「眠り」は 睡 の分。着 は結果・到達を示す。独立した対応が難しければ merged。 |
| `w02183:zh:ff` / B57 | 钟 | 分間 / 1 | 範囲が広い | 間（独立した対応と認められなければ affix） — 「分」は 分 の分。钟 を 分間 全体で指している。 |
| `w08885:zh:card` / B126 | 如意 | 思い通りになりますように / 1 | 範囲が広い | 思い通りに — 「ように」は 祝 の願いを表す部分。 |
| `w09850:zh:ff` / B127 | 下海 | 実業界に身を投じて商売をする / 1 | 範囲が広い | 実業界に身を投じて — 「商売をする」は 经商 の分。 |
| `w09115:zh:card` / B143 | 使唤 | こき使って働かせたがる / 1 | 範囲が広い | こき使って — 「働かせ」は 干活、たがる は 喜欢 の分。 |
| `w08204:zh:card` / B149 | 冒昧 | ぶしつけな質問ですが / 1 | 範囲が広い | ぶしつけな — 「質問」は 问 の分。 |
| `w08083:vi:card` / B165 | lưu ý | ご確認くださいます / 1 | 例外にすべき | merged — 確認する は kiểm tra、よく は kỹ。lưu ý の注意を促す機能は依頼文に吸収され、別の対応箇所がない。 |
| `w03564:zh:card` / B174 | 或是 | にせよ / 1 | 例外にすべき | other — 无论…或是… が「にせよ…にせよ」に分かれる。第一の にせよ だけを 或是 に対応させない（既存の 或者 例外とも不一致）。 |
| `w07648:zh:card` / B210 | 久仰 | お噂はかねがね伺っておりました / 1 | 範囲が広い | かねがね伺っておりました — 「お噂」は 大名 の分。 |
| `w10057:zh:card` / B215 | 凶猛 | 気性の荒い / 1 | 範囲が広い | 荒い — 「気性の」は 性情 の分。 |

## 以前の50件との比較

`/tmp/kb-ja-highlight-investigation-20261222/` に sample-50 と pilot-50 が残っていました。50件すべてを読み、現在の原文・訳・span と比べました。原文と訳は全50件で同じです。以前の選び方は25 vi +25 zh の目的標本で、無作為標本ではありません。A/B の率に混ぜていません。

- 47件は現在も有効な span。3件は例外で維持されています: `w00628:zh:ff` 得（particle）、`w01048:zh:ff` 头（affix）、`w03019:zh:ff` 项（classifier）。この3件で近くの内容語へ付け替えた事実はありません。
- 8件で境界が変わっています。旧案を正解とはみなさず、文を読んで確認しました。新たな BLOCKER はこの50件からは数えていません。

| Key | 旧 span | 現 span |
|---|---|---|
| `w01306:vi:card` | 必然 | 必然の |
| `w00124:vi:ff` | 支給する | 支給 |
| `w07106:vi:card` | 愚かな | 愚か |
| `w08270:zh:ff` | 無理強い | 無理強いはし |
| `w13217:zh:ff` | 残して当直させる | 残して |
| `w02983:zh:card` | どんなに寒くても | どんなに |
| `w01327:zh:card` | せざるを得なかった | ざるを得なかった |
| `w02194:zh:card` | 気をつけなければなりません | 気をつけ |

## 23例外の全確認

21件は D92 の判断を維持、2件は無印の範囲が狭すぎる（強調できる候補がある）と判定しました。A/B と重なる例外も、この表で改めて読んでいます。例外文書と JSON の機械的な一致とは別の確認です。

| Key | 対象 / 意味 | 原文 | 日本語 | 現理由 | 判定 |
|---|---|---|---|---|---|
| `w00067:zh:ff` | 地 / 〜く、〜に（連用修飾語を作る構造助詞） | 她高兴【地】笑了起来。 | 彼女は嬉しそうに笑い出した。 | particle | 正しい（無印） |
| `w00088:zh:card` | 东西 / （独立した意味欄なし・文脈で判定） | 我去商店买一点儿【东西】。 | 私は店へ少し買い物に行きます。 | merged | 正しい（無印） |
| `w00088:zh:ff` | 东西 / （独立した意味欄なし・文脈で判定） | 我去商店买一点【东西】。 | 私はお店に少し買い物をしに行く。 | merged | 正しい（無印） |
| `w00163:zh:ff` | 会 / 〜できる、〜だろう、会う、会議、集まり | 我弟弟五岁了，还不【会】游泳。 | 私の弟は五歳ですが、まだ泳げません。 | merged | 正しい（無印） |
| `w00276:zh:ff` | 呢 / 文末の語気助詞（疑問・持続など） | 我的书包在桌子上，你的【呢】？ | 私のかばんは机の上にありますが、あなたのは？ | particle | 正しい（無印） |
| `w00335:zh:card` | 身体 / （独立した意味欄なし・文脈で判定） | 爸爸的【身体】很好。 | 父はとても元気です。 | merged | 正しい（無印） |
| `w00341:zh:card` | 时候 / 時、時間、ころ | 你什么【时候】回家？ | あなたはいつ家に帰りますか。 | merged | 正しい（無印） |
| `w00420:zh:card` | 新年 / （独立した意味欄なし・文脈で判定） | 祝你【新年】快乐！ | あけましておめでとうございます！ | merged | 正しい（無印） |
| `w00515:zh:card` | 安全 / （独立した意味欄なし・文脈で判定） | 晚上一个人走夜路不【安全】。 | 夜に一人で夜道を歩くのは危ないです。 | merged | 正しい（無印） |
| `w00579:zh:card` | 出国 / （独立した意味欄なし・文脈で判定） | 他下个月要【出国】学习。 | 彼は来月、外国へ勉強に行く。 | other: 訳が「外国へ」と「行く」に分かれている | 正しい（無印） |
| `w00628:zh:ff` | 得 / （動詞・形容詞の後に用い結果・程度・可能を表す構造助詞） | 她汉字写【得】非常漂亮。 | 彼女は漢字をとてもきれいに書きます。 | particle | 正しい（無印） |
| `w00743:zh:card` | 欢迎 / （独立した意味欄なし・文脈で判定） | 【欢迎】你来我家玩。 | ぜひ我が家へ遊びに来てください。 | merged | 正しい（無印） |
| `w00750:zh:card` | 或者 / または、あるいは、もしかすると | 今天【或者】明天去都可以。 | 今日行くのでも明日行くのでも構いません。 | other: 訳が「〜でも〜でも」の形に分かれている | 正しい（無印） |
| `w00958:zh:ff` | 让 / 譲る、～させる、（受身）～に…される | 老师【让】我看这本书。 | 先生は私にこの本を読ませた。 | merged | 正しい（無印） |
| `w01011:vi:card` | Sở dĩ / そもそも～のわけは（原因・理由を導く語） | 【Sở dĩ】 tôi đến muộn là vì tắc đường. | 私が遅れたのは、道が渋滞していたからだ。 | particle | 正しい（無印） |
| `w01048:zh:ff` | 头 / 名詞を作る接尾辞 | 花园里有一块很大的石【头】。 | 庭にとても大きな石が一つあります。 | affix | 正しい（無印） |
| `w01434:zh:ff` | 顿 / 立ち止まる、整える、食事や叱責などの回数を数える量詞 | 昨天我请朋友吃了一【顿】晚饭。 | 昨日、私は友人に夕食をごちそうしました。 | classifier | 正しい（無印） |
| `w03019:zh:ff` | 项 / うなじ、項目、事柄を数える量詞 | 这【项】任务必须在星期五之前完成。 | この任務は金曜日までに完了させなければならない。 | classifier | 正しい（無印） |
| `w03056:zh:ff` | 呀 / 〜だなあ、〜かい（驚きや疑問を表す語気助詞） | 这么晚了，你还要去哪儿【呀】？ | こんなに遅いのに、まだどこへ行くの？ | particle | 正しい（無印） |
| `w03613:zh:ff` | 届 / 至る、期日になる、（会議や卒業年度などの）回・期 | 一共有五百多名学生参加了这【届】运动会。 | 合わせて五百名余りの学生が今回の運動会に参加した。 | classifier | 回 を候補にする。这届 は 今回。届 は大会の回・期を数えるので「回」という対応がある。classifier により常に無印とする必要はない。 |
| `w04219:zh:card` | 只见 / 〜だけが見える、見れば〜だ | 我打开窗户，【只见】外面下起了大雪。 | 窓を開けてみると、外では大雪が降り出していた。 | merged | みると を候補にする。打开窗户 は窓を開けて、只见 はみると、外面 は外では。見る意味の対応があるため例外にする必要はない。 |
| `w10907:zh:ff` | 幢 / 建物を数える助数詞、舟や車の幕 | 我们公司就在前面那【幢】白色的大楼里办公。 | 私たちの会社は、すぐ前のあの白いビルの中で業務を行っています。 | classifier | 正しい（無印） |
| `w13151:zh:ff` | 定数 / 数学の定数、定められた数、また運命・宿命 | 比赛还没结束，胜负还没有【定数】。 | 試合はまだ終わっておらず、勝負の行方はまだわからない。 | other: 勝負の行方という表現で訳され、「定数」にあたる語が単独では現れない | 正しい（無印） |

## データ・順序・UI・回帰の証拠

### データ: PASS（意味は G1/G3）

`npm run check:data` と単体テストで、10,367の例キーがちょうど1回ずつ、追加なし、10,344 span +23例外、occurrence はすべて存在、例外文書とデータの一致を確認しました。独立した SHA-256 と比較元 `dc726d3` とのバイト比較でも pinned ファイルは不変です。

- データ pin: `59156e119bb4ec1652ac573e9cf821c0d064e9dc`。
- `public/app/data.js`: 6,626,537 bytes、SHA-256 `3eb99e245782a1aae7e76144bd656be9648c7b075441b70f2e1a6f7f0eb84af9`。
- `public/app/DATA-MANIFEST.json`: SHA-256 `2def8d6e8a281af082cfab376d599a6183015a4cb715bdfe26d63460fa568b11`、比較元と同一。
- データ元リポジトリや指定された立入禁止のフォルダーは開いていません。

### D89 順序: PASS

新規導入の loop だけが `fullOrder` → `newCardOrder` に変わっています。既導入・learning・due review・daily limit の処理、SM-2 のコード、Sound pairs の `fullOrder('vi')` 呼出しは変更されていません。

6つの新順序単体テストに加え、実データで独立した2つの初期化を作り、例文あり/なしの安定分割と全件同順序を確認しました。vi は4051語中142、zh は6769語中986を末尾へ移動。新順序の JSON 配列の SHA-256:

- vi: `99293315860a205c104490d673d98080ce5d17ef7d4ee11e73e056aa7c1a65d3`。
- zh: `44da747959e68503a95837b7f4bd8d33617499dca69c511cb618e53622bc995c`。

さらに比較元の queue モジュールを一時ファイルで読み、両言語 × 新規上限0/10/20/30 × 3状態（60/70/80保存カード、スキップ・既知の組合せ）の **24比較**を行いました。due/learning/listening、例文なしの既導入カード、新規枚数は一致し、storage も不変でした。新規未導入カードのキーだけは意図どおり変わるため同一とは主張していません。Sound pairs は追加13ブラウザーテストで確認しました。実アカウント・外部バックエンドは使っていません。

### UI・読込失敗・HTML: PASS

`ja-highlight.spec.js` の13件で、375/390/768/1280px の vi/zh cards、ff 一覧/学ぶ、例外の無印を確認。日本語と原文の mark の background/color/border-radius/padding の computed style が一致し、横方向のページはみ出しはありません。追加で cards 8枚 + ff 一覧4枚 + ff 学ぶ4枚の画像を取り、**全16枚を実際に目視**しました。日本語強調が原文と同じ薄い青系で出て、例文内の新たな重なりや切れはありません。

追加の一時 Playwright 検証:

1. `example-ja-spans-*.js` の要求を失敗させる → plain な正しい日本語が表示、mark なし、次の評価へ進める、pageerror なし。サインアウトのまま動作。
2. ローカル応答だけに、before/span/after の3部分それぞれで HTML として解釈できる文字列を入れる。SVG onload と img onerror を含めても、画面は元の文字列を表示し、`img,svg,b,script` 要素は0、実行の印は undefined、pageerror は0。`splitJa` の各文字列を `esc` してから固定の mark だけを組み立てる経路もコードで確認。

画像・一時検証は `/tmp/kb-ja-gate-20261222-1440/` にあります（非永続）。製品ファイルを書き換えて失敗を作る方法は使っていません。

### N14: FAIL（G2）

`tests/browser/lib/parity.js:166` 付近は、`el.textContent = el.textContent` で翻訳全体を平文化します。許可された mark の unwrap に限っていません。ソース側の mark は選択範囲外なので残りますが、日本語訳内の別の子要素はすべて消えます。

実際の `withCaptureSetup` 関数をファイルから変更せず抽出し、実ブラウザーの parity 2ページで実行しました。モックの DOM や別の代替実装ではありません。

- **負の対照1**: mark のある翻訳に、空テキストで40×40pxの赤い span を1つ入れる。測定中はこの要素が **0** になり、mark と一緒に消えます。見た目・DOM・computed style の差を本来検出すべきところ、平文化で隠せます。測定後は元へ戻ります。
- **負の対照2**: marked 翻訳の前へ、同じ textContent の plain 翻訳を入れる。復元後は **元の要素の mark が0、plain だった要素の mark が1**。`plain.findIndex(el => el.textContent === text)` が最初の一致を選ぶためです。

最小再現の要点（上記の実関数を callback 付きで呼ぶ）:

```js
// current = actual parity current page
await current.evaluate(() => {
  const el = document.querySelector('.example .translation:has(mark[data-ja])');
  el.dataset.gateTarget = '1';
  el.insertAdjacentHTML('beforeend',
    '<span data-gate-sentinel style="display:inline-block;width:40px;height:40px;background:red"></span>');
});
const before = await current.locator('[data-gate-target]').innerHTML();
const during = await withCaptureSetup([baseline, current], 'gate-n14',
  () => current.locator('[data-gate-target]').innerHTML());
// before contains data-gate-sentinel; during does not.
// after restoration: current target innerHTML === before.
```

対応: mark 本体だけを外し、要素参照と位置で同じノードへ戻す。別の要素は測定に残す。負の対照を正式テストへ追加する。今回の gate では修正していません。現データの通常 parity 23件は通りますが、それだけではこの検査の穴を否定できません。

### PR #8、SM-2、undo、signed-out: PASS

`sync-stability.spec.js` の7件で、別端末のreview/daily/settings、own ack、繰り返しpull、同じカード、5分timer、focus/visibility/pagehide、target/dayStart、listening off、practice/ff Learn を確認しました。表示中の答え・DOM・入力/focus・音声・undo が保たれます。SM-2 4件、sync 16件、undo の日本語対象ケース、signed-out の通常学習も指定回帰一式で成功しました。バックエンドは既存の fake のみです。

## 実行結果とCI

| 検証 | 結果 |
|---|---|
| 開始条件 | 正しい worktree / feat/ja-highlight / clean / HEAD=origin / 空き12 GiB |
| test:unit | **464成功、38ファイル** |
| build | **成功**（span chunk 618.50 kB、gzip 99.42 kB の既知警告） |
| test:build | **6成功** |
| check:data | **成功** |
| highlight/cards/ff(gate)/parity/sm2/undo/sync/stability | **113成功、10既存D71 skip、0失敗**、3.3分 |
| pairs | **13成功、0失敗**、21.7秒 |
| 追加の負の対照・fallback・HTML・画像 | **5実行完了**、23.7秒。うち2件は N14 の不具合の再現成功であり、N14 のPASSではない |
| 一覧画像のviewport撮り直し | 同じ画像テスト1件のみ再実行、成功（重複計上しない） |
| 独立queue差分 | **24比較成功** |

ブラウザーは計131の異なる検証を完了（通常113 + pairs13 + 一時5）。10 skip は日本語のみという D71 により既に skip されているものです。full `npm test` は実行していません。ポート4450–4453、worker1、trace off。起動したブラウザーは context finally で閉じ、サーバーは Playwright の終了で停止しました。終了時に4450–4459に listener がないことを確認しました。

一時の追加検証は最初、設定ファイルの場所を基準にサーバーが起動して package.json が見つからず、テスト開始前に停止しました。サーバー cwd をこの worktree に指定してから5件を実行しました。製品のテスト失敗としては数えていません。

主要コマンド（この worktree で）:

```sh
npm run test:unit
npm run build
npm run test:build
npm run check:data
KB_PREVIEW_PORT=4450 KB_BASELINE_PORT=4451 KB_SYNC_TEST_PORT=4452 KB_PARITY_PORT=4453 \
npx playwright test tests/browser/ja-highlight.spec.js tests/browser/cards.spec.js tests/browser/parity.spec.js tests/browser/sm2.spec.js tests/browser/undo.spec.js tests/browser/sync.spec.js tests/browser/sync-stability.spec.js tests/browser/gate.spec.js --trace=off
KB_PREVIEW_PORT=4450 KB_BASELINE_PORT=4451 KB_SYNC_TEST_PORT=4452 KB_PARITY_PORT=4453 \
npx playwright test tests/browser/pairs.spec.js --trace=off
```

CI は製品 HEAD `a3183e8` の [run 51078800686](https://github.com/hanjejeme2023-oss/kanjibridge-app/actions/runs/51078800686) が **SUCCESS**（14:12:17–14:32:53 UTC、20分36秒）。Cloudflare Pages check も SUCCESS。CI の実行時間は45分の job 上限内です。本 gate 文書の commit 後に動くCIと、製品 HEAD に対するこの確認は区別してください。

## 判断・次の担当

- 新たな製品判断はしていません。A/B を別集計、活用を過剰に誤りにしないこと、比較元のqueueと負の対照で確認する方法はレビュー上の見えない選択です。
- オーナーへの追加質問: **なし**。D91/D92 の承認済み方針を守る修正が必要です。
- **Next: builder — G1 の対象群を再注釈、G2 の N14 を限定、G3 の例外を再確認 → fresh gate → オーナーのプレビュー確認・マージ。** このFAILのままマージを勧めません。

## 付録A: 読んだ無作為400件の全判定

意味欄は元の ff_meanings にある日本語を使います。普通の card に独立した意味欄がない場合は「文脈で確認」とし、新しい辞書の意味は作っていません。原文と訳を併せて意味を読んで判断しました。現在の span は日本語訳内の【】、数字は occurrence です。「無印」は例外です。

| No. / Key | 対象 / 意味 | 原文 | 日本語（現 span） | occurrence | 判定 |
|---|---|---|---|---:|---|
| A1 / `w03252:vi:card` | tiện lợi / 文脈で確認 | Căn hộ này nằm gần trạm xe buýt và siêu thị nên đi lại rất 【tiện lợi】. | このアパートはバス停やスーパーの近くにあるので、移動がとても【便利】だ。 | 1 | 正しい |
| A2 / `w04140:vi:card` | dự bị / 文脈で確認 | Cầu thủ 【dự bị】 đã ghi bàn thắng quyết định ở những phút cuối cùng của trận đấu. | 【控え】の選手が試合の終了間際に決勝ゴールを決めた。 | 1 | 正しい |
| A3 / `w12928:vi:card` | biến chứng / 文脈で確認 | Bệnh tiểu đường nếu không được kiểm soát tốt sẽ dẫn đến nhiều 【biến chứng】 nguy hiểm. | 糖尿病は適切に管理されないと、多くの危険な【合併症】を引き起こす。 | 1 | 正しい |
| A4 / `w05004:vi:card` | sư phụ / 文脈で確認 | Các võ sinh cúi đầu chào 【sư phụ】 trước khi bắt đầu buổi tập luyện. | 門下生たちは稽古を始める前に、【師匠】に頭を下げて挨拶した。 | 1 | 正しい |
| A5 / `w03406:vi:card` | đẳng cấp / 文脈で確認 | Đội bóng đã thể hiện 【đẳng cấp】 vượt trội và giành chiến thắng thuyết phục. | サッカーチームは圧倒的な【実力の差】を見せつけ、納得の勝利を収めた。 | 1 | 範囲が広い |
| A6 / `w10350:vi:card` | nghị viên / 文脈で確認 | Các 【nghị viên】 thành phố đang họp bàn về kế hoạch xây dựng cầu mới. | 市議会【議員】たちは新しい橋の建設計画について話し合っている。 | 1 | 正しい |
| A7 / `w05223:vi:card` | Nghi thức / 文脈で確認 | 【Nghi thức】 khai mạc lễ hội truyền thống được tổ chức rất trang trọng vào sáng nay. | 伝統祭りの開幕の【儀式】は、今朝おごそかに執り行われた。 | 1 | 正しい |
| A8 / `w03719:vi:card` | mệnh lệnh / 文脈で確認 | Toàn bộ đơn vị đã sẵn sàng lên đường ngay khi nhận được 【mệnh lệnh】. | 部隊全員が、【命令】を受け次第すぐに出発する準備ができていた。 | 1 | 正しい |
| A9 / `w12240:vi:card` | nhân sinh quan / 文脈で確認 | Cuốn sách đó đã làm thay đổi 【nhân sinh quan】 của tôi. | その本は私の【人生観】を変えた。 | 1 | 正しい |
| A10 / `w12976:vi:card` | hạ sĩ quan / 文脈で確認 | Anh ấy vừa hoàn thành khóa huấn luyện và được phong quân hàm 【hạ sĩ quan】. | 彼は訓練課程を修了し、【下士官】の階級を授与されたばかりだ。 | 1 | 正しい |
| A11 / `w00127:vi:card` | công tác / 公務、業務、出張 | Tuần sau bố tôi đi 【công tác】. | 来週、父は【出張】に行く。 | 1 | 正しい |
| A12 / `w10520:vi:card` | ngụ ngôn / 文脈で確認 | Truyện 【ngụ ngôn】 thường mượn hình ảnh loài vật để gửi gắm bài học đạo đức. | 【寓話】はよく動物の姿を借りて道徳的な教訓を伝える。 | 1 | 正しい |
| A13 / `w12314:vi:card` | dẫn độ / 文脈で確認 | Hai nước đã ký hiệp định về việc 【dẫn độ】 tội phạm. | 両国は犯罪人の【引き渡し】に関する協定に署名した。 | 1 | 正しい |
| A14 / `w12374:vi:card` | tức vị / 文脈で確認 | Vị hoàng đế trẻ tuổi 【tức vị】 khi mới mười lăm tuổi. | 若き皇帝はわずか十五歳で【即位した】。 | 1 | 正しい |
| A15 / `w02692:vi:card` | lợi ích / 文脈で確認 | Tập thể dục đều đặn mang lại nhiều 【lợi ích】 cho sức khỏe. | 規則正しい運動は健康に多くの【利益】をもたらす。 | 1 | 正しい |
| A16 / `w05162:vi:card` | Hiệp hội / 文脈で確認 | 【Hiệp hội】 các doanh nghiệp vừa và nhỏ sẽ tổ chức hội nghị vào tuần tới. | 中小企業【協会】は来週、会議を開催する予定だ。 | 1 | 正しい |
| A17 / `w03511:vi:card` | quang tuyến / 文脈で確認 | Các bác sĩ sử dụng 【quang tuyến】 để chẩn đoán những tổn thương bên trong cơ thể. | 医師は体内の損傷を診断するために【光線】を使用する。 | 1 | 正しい |
| A18 / `w10949:vi:card` | tự lực cánh sinh / 文脈で確認 | Sau chiến tranh, người dân đã nêu cao tinh thần 【tự lực cánh sinh】 để xây dựng lại quê hương. | 戦後、人々は【自力更生】の精神を高く掲げて故郷を再建した。 | 1 | 正しい |
| A19 / `w12947:vi:card` | minh quân / 文脈で確認 | Sử sách ghi nhận ông là một vị 【minh quân】 luôn hết lòng vì bách tính. | 歴史書は彼を常に民のために尽くした【明君】として記録している。 | 1 | 正しい |
| A20 / `w09190:vi:card` | thụ lý / 文脈で確認 | Tòa án nhân dân tỉnh đã chính thức 【thụ lý】 hồ sơ vụ kiện tranh chấp đất đai này. | 省の人民裁判所は、この土地紛争訴訟の書類を正式に【受理した】。 | 1 | 正しい |
| A21 / `w03589:vi:card` | kiểm nghiệm / 文脈で確認 | Các mẫu thực phẩm đã được gửi đến phòng thí nghiệm để 【kiểm nghiệm】. | 食品サンプルは【検査】のため研究所に送られた。 | 1 | 正しい |
| A22 / `w11459:vi:card` | duy vật / 文脈で確認 | Theo quan điểm 【duy vật】, thế giới vật chất tồn tại khách quan và độc lập với ý thức. | 【唯物論】の観点によれば、物質世界は意識から独立して客観的に存在する。 | 1 | 正しい |
| A23 / `w02010:vi:card` | vệ sinh / 文脈で確認 | Chúng ta cần giữ gìn 【vệ sinh】 chung ở nơi công cộng. | 私たちは公共の場で【公衆衛生】を保つ必要があります。 | 1 | 範囲が広い |
| A24 / `w01680:vi:card` | khắc phục / 文脈で確認 | Thợ điện đang cố gắng 【khắc phục】 sự cố mất điện do bão. | 電気技師が台風による停電トラブルの【復旧】に努めている。 | 1 | 正しい |
| A25 / `w12660:vi:card` | nhật san / 文脈で確認 | Thư viện lưu trữ đầy đủ các số của tờ 【nhật san】 này từ những năm đầu thế kỷ trước. | 図書館には、前世紀初頭からのこの【日刊紙】のバックナンバーがすべて保管されている。 | 1 | 正しい |
| A26 / `w08885:vi:card` | như ý / 文脈で確認 | Dịp năm mới, mọi người thường chúc nhau vạn sự 【như ý】. | 新年には、皆が互いに【万事うまくいく】ようにと祈り合う。 | 1 | 範囲が広い |
| A27 / `w11278:vi:card` | bá tước / 文脈で確認 | Nhân vật chính trong cuốn tiểu thuyết cổ điển này là một vị 【bá tước】 giàu có. | この古典小説の主人公は裕福な【伯爵】だ。 | 1 | 正しい |
| A28 / `w12403:vi:card` | nguyên sinh / 文脈で確認 | Khu rừng 【nguyên sinh】 này là nơi sinh sống của nhiều loài động vật quý hiếm. | この【原生】林は多くの希少な動物の生息地となっている。 | 1 | 正しい |
| A29 / `w07467:vi:card` | giảo hoạt / 文脈で確認 | Trong truyện ngụ ngôn, con cáo thường là nhân vật có tính cách 【giảo hoạt】. | 寓話の中で、キツネはたいてい【ずる賢い】性格のキャラクターとして描かれる。 | 1 | 正しい |
| A30 / `w09404:vi:card` | thản nhiên / 文脈で確認 | Dù gặp chuyện bất ngờ, anh ấy vẫn giữ thái độ 【thản nhiên】 như không có gì. | 思いがけない出来事に遭っても、彼は何事もなかったかのように【平然と】していた。 | 1 | 正しい |
| A31 / `w12901:vi:card` | sĩ tử / 文脈で確認 | Hàng nghìn 【sĩ tử】 trên cả nước đang tích cực ôn luyện cho kỳ thi đại học. | 全国の何千人もの【受験生】が大学入試に向けて懸命に勉強している。 | 1 | 正しい |
| A32 / `w12883:vi:card` | điện giải / 文脈で確認 | Khi tập thể thao ra nhiều mồ hôi, bạn nên uống nước bù 【điện giải】 để cơ thể đỡ mệt. | 運動してたくさん汗をかいたときは、疲れを和らげるために【電解質】飲料を飲むとよい。 | 1 | 正しい |
| A33 / `w01912:vi:card` | thị trường / 文脈で確認 | Giá cả trên 【thị trường】 đang có nhiều biến động. | 【市場】の価格は大きく変動している。 | 1 | 正しい |
| A34 / `w12885:vi:card` | an sinh / 福祉、厚生（社会保障など） | Chính phủ đã chi hàng nghìn tỷ đồng cho hệ thống 【an sinh】 xã hội để hỗ trợ người thất nghiệp. | 政府は失業者を支援するため、【社会保障】制度に数兆ドンを支出した。 | 1 | 正しい |
| A35 / `w07610:vi:card` | tinh tế / 文脈で確認 | Hoa văn trên chiếc bình gốm cổ được chạm khắc vô cùng 【tinh tế】. | 古い陶器の壺の模様は、極めて【繊細に】彫られている。 | 1 | 正しい |
| A36 / `w05284:vi:card` | Nhạc khúc / 文脈で確認 | 【Nhạc khúc】 cổ điển này luôn mang lại cảm giác bình yên cho người nghe. | このクラシックの【楽曲】は、聴く人にいつも穏やかな気持ちをもたらす。 | 1 | 正しい |
| A37 / `w03954:vi:card` | đào tẩu / 文脈で確認 | Kẻ trộm đã nhanh chóng 【đào tẩu】 trước khi cảnh sát kịp có mặt. | 泥棒は警察が到着する前に素早く【逃走した】。 | 1 | 正しい |
| A38 / `w09800:vi:card` | vật thể / 文脈で確認 | Các nhà thiên văn vừa phát hiện một 【vật thể】 lạ bay gần Trái Đất. | 天文学者たちは地球の近くを飛行する奇妙な【物体】を発見した。 | 1 | 正しい |
| A39 / `w12882:vi:card` | Điện từ học / 文脈で確認 | 【Điện từ học】 là một nhánh quan trọng của vật lý nghiên cứu về điện trường và từ trường. | 【電磁気学】は、電場と磁場について研究する物理学の重要な一分野である。 | 1 | 正しい |
| A40 / `w08570:vi:card` | bồ tát / 文脈で確認 | Ngôi chùa cổ này có một pho tượng 【bồ tát】 bằng gỗ rất đẹp. | この古い寺院には、とても美しい木彫りの【菩薩】像がある。 | 1 | 正しい |
| A41 / `w09453:vi:card` | đề nghị / 文脈で確認 | Tôi muốn 【đề nghị】 một phương án mới để giải quyết vấn đề này. | この問題を解決するために、新しい案を【提案したい】と思います。 | 1 | 正しい |
| A42 / `w03050:vi:card` | học vấn / 文脈で確認 | Ông ấy là một người có 【học vấn】 sâu rộng và rất khiêm tốn. | 彼は深い【学識】を持ち、とても謙虚な人物だ。 | 1 | 正しい |
| A43 / `w03409:vi:card` | địa hình / 文脈で確認 | Vùng này có 【địa hình】 đồi núi hiểm trở nên việc làm đường rất vất vả. | この地域は険しい山岳【地形】のため、道路の建設が非常に大変だ。 | 1 | 正しい |
| A44 / `w07106:vi:card` | hồ đồ / 愚かである、道理がわからない、ぼんやりしている | Chưa tìm hiểu rõ sự việc mà đã vội trách mắng người khác là rất 【hồ đồ】. | 事情もよく調べずに軽々しく他人を責めるのは非常に【愚か】なことだ。 | 1 | 正しい |
| A45 / `w03658:vi:card` | khống chế / 文脈で確認 | Lực lượng cứu hỏa đã nhanh chóng 【khống chế】 được đám cháy sau hai giờ. | 消防隊は2時間後に火災を迅速に【鎮圧した】。 | 1 | 正しい |
| A46 / `w05385:vi:card` | Tổng bộ / 文脈で確認 | 【Tổng bộ】 của tổ chức quốc tế này được đặt tại một thành phố lớn ở châu Âu. | この国際機関の【本部】はヨーロッパの大都市に置かれている。 | 1 | 正しい |
| A47 / `w03268:vi:card` | bất hạnh / 文脈で確認 | Quỹ từ thiện này được lập ra để giúp đỡ những trẻ em có hoàn cảnh 【bất hạnh】. | この慈善基金は、【不遇な】境遇にある子供たちを助けるために設立された。 | 1 | 正しい |
| A48 / `w08846:vi:card` | nhân từ / 文脈で確認 | Bà ngoại tôi là một người phụ nữ hiền lành và 【nhân từ】. | 私の母方の祖母は、穏やかで【慈悲深い】女性だ。 | 1 | 正しい |
| A49 / `w08624:vi:card` | khí tài / 文脈で確認 | Các đơn vị quân đội thường xuyên kiểm tra và bảo dưỡng trang thiết bị, 【khí tài】 quân sự. | 軍の各部隊は、軍事装備や【器材】の点検と整備を定期的に行っている。 | 1 | 正しい |
| A50 / `w03250:vi:card` | biên tập / 文脈で確認 | Ban 【biên tập】 đã làm việc suốt tuần để kịp ra mắt số báo đặc biệt này. | 【編集部】は、この特別号の発行に間に合わせるため一週間ずっと働いた。 | 1 | 範囲が広い |
| A51 / `w11106:vi:card` | thoát y / 文脈で確認 | Cảnh sát vừa kiểm tra một quán rượu có biểu diễn múa 【thoát y】. | 警察は【ストリップショー】を行っていた酒場を立ち入り検査した。 | 1 | 範囲が広い |
| A52 / `w01171:vi:card` | anh văn / 文脈で確認 | Em trai tôi học rất giỏi môn 【anh văn】. | 私の弟は【英語】の科目がとても得意だ。 | 1 | 正しい |
| A53 / `w12849:vi:card` | cổ tự / 文脈で確認 | Ngôi 【cổ tự】 nằm khuất trên sườn núi này đã có lịch sử hơn năm trăm năm. | 山の斜面にひっそりと佇むこの【古寺】には、500年以上の歴史がある。 | 1 | 正しい |
| A54 / `w04607:vi:card` | cô nhi / 文脈で確認 | Đoàn từ thiện đã quyên góp tiền để xây dựng lại 【cô nhi】 viện này. | 慈善団体はこの【孤児】院を再建するために資金を募った。 | 1 | 正しい |
| A55 / `w03440:vi:card` | phát hành / 文脈で確認 | Nhà xuất bản sẽ 【phát hành】 cuốn tiểu thuyết mới vào đầu tháng tới. | 出版社は来月初めに新しい小説を【発行する】予定だ。 | 1 | 正しい |
| A56 / `w00918:vi:card` | bình đẳng / 文脈で確認 | Mọi công dân đều 【bình đẳng】 trước pháp luật. | すべての市民は法の下に【平等】である。 | 1 | 正しい |
| A57 / `w03899:vi:card` | thế lực / 文脈で確認 | Hai gia tộc lớn đã tranh giành 【thế lực】 suốt nhiều thập kỷ. | 二つの大きな一族は数十年にわたって【勢力】を争った。 | 1 | 正しい |
| A58 / `w12394:vi:card` | phục thù / 文脈で確認 | Nhân vật chính trong truyện đã dành cả đời để 【phục thù】. | 物語の主人公は【復讐】のために生涯を捧げた。 | 1 | 正しい |
| A59 / `w05579:vi:card` | biên cương / 文脈で確認 | Các chiến sĩ ngày đêm canh giữ vùng 【biên cương】 của Tổ quốc. | 兵士たちは昼夜を問わず祖国の【国境地帯】を守っている。 | 1 | 正しい |
| A60 / `w12810:vi:card` | tuyệt thế / 文脈で確認 | Trong tiểu thuyết võ hiệp, nhân vật chính thường vô tình học được võ công 【tuyệt thế】. | 武侠小説では、主人公が偶然に【絶世】の武術を身につけることがよくある。 | 1 | 正しい |
| A61 / `w11366:vi:card` | lưu huỳnh / 文脈で確認 | Khu vực suối nước nóng này có mùi 【lưu huỳnh】 khá nồng. | この温泉地帯は【硫黄】のにおいがかなり強い。 | 1 | 正しい |
| A62 / `w03084:vi:card` | nhất trí / 文脈で確認 | Tất cả các thành viên trong nhóm đều 【nhất trí】 với kế hoạch này. | グループのメンバー全員がこの計画に【一致して】賛成した。 | 1 | 正しい |
| A63 / `w10051:vi:card` | tính mệnh / 文脈で確認 | Các bác sĩ đã nỗ lực hết sức để cứu nguy 【tính mệnh】 cho bệnh nhân. | 医師たちは患者の【命】を救うために全力を尽くした。 | 1 | 正しい |
| A64 / `w01716:vi:card` | liên hệ / 文脈で確認 | Nếu có thắc mắc, xin vui lòng 【liên hệ】 với bộ phận chăm sóc khách hàng. | ご不明な点があれば、カスタマーサポートまで【ご連絡】ください。 | 1 | 正しい |
| A65 / `w02192:vi:card` | chủ ý / 故意に、意図的に | Anh ấy 【chủ ý】 đến sớm để chuẩn bị phòng họp. | 彼は会議室を準備するために【意図的に】早く来た。 | 1 | 正しい |
| A66 / `w04073:vi:card` | học giả / 文脈で確認 | Nhiều 【học giả】 quốc tế đã đến tham dự hội thảo khoa học lịch sử năm nay. | 多くの国際的な【学者】が今年の歴史学シンポジウムに出席した。 | 1 | 正しい |
| A67 / `w02239:vi:card` | bách hóa / 文脈で確認 | Ngày xưa người dân thường xếp hàng mua nhu yếu phẩm ở cửa hàng 【bách hóa】. | 昔、人々はよく【百貨店】で生活必需品を買うために列に並んだ。 | 1 | 範囲が広い |
| A68 / `w12484:vi:card` | hiểm ác / 文脈で確認 | Nhân vật phản diện trong bộ phim này có những âm mưu vô cùng 【hiểm ác】. | この映画の悪役は、極めて陰険で【邪悪な】陰謀を企てている。 | 1 | 正しい |
| A69 / `w03445:vi:card` | phồn vinh / 文脈で確認 | Giao thương phát triển đã mang lại sự 【phồn vinh】 cho thành phố cảng này. | 貿易の発展がこの港町に【繁栄】をもたらした。 | 1 | 正しい |
| A70 / `w01160:vi:card` | ý kiến / 文脈で確認 | Mọi người đều đồng ý với 【ý kiến】 của anh ấy. | 全員が彼の【意見】に賛成した。 | 1 | 正しい |
| A71 / `w08587:vi:card` | kỳ tích / 文脈で確認 | Đội tuyển đã tạo nên 【kỳ tích】 khi giành chiến thắng ở những phút cuối cùng của trận đấu. | 代表チームは試合終了間際に勝利を収め、【奇跡】を起こした。 | 1 | 正しい |
| A72 / `w01392:vi:card` | đại sứ quán / 文脈で確認 | Tôi phải đến 【đại sứ quán】 để làm thủ tục xin thị thực. | ビザの申請手続きをするために【大使館】へ行かなければならない。 | 1 | 正しい |
| A73 / `w02621:vi:card` | kết cấu / 構造、構成 | Kỹ sư đang kiểm tra lại 【kết cấu】 của cây cầu mới. | 技師が新しい橋の【構造】を再点検している。 | 1 | 正しい |
| A74 / `w11030:vi:card` | bảo toàn / 文脈で確認 | Ngân hàng cam kết 【bảo toàn】 vốn cho người gửi tiền. | 銀行は預金者の元本を【保全する】ことを約束している。 | 1 | 正しい |
| A75 / `w05145:vi:card` | tiên phong / 文脈で確認 | Công ty này luôn đi 【tiên phong】 trong việc ứng dụng công nghệ xanh vào sản xuất. | この会社は生産に環境技術を応用することにおいて常に【先駆者】となっている。 | 1 | 正しい |
| A76 / `w12461:vi:card` | thủy lực / 文脈で確認 | Chiếc máy xúc này hoạt động nhờ hệ thống 【thủy lực】 công suất lớn. | このショベルカーは高出力の油圧・【水力】システムによって動く。 | 1 | 範囲が狭い |
| A77 / `w05018:vi:card` | thích đáng / 文脈で確認 | Người lao động làm thêm giờ sẽ được công ty trả mức thù lao 【thích đáng】. | 残業した労働者には、会社から【妥当な】報酬が支払われる。 | 1 | 正しい |
| A78 / `w07529:vi:card` | giải thoát / 文脈で確認 | Lực lượng cứu hộ đã nhanh chóng 【giải thoát】 cho những người mắc kẹt trong thang máy. | 救助隊はエレベーターに閉じ込められた人々を速やかに【救出した】。 | 1 | 正しい |
| A79 / `w04312:vi:card` | Bản chất / 文脈で確認 | 【Bản chất】 của anh ấy rất hiền lành và luôn sẵn lòng giúp đỡ người khác. | 彼は【本来】とても穏やかな性格で、いつも喜んで人助けをする。 | 1 | 正しい |
| A80 / `w04667:vi:card` | ảo tưởng / 文脈で確認 | Chúng ta cần nhìn thẳng vào thực tế chứ đừng mãi sống trong 【ảo tưởng】. | 私たちはいつまでも【幻想】の中に生きていないで、現実を直視する必要がある。 | 1 | 正しい |
| A81 / `w09119:vi:card` | thị uy / 文脈で確認 | Đội quân thắng trận đã tổ chức diễu binh dọc biên giới để 【thị uy】 trước đối phương. | 戦勝軍は相手側に【威力を誇示する】ため、国境沿いで軍事パレードを行った。 | 1 | 正しい |
| A82 / `w12814:vi:card` | đại học sĩ / 文脈で確認 | Dưới thời phong kiến, 【đại học sĩ】 là một chức quan văn có hàm phẩm rất cao. | 封建時代において、【大学士】は非常に品位の高い文官の役職であった。 | 1 | 正しい |
| A83 / `w12792:vi:card` | thì là / 文脈で確認 | Khi nấu canh cá, người miền Bắc thường cho thêm một ít rau 【thì là】 cho thơm. | 魚のスープを作る時、北部の人は香りづけに【ディル】を少し加えることが多い。 | 1 | 正しい |
| A84 / `w05532:vi:card` | bi ai / 文脈で確認 | Tiếng đàn bầu vang lên trong đêm vắng nghe thật 【bi ai】 và da diết. | 静かな夜に響くダンバウの音色は、実に【物悲しく】切ない。 | 1 | 正しい |
| A85 / `w01891:vi:card` | sinh trưởng / 文脈で確認 | Loại cây này 【sinh trưởng】 rất nhanh ở vùng đất ẩm. | この植物は湿った土地でとても速く【成長する】。 | 1 | 正しい |
| A86 / `w07110:vi:card` | hỗ trợ / 文脈で確認 | Công ty có chính sách 【hỗ trợ】 chi phí đi lại cho nhân viên ở xa. | 会社には遠方に住む社員に交通費を【支援する】方針がある。 | 1 | 正しい |
| A87 / `w08714:vi:card` | Thân sinh / 文脈で確認 | 【Thân sinh】 của vị giáo sư ấy vốn là một thầy giáo làng rất mực thanh liêm và mẫu mực. | その教授の【実の親】は、非常に清廉で模範的な村の教師だった。 | 1 | 正しい |
| A88 / `w00522:vi:card` | bang trợ / 助ける、援助する | Quỹ từ thiện đã 【bang trợ】 cho nhiều trẻ mồ côi. | 慈善基金は多くの孤児を【援助】した。 | 1 | 正しい |
| A89 / `w05026:vi:card` | Thủ tướng / 文脈で確認 | 【Thủ tướng】 đã chủ trì cuộc họp bàn về các giải pháp phục hồi kinh tế. | 【首相】は経済回復策について議論する会議を主宰した。 | 1 | 正しい |
| A90 / `w02735:vi:card` | miễn phí / 文脈で確認 | Cửa hàng giao hàng 【miễn phí】 cho đơn từ hai trăm nghìn đồng. | その店は20万ドン以上の注文で【無料】配達してくれる。 | 1 | 正しい |
| A91 / `w05405:vi:card` | tác chiến / 戦闘する、作戦を行う | Các đơn vị đang diễn tập khả năng 【tác chiến】 trong điều kiện thời tiết khắc nghiệt. | 各部隊は厳しい気象条件のもとで【作戦】能力の演習を行っている。 | 1 | 正しい |
| A92 / `w06460:vi:card` | phản diện / 悪役の、否定的な人物像 | Nam diễn viên đã thể hiện rất thành công vai 【phản diện】 độc ác trong bộ phim mới. | その男優は新作映画で冷酷な【悪役】を見事に演じきった。 | 1 | 正しい |
| A93 / `w12659:vi:card` | tuyệt diệu / 文脈で確認 | Bản giao hưởng mang đến cho thính giả những giai điệu 【tuyệt diệu】. | その交響曲は聴衆に【素晴らしい】旋律を届けた。 | 1 | 正しい |
| A94 / `w03556:vi:card` | hồi ức / 文脈で確認 | Những 【hồi ức】 đẹp về tuổi thơ luôn ở trong tim tôi. | 幼い頃の美しい【思い出】はいつも私の心の中にある。 | 1 | 正しい |
| A95 / `w11193:vi:card` | bán kính / 文脈で確認 | Giáo viên yêu cầu học sinh tính diện tích hình tròn khi biết độ dài 【bán kính】. | 教師は【半径】の長さが分かっている円の面積を計算するよう生徒に求めた。 | 1 | 正しい |
| A96 / `w07127:vi:card` | hóa thân / 文脈で確認 | Trong tín ngưỡng dân gian, vị thần này được coi là 【hóa thân】 của lòng từ bi. | 民間信仰において、この神は慈悲の心の【化身】とみなされている。 | 1 | 正しい |
| A97 / `w01831:vi:card` | thủ tiêu / 抹消する、消去する、（暗殺などで）消す | Kẻ phạm tội tìm cách 【thủ tiêu】 tang vật trước khi bị bắt. | 犯人は逮捕される前に証拠品の【抹消】を図った。 | 1 | 正しい |
| A98 / `w12458:vi:card` | cổ kim / 文脈で確認 | Triển lãm lần này trưng bày nhiều tác phẩm nghệ thuật từ 【cổ kim】. | 今回の展覧会では【古今】の多くの芸術作品が展示されている。 | 1 | 正しい |
| A99 / `w12535:vi:card` | thị tộc / 文脈で確認 | Trong xã hội nguyên thủy, những người cùng huyết thống sống chung thành một 【thị tộc】. | 原始社会では、同じ血統の人々が共に暮らして一つの【氏族】を成していた。 | 1 | 正しい |
| A100 / `w01650:vi:card` | tinh thần / 精神、心 | Chuyến đi nghỉ mát giúp mọi người phục hồi 【tinh thần】 sau đợt làm việc. | バカンス旅行のおかげで、皆は仕事の後に【心】をリフレッシュできた。 | 1 | 正しい |
| A101 / `w00068:vi:ff` | đích / まと、標的、〜的 | Mũi tên trúng hồng tâm của 【đích】. | 矢が【的】の真ん中に当たった。 | 1 | 正しい |
| A102 / `w13029:vi:ff` | quản chế / （刑罰・行政処分として）一定の地域に留め置いて行動を監視すること | Sau khi chấp hành xong án phạt tù, bị cáo còn phải chịu hai năm 【quản chế】 tại địa phương. | 懲役刑を終えた後も、被告は地元で2年間の【保護観察】処分を受けなければならない。 | 1 | 正しい |
| A103 / `w00357:vi:ff` | thuyết / 学説、理論 | Đó là một 【thuyết】 khoa học mới. | それは新しい科学の【学説】だ。 | 1 | 正しい |
| A104 / `w02810:vi:ff` | khuyên / 輪、リング、イヤリング・ピアス | Cô ấy đeo một đôi 【khuyên】 bằng bạc rất đẹp. | 彼女はとてもきれいな銀の【ピアス】をつけている。 | 1 | 正しい |
| A105 / `w03459:vi:ff` | phong / ハンセン病（らい病） | Ngày nay, bệnh 【phong】 hoàn toàn có thể chữa khỏi nếu phát hiện sớm. | 今日では、【ハンセン病】は早期に発見すれば完全に治すことができる。 | 1 | 正しい |
| A106 / `w03385:vi:ff` | đãi / 待つ、もてなす | Cuối tuần này tôi sẽ nấu lẩu để 【đãi】 bạn bè. | 今週末、友人に【ごちそうする】ために鍋料理を作るつもりだ。 | 1 | 正しい |
| A107 / `w00215:vi:ff` | lụy / 巻き添えになる、煩わす | Anh ấy không muốn 【lụy】 đến bạn bè. | 彼は友人に【迷惑をかけ】たくないと思っている。 | 1 | 正しい |
| A108 / `w04844:vi:ff` | mông / 暗い、無知な、こうむる（漢越字義） | Việc mở trường dạy học đã giúp khai 【mông】 cho trẻ em ở vùng sâu. | 学校を開いて教えることは、奥地の子どもたちの【啓蒙】に役立った。 | 1 | 例外にすべき |
| A109 / `w00078:vi:ff` | điểm / 点、地点、点数 | Bài kiểm tra này được mười 【điểm】. | このテストは10【点】だった。 | 1 | 正しい |
| A110 / `w09750:vi:ff` | vô tỷ / 不合理な、無理数（無比）の | Trong bài học toán hôm nay, thầy giáo đã giải thích khái niệm về số 【vô tỷ】. | 今日の数学の授業で、先生は【無理数】の概念について説明した。 | 1 | 範囲が広い |
| A111 / `w04412:vi:ff` | xung / 怒る、対立する、突進する | Các chiến sĩ lập tức 【xung】 phong tiến lên phía trước khi có hiệu lệnh. | 兵士たちは合図が出るとただちに前方へ【突撃した】。 | 1 | 正しい |
| A112 / `w13197:vi:ff` | vong mạng / 命知らず、死を恐れない | Tên cướp đã liều lĩnh chống trả một cách 【vong mạng】 khi bị cảnh sát bao vây. | 強盗犯は警察に包囲されると、【命知らずにも】無謀な抵抗をした。 | 1 | 正しい |
| A113 / `w00115:vi:ff` | Cán / （道具の）柄、幹、担当する | 【Cán】 của con dao này làm bằng gỗ. | この包丁の【柄】は木でできている。 | 1 | 正しい |
| A114 / `w03157:vi:ff` | trận / 戦闘、試合、ひとしきり | Tối qua tôi đã xem một 【trận】 bóng đá rất hay. | 昨夜、私はとても面白いサッカーの【試合】を見た。 | 1 | 正しい |
| A115 / `w09963:vi:ff` | tiểu nhân / 度量が狭く執念深い人 | Kẻ 【tiểu nhân】 thường tìm cách nói xấu sau lưng người khác để trục lợi cá nhân. | 【度量の狭い悪人】は、私利を得るために他人の陰口を叩く方法を探しがちだ。 | 1 | 正しい |
| A116 / `w00038:vi:ff` | sai / 間違い、差、遣わす | Câu trả lời này 【sai】 rồi. | この答えは【間違って】いる。 | 1 | 正しい |
| A117 / `w13099:vi:ff` | thương hội / 商人組合、商工会議所（旧） | Các thương nhân thời đó đã lập ra 【thương hội】 để bảo vệ quyền lợi buôn bán chung. | 当時の商人たちは共通の商業権益を守るために【商人組合】を設立した。 | 1 | 正しい |
| A118 / `w13137:vi:ff` | đại danh / 高い名声、地名（大名府） | Tôi đã nghe 【đại danh】 của vị học giả này từ lâu nhưng nay mới được gặp. | この学者の高い【名声】はかねてより伺っていたが、今日ようやくお会いできた。 | 1 | 正しい |
| A119 / `w13092:vi:ff` | xuất thế / 俗世を離れて隠遁・出家する | Vị thiền sư đã chọn lối sống 【xuất thế】 để xa lánh bụi trần. | その禅師は俗世の塵から離れるため、【出家隠遁】の生き方を選んだ。 | 1 | 正しい |
| A120 / `w13166:vi:ff` | nội tuyến / 敵陣に潜入したスパイ・内通者 | Nhờ có người làm 【nội tuyến】 trong đồn địch, quân ta đã nắm rõ kế hoạch của chúng. | 敵の陣地内に【内通者】がいたおかげで、味方は彼らの計画を正確に把握した。 | 1 | 正しい |
| A121 / `w13060:vi:ff` | hành sự / 計画された行動を実行する、事を運ぶ | Trong tình huống nguy cấp này, chúng ta phải hết sức bình tĩnh và tùy cơ 【hành sự】. | この緊急事態においては、私たちは極めて冷静になり、臨機応変に【行動し】なければならない。 | 1 | 正しい |
| A122 / `w11341:vi:ff` | lạm phát / インフレーション、通貨膨張 | Ngân hàng trung ương đã tăng lãi suất để kiềm chế 【lạm phát】 và ổn định giá cả. | 中央銀行は【インフレ】を抑制し物価を安定させるために金利を引き上げた。 | 1 | 正しい |
| A123 / `w13079:vi:ff` | tự tu / 自分の欠点を自ら改め修養すること | Mỗi người cần biết 【tự tu】 để sửa đổi những lỗi lầm của bản thân. | 誰もが自分自身の過ちを改めるために【自ら修養する】ことを知る必要がある。 | 1 | 正しい |
| A124 / `w06340:vi:ff` | đậu / （車などを）停める、留まる | Tài xế không được phép 【đậu】 xe trước cổng bệnh viện vào giờ cao điểm. | 運転手はラッシュアワーに病院の門の前に【駐車して】はならない。 | 1 | 正しい |
| A125 / `w00094:vi:ff` | đối / 対抗する、向かい合う、対 | Họ ngồi 【đối】 mặt nhau. | 彼らは【向かい合って】座った。 | 1 | 正しい |
| A126 / `w00200:vi:ff` | khảo / 調べる、研究する、試験する | Thầy giáo đang 【khảo】 bài học sinh. | 先生が生徒に【口頭試問】をしている。 | 1 | 正しい |
| A127 / `w13208:vi:ff` | dương liễu / モクマオウ（木麻黄） | Hàng cây 【dương liễu】 trồng dọc bờ biển giúp chắn gió bão và giữ cát rất tốt. | 海岸沿いに植えられた【モクマオウ】の並木は、暴風を防ぎ砂を留めるのにとても役立つ。 | 1 | 正しい |
| A128 / `w07704:vi:ff` | quyển / 輪、一定の範囲、家畜の囲い | Khí 【quyển】 bao quanh Trái Đất giúp bảo vệ sinh vật khỏi bức xạ mặt trời. | 地球を取り巻く【大気圏】は、太陽放射から生物を守るのに役立っている。 | 1 | 範囲が広い |
| A129 / `w03262:vi:ff` | Bác sĩ / 医者 | 【Bác sĩ】 khuyên tôi nên uống nhiều nước và nghỉ ngơi ở nhà. | 【医者】は私に、水をたくさん飲んで家で休むよう勧めた。 | 1 | 正しい |
| A130 / `w13122:vi:ff` | tiếp chiến / 攻めてきた敵を迎え撃つ、交戦する。 | Đơn vị bộ binh đã nhanh chóng tiến lên 【tiếp chiến】 khi quân địch vừa vượt biên giới. | 敵軍が国境を越えるとすぐに、歩兵部隊は速やかに前進して【迎え撃った】。 | 1 | 正しい |
| A131 / `w00687:vi:ff` | cương / かたい、強い | Ông ấy là người có tính cách 【cương】 trực. | 彼は【剛直】な性格の人だ。 | 1 | 範囲が広い |
| A132 / `w13061:vi:ff` | giảng nghĩa / 語句や文章の意味を解説すること | Thầy giáo đã 【giảng nghĩa】 từ khó này rất dễ hiểu. | 先生はこの難しい言葉の【意味】をとても分かりやすく解説した。 | 1 | 範囲が狭い |
| A133 / `w10088:vi:ff` | hứa / 約束する | Anh ấy đã 【hứa】 sẽ mua tặng con gái một chiếc xe đạp vào dịp sinh nhật. | 彼は誕生日に娘へ自転車を買ってあげると【約束した】。 | 1 | 正しい |
| A134 / `w03425:vi:ff` | động / 洞窟、ほら穴 | Đoàn du khách đang khám phá một cái 【động】 tự nhiên rất lớn. | 観光客の一団は、とても大きな自然の【洞窟】を探検している。 | 1 | 正しい |
| A135 / `w03178:vi:ff` | chủng / 種類、種族 | Nhà khoa học đã phát hiện một biến 【chủng】 vi rút mới. | 科学者は新しいウイルスの変異【株】を発見した。 | 1 | 正しい |
| A136 / `w13057:vi:ff` | công quán / （歴史）巡察中の役人専用の宿舎 | Thời phong kiến, các quan ngự sử đi tuần thú thường nghỉ đêm tại 【công quán】 của triều đình. | 封建時代、巡察に出た御史官たちは朝廷の【公館】で夜を明かすのが常だった。 | 1 | 正しい |
| A137 / `w09905:vi:ff` | hương thân / 村や県の知識人・名士層 | Thời xưa, các bậc 【hương thân】 thường đứng ra phân xử những việc tranh chấp trong làng. | 昔は、村の【名士】たちが前に出て村内の争い事を裁定していた。 | 1 | 正しい |
| A138 / `w00055:vi:ff` | tòng / 従う、従〜（官位の階級） | Thời xưa có câu xuất giá 【tòng】 phu. | 昔は「嫁いでは夫に【従う】」という言葉があった。 | 1 | 正しい |
| A139 / `w00017:vi:ff` | bao tử / 胎児、未熟な果実、胃袋 | Anh ấy bị đau 【bao tử】 vì ăn đồ chua. | 彼は酸っぱいものを食べて【胃】が痛くなった。 | 1 | 正しい |
| A140 / `w00163:vi:ff` | hội / 祭り、集会、協会 | Làng tôi mở 【hội】 vào mùa xuân. | 私の村では春に【祭り】が開かれる。 | 1 | 正しい |
| A141 / `w01775:vi:ff` | niệm / 口の中で唱える、思う | Bà cụ ngồi 【niệm】 Phật trong ngôi chùa yên tĩnh. | 老婦人は静かな寺で座って【念仏を唱えて】いる。 | 1 | 範囲が広い |
| A142 / `w13177:vi:ff` | phiên hiệu / 軍の部隊の数字による呼称 | Sư đoàn bộ binh mang 【phiên hiệu】 308 được thành lập trong thời kỳ kháng chiến. | 第308という【部隊番号】を持つ歩兵師団は、抗戦期に設立された。 | 1 | 正しい |
| A143 / `w02766:vi:ff` | bàn / 机、テーブル、台 | Cả nhà tôi đang ngồi ăn cơm quanh 【bàn】. | 私の家族はみんな【食卓】を囲んでご飯を食べている。 | 1 | 正しい |
| A144 / `w13115:vi:ff` | thủy đạo / 河川や海の航路 | Tàu chở hàng lớn phải đi đúng 【thủy đạo】 để không bị mắc cạn trên sông. | 大型貨物船は川で座礁しないよう、正しい【水路】を通らなければならない。 | 1 | 正しい |
| A145 / `w13270:vi:ff` | đại bại / 大差で負けること、惨敗 | Đội bóng chủ nhà đã phải chịu một trận 【đại bại】 với tỷ số cách biệt trên sân cỏ. | ホームのサッカーチームはピッチ上で大差をつけられ、【惨敗】を喫した。 | 1 | 正しい |
| A146 / `w13082:vi:ff` | xã viên / 協同組合（合作社）の組合員 | Các 【xã viên】 của hợp tác xã nông nghiệp đang cùng nhau thu hoạch lúa. | 農業協同組合の【組合員】たちが一緒に稲を収穫している。 | 1 | 正しい |
| A147 / `w01434:vi:ff` | đốn / 荒廃した、堕落した | Kỷ cương trong quân đội lúc bấy giờ vô cùng rệu rã và 【đốn】 mạt. | 当時の軍の規律は極めて緩み、【堕落して】いた。 | 1 | 正しい |
| A148 / `w03756:vi:ff` | bồn / 浴槽、水槽、植木鉢 | Tối nào tôi cũng thích ngâm mình trong 【bồn】 nước ấm để thư giãn. | 私は毎晩、リラックスするために温かい【浴槽】に浸かるのが好きだ。 | 1 | 正しい |
| A149 / `w13151:vi:ff` | định số / 定められた運命・宿命 | Bà cụ tin rằng cuộc đời giàu nghèo hay sướng khổ đều do 【định số】 của trời. | お婆さんは人生の貧富や幸不幸はすべて天の【定めた運命】によるものだと信じている。 | 1 | 正しい |
| A150 / `w02322:vi:ff` | xung / 激昂する、怒る、突進する | Nghe tin bị lừa tiền, anh ấy nổi 【xung】 lên. | お金をだまし取られたと聞いて、彼は【激怒した】。 | 1 | 正しい |
| A151 / `w01361:vi:ff` | thành / 城壁、城 | Bức tường 【thành】 cổ này được xây bằng đá. | この古い【城壁】は石で造られている。 | 1 | 正しい |
| A152 / `w05322:vi:ff` | trấn / （昔の）行政区画の単位、鎮める | Dưới thời phong kiến, vùng đất biên giới này từng là một 【trấn】 quan trọng. | 封建時代、この国境地域はかつて重要な【鎮】であった。 | 1 | 正しい |
| A153 / `w10079:vi:ff` | hư / 壊れて使えない、空虚な | Chiếc quạt điện cũ trong phòng đã bị 【hư】 nên tôi phải mang đi sửa. | 部屋の古い扇風機が【壊れて】しまったので、修理に持って行かなければならない。 | 1 | 正しい |
| A154 / `w02138:vi:ff` | chiếu / 照らす、映す、照らし合わせる | Ánh nắng buổi sáng 【chiếu】 qua cửa sổ phòng học. | 朝の陽射しが教室の窓から【差し込んで】いる。 | 1 | 正しい |
| A155 / `w11334:vi:ff` | phiêu lưu / 冒険する、無謀なことをする、放浪する | Chàng trai trẻ thích một mình xách ba lô đi 【phiêu lưu】 khắp những vùng núi cao. | その青年は一人でリュックを背負い、高い山々を【冒険して】回るのが好きだ。 | 1 | 正しい |
| A156 / `w13043:vi:ff` | cần vụ / 幹部の身の回りの世話をする当番兵・従卒 | Anh lính 【cần vụ】 luôn chuẩn bị chu đáo quần áo và bữa ăn cho vị chỉ huy. | 【当番兵】はいつも指揮官のために衣服や食事を丁寧に準備している。 | 1 | 正しい |
| A157 / `w08408:vi:ff` | nương / 若い女性、婦人 | Trong truyện cổ tích, vị công tử đã đem lòng yêu một cô 【nương】 hiền lành. | 昔話の中で、若君は心優しい【娘】に恋をした。 | 1 | 正しい |
| A158 / `w00768:vi:ff` | giảng / 講義する、詳しく説明する | Cô giáo đang 【giảng】 bài cho học sinh. | 先生が生徒に授業で【説明】している。 | 1 | 正しい |
| A159 / `w07031:vi:ff` | hạch / リンパ節、しこり、核 | Khi bị viêm họng nặng, tôi thấy nổi một cục 【hạch】 nhỏ ở dưới cằm. | ひどい喉の炎症を起こしたとき、あごの下に小さな【リンパ節の腫れ】ができた。 | 1 | 正しい |
| A160 / `w13065:vi:ff` | hợp ý / 自分の意にかなう、気に入る | Tôi đã chọn được một chiếc áo khoác rất 【hợp ý】 mình. | 私はとても【気に入った】コートを1着選ぶことができた。 | 1 | 正しい |
| A161 / `w13255:vi:ff` | giáo đầu / 伝統演劇（トゥオン、チェオ）の開演前の口上 | Trước khi vào vở chèo chính, diễn viên ra sân khấu hát phần 【giáo đầu】 để chào khán giả. | チェオの本編に入る前に、役者が舞台に出て観客に挨拶する【開演の口上】を歌う。 | 1 | 正しい |
| A162 / `w01113:vi:ff` | tín / 信義、信頼 | Làm ăn phải giữ chữ 【tín】. | 商売をするには【信義】を守らなければならない。 | 1 | 正しい |
| A163 / `w00637:vi:ff` | điếm / 店、宿屋、（俗に）売春婦 | Họ dừng chân nghỉ đêm tại một quán 【điếm】 ven đường. | 彼らは道端の【旅籠】で足を止めて一夜を明かした。 | 1 | 正しい |
| A164 / `w10201:vi:ff` | nghiệm / （方程式の）解、検証する | Em hãy tìm tất cả các 【nghiệm】 nguyên dương của phương trình bậc hai trên bảng. | 黒板にある二次方程式のすべての正の整数【解】を求めなさい。 | 1 | 正しい |
| A165 / `w13098:vi:ff` | nữ lưu / （古風）女性全般 | Cuốn tiểu thuyết cũ này ca ngợi vẻ đẹp và đức hạnh của bậc 【nữ lưu】 thời xưa. | この古い小説は、昔の【女性】たちの美しさと徳を称えている。 | 1 | 正しい |
| A166 / `w09239:vi:ff` | suất / 割り当て分、比率、率いる | Nhà máy đã đầu tư máy móc mới để nâng cao năng 【suất】 lao động. | 工場は労働【生産性】を高めるために新しい機械に投資した。 | 1 | 例外にすべき |
| A167 / `w03019:vi:ff` | hạng / 等級、ランク、部門 | Đội tuyển của chúng tôi xếp 【hạng】 nhì giải đấu. | 私たちのチームは大会で2【位】になった。 | 1 | 正しい |
| A168 / `w00824:vi:ff` | khắc / 打ち勝つ、克服する | Nhu có thể thắng cương, yếu có thể 【khắc】 mạnh. | 柔は剛に【勝ち】、弱は強を制することができる。 | 1 | 別の語 |
| A169 / `w08466:vi:ff` | bào / かんな（木工道具）、かんなで削る | Người thợ mộc đang dùng cái 【bào】 để làm nhẵn mặt tấm gỗ thông. | 大工は【かんな】を使って松の板の表面を滑らかにしている。 | 1 | 正しい |
| A170 / `w00135:vi:ff` | hoàn / 帰る、返す | Shop sẽ 【hoàn】 tiền cho khách. | 店は客に【返金】する。 | 1 | 範囲が広い |
| A171 / `w13148:vi:ff` | thông đạt / 物事に深く通じること、すべてを理解していること | Học giả ấy 【thông đạt】 cả văn học cổ điển phương Đông lẫn triết học phương Tây. | その学者は東洋の古典文学にも西洋の哲学にも深く【通じて】いる。 | 1 | 正しい |
| A172 / `w01782:vi:ff` | phách / 拍子木（伝統音楽の打楽器）、拍 | Người ca nương vừa hát vừa gõ 【phách】 rất nhịp nhàng. | 歌い手は歌いながら調子よく【拍子木】を打ち鳴らした。 | 1 | 正しい |
| A173 / `w02582:vi:ff` | hệ / 系統、システム（漢越字義はつなぐ・系） | Anh ấy theo học 【hệ】 đào tạo từ xa. | 彼は通信教育【課程】で学んでいる。 | 1 | 正しい |
| A174 / `w09380:vi:ff` | thai / 胎児、胎 | Bác sĩ siêu âm cho biết 【thai】 đang phát triển rất khỏe mạnh và bình thường. | 超音波検査をした医師は、【胎児】がとても健康かつ順調に育っていると伝えた。 | 1 | 正しい |
| A175 / `w13117:vi:ff` | tính hạnh / 良い気立て・品行 | Cô ấy được mọi người quý mến nhờ 【tính hạnh】 hiền lành và chăm chỉ. | 彼女は穏やかで勤勉な良い【気立て】のおかげで皆に愛されている。 | 1 | 正しい |
| A176 / `w13189:vi:ff` | phục dịch / 主人や目上の人のために肉体労働で仕えること | Trong xã hội phong kiến, kẻ hầu phải 【phục dịch】 vất vả trong nhà các quan lớn. | 封建社会では、召使いは高官の屋敷で過酷な労働をして【仕え】なければならなかった。 | 1 | 正しい |
| A177 / `w07510:vi:ff` | kiếp / （仏教の輪廻における）一生、前世・来世の世、苦難の多い人生 | Bà lão thở dài khi nhớ lại những năm tháng cơ cực trong 【kiếp】 người. | 老婆は人の【一生】における苦難の歳月を思い返してため息をついた。 | 1 | 正しい |
| A178 / `w13219:vi:ff` | lao tác / 粘り強く働くこと | Người nông dân phải 【lao tác】 vất vả ngoài đồng suốt từ sáng sớm đến chiều tối. | 農民は早朝から夕方までずっと野良で粘り強く【働かなければ】ならない。 | 1 | 正しい |
| A179 / `w00130:vi:ff` | quý / 貴い、貴重な | Thời gian là thứ rất 【quý】. | 時間はとても【貴重】なものだ。 | 1 | 正しい |
| A180 / `w08231:vi:ff` | muộn / 憂鬱、悶える | Những ngày mưa dầm kéo dài khiến tâm trạng anh ấy trở nên phiền 【muộn】. | 長引く雨の日々が、彼の気分を【憂鬱に】させた。 | 1 | 正しい |
| A181 / `w01954:vi:ff` | thang / 煎じ薬、スープ | Thầy thuốc kê cho ông ba 【thang】 thuốc Bắc để sắc uống. | 漢方医は彼に煎じて飲むための漢方薬を三【服】処方した。 | 1 | 正しい |
| A182 / `w03053:vi:ff` | nha / 歯、牙、象牙 | Em trai tôi đang học chuyên ngành 【nha】 khoa. | 私の弟は【歯科】を専攻している。 | 1 | 範囲が広い |
| A183 / `w02891:vi:ff` | soái / 元帥、司令官 | Vị nguyên 【soái】 đã trực tiếp chỉ huy chiến dịch này. | 【元帥】自らこの作戦を指揮した。 | 1 | 範囲が広い |
| A184 / `w13096:vi:ff` | sở đắc / 会得したこと・知識 | Sau nhiều năm đọc sách, ông đã chia sẻ những kiến thức 【sở đắc】 cho học trò. | 何年もの読書を経て、彼は【会得した】知識を弟子たちに分け与えた。 | 1 | 正しい |
| A185 / `w00148:vi:ff` | hòa / 溶かす、混ぜる、引き分ける、平和、調和 | Trận bóng hôm qua kết thúc 【hòa】. | 昨日のサッカーの試合は【引き分け】に終わった。 | 1 | 正しい |
| A186 / `w13067:vi:ff` | cốt tử / 最重要の問題、核心 | Vấn đề 【cốt tử】 của dự án này là thiếu kinh phí. | このプロジェクトの【核心的な】問題は資金不足だ。 | 1 | 正しい |
| A187 / `w01471:vi:ff` | phó / 託す、ゆだねる、引き渡す | Ông giao 【phó】 toàn bộ công việc cho người trợ lý. | 彼は仕事のすべてを助手に【託した】。 | 1 | 正しい |
| A188 / `w01530:vi:ff` | quản / 管理する、（仏領期の）下士官の階級 | Không ai 【quản】 được đứa trẻ nghịch ngợm ấy. | そのいたずらな子供を【管理できる】人は誰もいない。 | 1 | 正しい |
| A189 / `w13106:vi:ff` | thượng phẩm / 上等の品物、高級品 | Cửa hàng này chỉ bán các loại trà 【thượng phẩm】 được hái từ vùng núi cao. | この店では高山地帯で摘まれた【高級】茶のみを販売している。 | 1 | 正しい |
| A190 / `w00091:vi:ff` | đô / 都、首都 | Vua quyết định dời 【đô】 về vùng đất mới. | 王は新しい土地へ【遷都】することを決めた。 | 1 | 範囲が広い |
| A191 / `w03796:vi:ff` | thương / やり（槍） | Trong bảo tàng có trưng bày những cây 【thương】 bằng đồng từ thời cổ đại. | 博物館には古代の青銅の【槍】が展示されている。 | 1 | 正しい |
| A192 / `w01048:vi:ff` | đầu / 頭、先頭、最初 | Tôi bị đau 【đầu】 từ sáng nay. | 私は今朝から【頭】が痛い。 | 1 | 正しい |
| A193 / `w02765:vi:ff` | bài / 文章・詩歌・楽曲などの作品、トランプの札 | Em gái tôi đang tập hát một 【bài】 mới. | 私の妹は新しい【歌】を練習している。 | 1 | 正しい |
| A194 / `w00937:vi:ff` | khinh / 軽んじる、見下す | Đừng bao giờ 【khinh】 người nghèo khổ. | 貧しい人々を決して【見下して】はならない。 | 1 | 正しい |
| A195 / `w00770:vi:ff` | giao / 手渡す、任せる、（集合の）交わり | Bưu điện vừa 【giao】 hàng đến nhà tôi. | 郵便局がちょうど我が家に荷物を【配達】した。 | 1 | 正しい |
| A196 / `w13112:vi:ff` | nhân hình / 人の形に似た姿 | Củ sâm lâu năm này có rễ mọc giống hệt 【nhân hình】. | この長年育った朝鮮人参は、根が【人の姿】にそっくりな形に生えている。 | 1 | 正しい |
| A197 / `w00026:vi:ff` | biệt / 別れる、音信が途絶える、別の | Ông đi xa rồi 【biệt】 tăm suốt mấy năm. | 彼は遠くへ行ってから何年も【消息を絶った】。 | 1 | 正しい |
| A198 / `w13134:vi:ff` | đại trượng phu / 立派な男子 | Là một bậc 【đại trượng phu】, anh ấy luôn giữ lời hứa và dám chịu trách nhiệm. | 【立派な男子】として、彼は常に約束を守り、敢然と責任を負う。 | 1 | 正しい |
| A199 / `w13215:vi:ff` | lục lộ / 仏領期の道路管理業務（歴史用語） | Thời Pháp thuộc, sở 【lục lộ】 chịu trách nhiệm xây dựng và tu sửa đường sá trong tỉnh. | 仏領時代、【道路局】が省内の道路の建設と補修を担当していた。 | 1 | 範囲が広い |
| A200 / `w00052:vi:ff` | xuyên / 突き通す、貫通する | Con tàu đi 【xuyên】 qua núi. | 列車は山を【突き抜けて】走る。 | 1 | 正しい |
| A201 / `w02364:zh:card` | 大方 / 気前がよい、態度が堂々としている、センスがよい | 他为人很【大方】，经常请朋友们吃饭。 | 彼はとても【気前がよくて】、よく友人に食事をおごってくれる。 | 1 | 正しい |
| A202 / `w10303:zh:card` | 疑虑 / 文脈で確認 | 为了打消大家的【疑虑】，经理公开了全部账目。 | 皆の【懸念】を払拭するため、支配人はすべての帳簿を公開した。 | 1 | 正しい |
| A203 / `w04222:zh:card` | 指示 / 文脈で確認 | 大家都在等经理下达下一步的【指示】。 | 皆がマネージャーから次の【指示】が出るのを待っている。 | 1 | 正しい |
| A204 / `w08262:zh:card` | 蜜蜂 / 文脈で確認 | 花园里有很多【蜜蜂】在花朵之间飞来飞去。 | 庭ではたくさんの【ミツバチ】が花の間を飛び回っている。 | 1 | 正しい |
| A205 / `w10564:zh:card` | 孕妇 / 文脈で確認 | 医生建议【孕妇】每天多吃新鲜的水果。 | 医師は【妊婦】に毎日新鮮な果物を多く食べるよう勧めた。 | 1 | 正しい |
| A206 / `w10914:zh:card` | 追逐 / 文脈で確認 | 小狗在草地上欢快地【追逐】着飞舞的蝴蝶。 | 子犬が芝生の上で楽しそうに舞う蝶を【追いかけて】いる。 | 1 | 正しい |
| A207 / `w05921:zh:card` | 稠密 / 文脈で確認 | 东部沿海地区经济发达，人口非常【稠密】。 | 東部沿海地域は経済が発達しており、人口密度が【非常に高い】。 | 1 | 範囲が広い |
| A208 / `w05728:zh:card` | 采集 / 文脈で確認 | 科研人员去深山里【采集】了各种植物标本。 | 研究員たちは奥山へ行き、さまざまな植物の標本を【採集した】。 | 1 | 正しい |
| A209 / `w06276:zh:card` | 雕塑 / 文脈で確認 | 城市广场的中央立着一座巨大的青铜【雕塑】。 | 都市の広場の中央には巨大なブロンズ【像】が立っている。 | 1 | 正しい |
| A210 / `w09149:zh:card` | 适量 / 文脈で確認 | 做汤的时候，最后加入【适量】的盐就可以了。 | スープを作る時は、最後に【適量の】塩を加えればよい。 | 1 | 正しい |
| A211 / `w01904:zh:card` | 实验 / 文脈で確認 | 这次化学【实验】非常成功。 | 今回の化学【実験】は大成功だった。 | 1 | 正しい |
| A212 / `w05674:zh:card` | 不耻下问 / 文脈で確認 | 这位老教授经常【不耻下问】，向年轻的学生请教问题。 | この老教授は【目下の者に尋ねることを恥じず】、よく若い学生に質問している。 | 1 | 正しい |
| A213 / `w08995:zh:card` | 设定 / 文脈で確認 | 为了按时起床，我每天晚上都【设定】闹钟。 | 時間通りに起きるため、私は毎晩目覚まし時計を【セットして】いる。 | 1 | 正しい |
| A214 / `w07390:zh:card` | 检察 / 文脈で確認 | 【检察】机关已经对这起案件展开调查。 | 【検察】機関はすでにこの事件に対する調査を開始した。 | 1 | 正しい |
| A215 / `w04358:zh:card` | 残疾 / 文脈で確認 | 公共场所应该为【残疾】人提供方便。 | 公共の場では【障害のある】人々に配慮すべきだ。 | 1 | 正しい |
| A216 / `w03794:zh:card` | 前提 / 文脈で確認 | 互相尊重是双方合作的【前提】。 | 互いに尊重し合うことが双方の協力の【前提】だ。 | 1 | 正しい |
| A217 / `w04684:zh:card` | 基督教 / 文脈で確認 | 这本书介绍了【基督教】在西方历史中的影响。 | この本は西洋の歴史における【キリスト教】の影響を紹介している。 | 1 | 正しい |
| A218 / `w01341:zh:card` | 长城 / 文脈で確認 | 周末我们去爬【长城】吧。 | 週末は【万里の長城】に登りに行こう。 | 1 | 正しい |
| A219 / `w10460:zh:card` | 游览 / 文脈で確認 | 每年秋天都有很多游客来这里【游览】红叶。 | 毎年秋になると多くの観光客が紅葉を【見に】ここを訪れる。 | 1 | 正しい |
| A220 / `w06058:zh:card` | 促成 / 文脈で確認 | 经过多方努力，他终于【促成】了这两家公司的合作。 | 多方面にわたる努力の末、彼はついにこの二社の提携を【実現させた】。 | 1 | 正しい |
| A221 / `w08398:zh:card` | 年画 / 文脈で確認 | 春节快到了，家家户户都在门上贴起了【年画】。 | 春節が近づき、どの家も門に【年画】を貼り始めた。 | 1 | 正しい |
| A222 / `w05882:zh:card` | 痴心 / 文脈で確認 | 大家都被他对妻子的那份【痴心】感动了。 | 皆は彼の妻に対する【一途な思い】に感動した。 | 1 | 正しい |
| A223 / `w02048:zh:card` | 消费 / 消費する、お金を使う | 这家店的【消费】水平不太高。 | この店の【価格帯】はそれほど高くない。 | 1 | 範囲が広い |
| A224 / `w02842:zh:card` | 设施 / 文脈で確認 | 这个小区的体育【设施】非常完善。 | この団地のスポーツ【施設】はとても充実しています。 | 1 | 正しい |
| A225 / `w02094:zh:card` | 意外 / 思いがけない、意外な；不慮の事故、アクシデント | 路上发生了【意外】，他受了伤。 | 途中で【不慮の事故】が起き、彼は怪我をした。 | 1 | 正しい |
| A226 / `w03159:zh:card` | 征服 / 文脈で確認 | 登山队终于【征服】了那座高山。 | 登山隊はついにその高い山を【征服した】。 | 1 | 正しい |
| A227 / `w06399:zh:card` | 恶化 / 文脈で確認 | 由于没有及时治疗，他的病情进一步【恶化】了。 | 適切な時期に治療しなかったため、彼の病状はさらに【悪化した】。 | 1 | 正しい |
| A228 / `w00967:zh:card` | 入口 / 入口、輸入する | 我们在地铁站的【入口】见面吧。 | 地下鉄の駅の【入口】で会いましょう。 | 1 | 正しい |
| A229 / `w06436:zh:card` | 发作 / 文脈で確認 | 每到季节交替的时候，他的老毛病就容易【发作】。 | 季節の変わり目になると、彼の持病がいつも【出やすくなる】。 | 1 | 範囲が広い |
| A230 / `w00335:zh:card` | 身体 / 文脈で確認 | 爸爸的【身体】很好。 | 父はとても元気です。（無印:merged） | — | 正しい |
| A231 / `w05751:zh:card` | 藏匿 / 文脈で確認 | 警方在郊区的仓库里找到了他【藏匿】的物品。 | 警察は郊外の倉庫で彼が【隠していた】品物を発見した。 | 1 | 正しい |
| A232 / `w02786:zh:card` | 期限 / 文脈で確認 | 请在规定的【期限】内交齐所有材料。 | 定められた【期限】内にすべての資料を提出してください。 | 1 | 正しい |
| A233 / `w08663:zh:card` | 虔诚 / 文脈で確認 | 她用【虔诚】的态度向老师请教。 | 彼女は【真摯な】態度で先生に教えを請うた。 | 1 | 正しい |
| A234 / `w02266:zh:card` | 避免 / 文脈で確認 | 早点出门可以【避免】遇上堵车。 | 早めに出かければ渋滞に遭うのを【避けられる】。 | 1 | 正しい |
| A235 / `w06330:zh:card` | 栋梁 / 文脈で確認 | 学校希望把学生们培养成国家的【栋梁】。 | 学校は学生たちを国の【重責を担う人材】に育てたいと願っている。 | 1 | 正しい |
| A236 / `w05306:zh:card` | 战略 / 文脈で確認 | 为了适应市场变化，公司决定调整未来的发展【战略】。 | 市場の変化に適応するため、会社は今後の発展【戦略】を見直すことに決めた。 | 1 | 正しい |
| A237 / `w09748:zh:card` | 呜咽 / 文脈で確認 | 听到这个消息，她忍不住低声【呜咽】起来。 | この知らせを聞いて、彼女は思わず小声で【すすり泣き】始めた。 | 1 | 正しい |
| A238 / `w01142:zh:card` | 一部分 / 文脈で確認 | 这只是工作的【一部分】。 | これは仕事の【一部】にすぎません。 | 1 | 正しい |
| A239 / `w06669:zh:card` | 刚毅 / 文脈で確認 | 他的脸上露出了【刚毅】的表情，决定克服一切困难。 | 彼は【毅然とした】表情を浮かべ、あらゆる困難を乗り越える決意をした。 | 1 | 正しい |
| A240 / `w01605:zh:card` | 简单 / 文脈で確認 | 这道菜的做法其实很【简单】。 | この料理の作り方は実はとても【簡単だ】。 | 1 | 正しい |
| A241 / `w03117:zh:card` | 语法 / 文脈で確認 | 这个句子的【语法】不对。 | この文の【文法】は間違っている。 | 1 | 正しい |
| A242 / `w10230:zh:card` | 遥远 / 文脈で確認 | 天空中那些闪烁的星星距离我们非常【遥远】。 | 空にきらめくあの星たちは、私たちから【気の遠くなるほど離れて】いる。 | 1 | 正しい |
| A243 / `w09278:zh:card` | 顺心 / 文脈で確認 | 最近工作不太【顺心】，他想去旅游放松一下。 | 最近仕事があまり【思い通りに】いかず、彼は旅行に行って気晴らししたいと思っている。 | 1 | 正しい |
| A244 / `w09857:zh:card` | 下山 / 文脈で確認 | 天快黑了，我们必须马上开始【下山】。 | もうすぐ暗くなるので、私たちはすぐに【下山し】始めなければならない。 | 1 | 正しい |
| A245 / `w00487:zh:card` | 中国 / 文脈で確認 | 我明年想去【中国】。 | 私は来年、【中国】へ行きたいです。 | 1 | 正しい |
| A246 / `w03573:zh:card` | 记忆 / 文脈で確認 | 那次旅行给我留下了非常美好的【记忆】。 | あの旅行は私にとても素晴らしい【記憶】を残してくれた。 | 1 | 正しい |
| A247 / `w02418:zh:card` | 豆腐 / 文脈で確認 | 今天晚饭我们吃麻婆【豆腐】。 | 今日の夕飯は麻婆【豆腐】を食べます。 | 1 | 正しい |
| A248 / `w02212:zh:card` | 自动 / 文脈で確認 | 商场的大门会【自动】打开。 | ショッピングモールの扉は【自動で】開く。 | 1 | 正しい |
| A249 / `w01839:zh:card` | 确保 / 文脈で確認 | 我们必须【确保】产品质量。 | 私たちは製品の品質を【確保し】なければならない。 | 1 | 正しい |
| A250 / `w05838:zh:card` | 沉思 / 文脈で確認 | 他坐在窗前【沉思】了很久，终于想出了办法。 | 彼は窓際に座って長い間【考え込み】、ついに方法を思いついた。 | 1 | 正しい |
| A251 / `w00840:zh:card` | 老年 / 文脈で確認 | 我们要多关心【老年】人的生活。 | 私たちは【高齢】者の生活にもっと心を配るべきです。 | 1 | 正しい |
| A252 / `w08163:zh:card` | 麻痹 / 文脈で確認 | 面对暂时的胜利，我们决不能【麻痹】大意。 | 一時的な勝利を前にして、私たちは決して【油断して】はならない。 | 1 | 正しい |
| A253 / `w09368:zh:card` | 缩水 / 文脈で確認 | 这件羊毛衫用热水洗过之后，严重【缩水】了。 | このウールのセーターはお湯で洗ったら、ひどく【縮んで】しまった。 | 1 | 正しい |
| A254 / `w06394:zh:card` | 俄语 / 文脈で確認 | 他在大学里学习了四年【俄语】。 | 彼は大学で四年間【ロシア語】を勉強した。 | 1 | 正しい |
| A255 / `w03331:zh:card` | 冲突 / 文脈で確認 | 他们因为意见不同发生了激烈的【冲突】。 | 彼らは意見の食い違いから激しく【衝突した】。 | 1 | 正しい |
| A256 / `w10569:zh:card` | 运转 / （星などが）運行する、（機械や組織などが）稼働する・機能する | 经过维修，工厂里的机器又恢复了正常【运转】。 | 修理を経て、工場の機械は再び正常な【稼働】を取り戻した。 | 1 | 正しい |
| A257 / `w10944:zh:card` | 自称 / 文脈で確認 | 那个骗子【自称】是某大公司的经理，骗走了不少钱。 | あの詐欺師は某大企業のマネージャーだと【自称し】、多くの金をだまし取った。 | 1 | 正しい |
| A258 / `w07114:zh:card` | 花纹 / 文脈で確認 | 这件瓷器上的【花纹】非常精致。 | この磁器の【模様】は非常に精巧だ。 | 1 | 正しい |
| A259 / `w09223:zh:card` | 树梢 / 文脈で確認 | 夕阳的余晖静静地照在远处的【树梢】上。 | 夕日の残照が遠くの【こずえ】を静かに照らしている。 | 1 | 正しい |
| A260 / `w08246:zh:card` | 迷惑 / 惑わす、迷わせる、戸惑う | 不要被他表面的甜言蜜语所【迷惑】。 | 彼のうわべだけの甘い言葉に【惑わされて】はいけない。 | 1 | 正しい |
| A261 / `w09311:zh:card` | 思索 / 文脈で確認 | 他苦苦【思索】了一夜，终于想出了解决办法。 | 彼は一晩中懸命に【考え抜き】、ついに解決策を思いついた。 | 1 | 正しい |
| A262 / `w04568:zh:card` | 富有 / 文脈で確認 | 他是一位【富有】教学经验的优秀青年教师。 | 彼は教育経験に【富んだ】優秀な若手教師だ。 | 1 | 正しい |
| A263 / `w07872:zh:card` | 款项 / （特定目的の）資金、金額、法令などの条項 | 这笔【款项】已经打到了公司的账户上。 | この【資金】はすでに会社の口座に振り込まれました。 | 1 | 正しい |
| A264 / `w04770:zh:card` | 开头 / 始まり、冒頭、始める | 这部小说的【开头】写得非常吸引人。 | この小説の【冒頭】はとても魅力的に書かれている。 | 1 | 正しい |
| A265 / `w02208:zh:card` | 资格 / 文脈で確認 | 你已经取得了参加比赛的【资格】。 | あなたはすでに試合に参加する【資格】を取得した。 | 1 | 正しい |
| A266 / `w08590:zh:card` | 祈祷 / 文脈で確認 | 大家都在心里默默【祈祷】，希望家人平安健康。 | 皆心の中で静かに【祈り】、家族の無事と健康を願っている。 | 1 | 正しい |
| A267 / `w05200:zh:card` | 演奏 / 文脈で確認 | 她在音乐会上【演奏】了一首著名的钢琴曲。 | 彼女はコンサートで有名なピアノ曲を一曲【演奏した】。 | 1 | 正しい |
| A268 / `w04353:zh:card` | 采纳 / 文脈で確認 | 经理【采纳】了他的合理建议。 | マネージャーは彼の合理的な提案を【採用した】。 | 1 | 正しい |
| A269 / `w07851:zh:card` | 苦笑 / 文脈で確認 | 面对这种无奈的结果，他只能【苦笑】了一下。 | このようなどうしようもない結果に直面し、彼は【苦笑い】するしかなかった。 | 1 | 正しい |
| A270 / `w01414:zh:card` | 电视台 / 文脈で確認 | 我姐姐在【电视台】工作。 | 私の姉は【テレビ局】で働いている。 | 1 | 正しい |
| A271 / `w04213:zh:card` | 直线 / 直線、一直線に | 请用尺子在纸上画一条【直线】。 | 定規を使って紙に【直線】を一本引いてください。 | 1 | 正しい |
| A272 / `w09589:zh:card` | 推敲 / 文脈で確認 | 这篇文章的用词还需要再仔细【推敲】一下。 | この文章の言葉遣いは、もう一度じっくり【推敲する】必要がある。 | 1 | 正しい |
| A273 / `w06488:zh:card` | 放过 / 文脈で確認 | 这么好的学习机会，我绝对不会白白【放过】。 | こんなに良い勉強の機会を、私は絶対に【みすみす逃したり】しない。 | 1 | 範囲が広い |
| A274 / `w03034:zh:card` | 兴奋 / 文脈で確認 | 听到这个好消息，大家都非常【兴奋】。 | この良い知らせを聞いて、みんなとても【興奮しました】。 | 1 | 正しい |
| A275 / `w01853:zh:card` | 人员 / 文脈で確認 | 请听从现场工作【人员】的安排。 | 現場の【スタッフ】の指示に従ってください。 | 1 | 正しい |
| A276 / `w04272:zh:card` | 总体 / 文脈で確認 | 从【总体】来看，今年的经济情况不错。 | 【全体的に】見れば、今年の経済状況は悪くない。 | 1 | 正しい |
| A277 / `w07901:zh:card` | 蜡烛 / 文脈で確認 | 停电了，妈妈从抽屉里找出了几根【蜡烛】。 | 停電したので、母は引き出しから【ろうそく】を何本か探し出した。 | 1 | 正しい |
| A278 / `w10961:zh:card` | 自行 / 自分で、自発的に、ひとりでに | 遇到简单的问题，请大家【自行】解决。 | 簡単な問題に出会ったら、【各自で】解決してください。 | 1 | 正しい |
| A279 / `w07214:zh:card` | 昏迷 / 意識を失う、昏睡状態に陥る | 病人在手术后【昏迷】了整整三天还没醒来。 | 患者は手術後、丸三日間【意識不明の】ままでまだ目を覚まさない。 | 1 | 正しい |
| A280 / `w10102:zh:card` | 宣言 / 文脈で確認 | 会议结束时，各国代表共同发表了一份联合【宣言】。 | 会議の終了時、各国の代表が共同【宣言】を発表した。 | 1 | 正しい |
| A281 / `w09891:zh:card` | 现任 / 文脈で確認 | 这位教授是这所大学的【现任】校长。 | この教授はこの大学の【現職の】学長だ。 | 1 | 正しい |
| A282 / `w00985:zh:card` | 实在 / 誠実な、着実な、確かな | 他是一个很【实在】的人。 | 彼はとても【誠実な】人だ。 | 1 | 正しい |
| A283 / `w06733:zh:card` | 更衣室 / 文脈で確認 | 游泳池的【更衣室】在走廊的尽头。 | プールの【更衣室】は廊下の突き当たりにある。 | 1 | 正しい |
| A284 / `w08310:zh:card` | 磨损 / 文脈で確認 | 汽车的轮胎【磨损】得很严重，需要及时更换。 | 車のタイヤがひどく【すり減って】いるので、早めに交換する必要がある。 | 1 | 正しい |
| A285 / `w09801:zh:card` | 物证 / 文脈で確認 | 警方在现场找到了一件关键【物证】。 | 警察は現場で重要な【物的証拠】を一つ見つけた。 | 1 | 正しい |
| A286 / `w05019:zh:card` | 收藏 / 文脈で確認 | 爷爷喜欢【收藏】各种各样的旧邮票。 | 祖父はさまざまな古い切手を【収集する】のが好きだ。 | 1 | 正しい |
| A287 / `w01293:zh:card` | 报告 / 文脈で確認 | 我明天要交这份工作【报告】。 | 明日この業務【報告書】を提出しなければならない。 | 1 | 正しい |
| A288 / `w06198:zh:card` | 得体 / （言動や服装が）場にふさわしい、きちんとしている | 参加正式的面试时，穿着打扮一定要【得体】。 | 正式な面接を受ける時は、【場にふさわしい】服装や身だしなみを心がけなければならない。 | 1 | 正しい |
| A289 / `w07630:zh:card` | 敬而远之 / 文脈で確認 | 他脾气非常暴躁，周围的同事都对他【敬而远之】。 | 彼は非常に気性が荒いため、周りの同僚は皆彼を【敬遠して】いる。 | 1 | 正しい |
| A290 / `w09504:zh:card` | 听从 / 文脈で確認 | 你应该【听从】医生的建议好好休息。 | 医師の助言に【従って】ゆっくり休むべきだ。 | 1 | 正しい |
| A291 / `w07160:zh:card` | 幻影 / 文脈で確認 | 沙漠远处的绿洲其实只是一片【幻影】。 | 砂漠の遠くに見えるオアシスは、実はただの【幻影】にすぎない。 | 1 | 正しい |
| A292 / `w06632:zh:card` | 腹部 / 文脈で確認 | 医生轻轻地按了按病人的【腹部】。 | 医者は患者の【腹部】を軽く押してみた。 | 1 | 正しい |
| A293 / `w10806:zh:card` | 中庸 / 文脈で確認 | 他做人讲究【中庸】之道，从不走极端。 | 彼は生き方において【中庸】の道を重んじ、決して極端に走らない。 | 1 | 正しい |
| A294 / `w08428:zh:card` | 浓厚 / 文脈で確認 | 他从小就对古典音乐产生了【浓厚】的兴趣。 | 彼は幼い頃からクラシック音楽に【深い】興味を持っていた。 | 1 | 正しい |
| A295 / `w02499:zh:card` | 供应 / 供給する、提供する | 这家超市每天【供应】新鲜的蔬菜。 | このスーパーは毎日新鮮な野菜を【供給して】いる。 | 1 | 正しい |
| A296 / `w01249:zh:card` | 自由 / 文脈で確認 | 周末的时间很【自由】。 | 週末の時間はとても【自由】です。 | 1 | 正しい |
| A297 / `w06897:zh:card` | 归纳 / 文脈で確認 | 请大家读完这篇文章后，【归纳】一下中心思想。 | この文章を読み終えたら、中心となる考えを【まとめて】ください。 | 1 | 正しい |
| A298 / `w00325:zh:card` | 上车 / 文脈で確認 | 请大家快【上车】。 | みなさん、早く【乗って】ください。 | 1 | 正しい |
| A299 / `w00071:zh:card` | 地点 / 文脈で確認 | 请告诉我见面的【地点】。 | 待ち合わせの【場所】を教えてください。 | 1 | 正しい |
| A300 / `w06258:zh:card` | 点子 / 点、しずく、アイデア、急所 | 大家都在想办法，只有他想出了一个好【点子】。 | 皆が打開策を考える中、彼だけが良い【アイデア】を思いついた。 | 1 | 正しい |
| A301 / `w03865:zh:ff` | 社 / 団体・機関、土地の神 | 他大学毕业后进了一家著名的旅行【社】工作。 | 彼は大学を卒業した後、有名な旅行【会社】に入って働いている。 | 1 | 正しい |
| A302 / `w13153:zh:ff` | 天井 / 中庭、吹き抜け、天窓 | 老房子的【天井】里种着一棵桂花树。 | 古い家の【中庭】にはキンモクセイの木が1本植えられている。 | 1 | 正しい |
| A303 / `w13171:zh:ff` | 年中 / 年の半ば、年内 | 公司在七月举行了【年中】工作总结会议。 | 会社は7月に【上半期】の業務総括会議を開いた。 | 1 | 正しい |
| A304 / `w00067:zh:ff` | 地 / 〜く、〜に（連用修飾語を作る構造助詞） | 她高兴【地】笑了起来。 | 彼女は嬉しそうに笑い出した。（無印:particle） | — | 正しい |
| A305 / `w13233:zh:ff` | 卖出 / 売る、売りに出す | 他把旧车【卖出】后，买了一辆新车。 | 彼は古い車を【売却した】後、新車を一台買った。 | 1 | 正しい |
| A306 / `w00810:zh:ff` | 卡 / カード、詰まる、カロリー、トラック | 坐地铁的时候要用这张【卡】。 | 地下鉄に乗るときはこの【カード】を使います。 | 1 | 正しい |
| A307 / `w02749:zh:ff` | 哪 / 〜だなあ、〜ね（nの後の語気助詞「啊」の音変） | 谢谢您【哪】，给您添麻烦了！ | ありがとうございます【ね】、ご迷惑をおかけしました！ | 1 | 正しい |
| A308 / `w13065:zh:ff` | 合意 / 心にかなう、気に入る、（法）合意 | 逛了一下午家具店，她也没挑到一张【合意】的沙发。 | 家具屋を午後いっぱい見て回ったが、彼女は【気に入る】ソファを一つも見つけられなかった。 | 1 | 正しい |
| A309 / `w03178:zh:ff` | 种 / 植える、栽培する | 爷爷在院子里【种】了很多西红柿。 | 祖父は庭にたくさんのトマトを【植えた】。 | 1 | 正しい |
| A310 / `w07185:zh:ff` | 晃 / 揺れる、揺らす、ぶらつく | 风太大了，树枝不停地来回【晃】。 | 風が強すぎて、木の枝が絶えず左右に【揺れて】いる。 | 1 | 正しい |
| A311 / `w13160:zh:ff` | 灯台 / 燭台、ランプスタンド | 桌子上放着一个铜制的旧【灯台】。 | 机の上に銅製の古い【燭台】が1つ置いてある。 | 1 | 正しい |
| A312 / `w01471:zh:ff` | 付 / 支払う、引き渡す、（対・組の量詞） | 吃饭的钱我已经用手机【付】了。 | 食事代はもうスマホで【支払いました】。 | 1 | 正しい |
| A313 / `w04280:zh:ff` | 挨 / 被る、耐え忍ぶ、時間を引き延ばす | 他因为迟到【挨】了老师一顿批评。 | 彼は遅刻したせいで先生からこっぴどく【叱られた】。 | 1 | 例外にすべき |
| A314 / `w12925:zh:ff` | 变性 / （化学的）変性、または性別適合手術を受けること・トランスセクシュアル | 他去国外做了【变性】手术，现在成了女人。 | 彼は海外で【性別適合】手術を受け、今は女性になった。 | 1 | 正しい |
| A315 / `w04973:zh:ff` | 赛 / 競う、競争、試合、〜に勝る | 两个班明天要【赛】一场足球。 | 二つのクラスは明日サッカーの【試合】をすることになっている。 | 1 | 正しい |
| A316 / `w13082:zh:ff` | 社员 / 人民公社や協同組合・団体の構成員 | 这个农业合作社的【社员】们正在田里收割小麦。 | この農業協同組合の【組合員】たちは畑で小麦を刈り取っている。 | 1 | 正しい |
| A317 / `w09879:zh:ff` | 鲜美 / （食べ物が）新鮮で美味である | 用新鲜蘑菇炖出来的鸡汤味道极其【鲜美】。 | 新鮮なキノコで煮込んだチキンスープは味が極めて【美味だ】。 | 1 | 正しい |
| A318 / `w12843:zh:ff` | 平生 / 一生、生涯 | 这是我【平生】第一次看见大海。 | これは私が【生まれて】初めて海を見た時のことだ。 | 1 | 正しい |
| A319 / `w11072:zh:ff` | 斗士 / 戦士、活動家、闘士 | 他是一位为了保护环境而努力的【斗士】。 | 彼は環境保護のために尽力する【活動家】だ。 | 1 | 正しい |
| A320 / `w13120:zh:ff` | 精算 / 保険数理（アクチュアリー業務） | 他在大学里学习金融工程和保险【精算】专业。 | 彼は大学で金融工学と【保険数理】を専攻している。 | 1 | 正しい |
| A321 / `w13098:zh:ff` | 女流 / （蔑称として）女ども、女流 | 在旧社会，有些人瞧不起女性，称她们为【女流】之辈。 | 古い社会では、女性を見下して「【女ども】」と呼ぶ人もいた。 | 1 | 正しい |
| A322 / `w13143:zh:ff` | 男优 / 男性のアダルトビデオ俳優 | 这个词在中文里专指成人影片里的【男优】。 | この言葉は中国語では特にアダルトビデオの【男優】を指す。 | 1 | 正しい |
| A323 / `w13105:zh:ff` | 上达 / 上の機関・地位の者に通達する | 我们把市民的意见【上达】给了政府部门。 | 私たちは市民の意見を政府の部門に【伝えた】。 | 1 | 正しい |
| A324 / `w00235:zh:ff` | 慢 / 遅い、ゆっくりしている | 这辆公共汽车开得很【慢】。 | このバスはとても【ゆっくり】走っています。 | 1 | 正しい |
| A325 / `w13088:zh:ff` | 住所 / 住居、住まいそのもの | 他在市中心租了一间干净明亮的小【住所】。 | 彼は都心に清潔で明るい小さな【住まい】を借りた。 | 1 | 正しい |
| A326 / `w12231:zh:ff` | 体格 / 体格、体つき、健康状態 | 他经常锻炼，【体格】非常健壮。 | 彼はよく運動しているので、【体格】が非常にがっしりしている。 | 1 | 正しい |
| A327 / `w11407:zh:ff` | 现身 / 姿を現す、（神仏が）化身する | 那位神秘的作家今天终于在新闻发布会上【现身】了。 | あの謎めいた作家が、今日ついに記者会見に【姿を現した】。 | 1 | 正しい |
| A328 / `w13202:zh:ff` | 麻药 / 麻酔薬 | 拔牙之前，牙医先给我打了一针【麻药】。 | 抜歯の前に、歯科医はまず私に【麻酔】の注射を一本打った。 | 1 | 正しい |
| A329 / `w01434:zh:ff` | 顿 / 立ち止まる、整える、食事や叱責などの回数を数える量詞 | 昨天我请朋友吃了一【顿】晚饭。 | 昨日、私は友人に夕食をごちそうしました。（無印:classifier） | — | 正しい |
| A330 / `w12732:zh:ff` | 邪魔 / 悪霊、悪魔 | 神话故事里的英雄勇敢地打败了【邪魔】。 | 神話の中の英雄は勇敢に【悪魔】を打ち負かした。 | 1 | 正しい |
| A331 / `w01048:zh:ff` | 头 / 名詞を作る接尾辞 | 花园里有一块很大的石【头】。 | 庭にとても大きな石が一つあります。（無印:affix） | — | 正しい |
| A332 / `w11334:zh:ff` | 漂流 / 漂流する、川下りをする | 夏天很多游客喜欢去那条大河体验刺激的皮划艇【漂流】。 | 夏には多くの観光客があの大河へ行き、スリル満点のカヤックの【川下り】を体験したがる。 | 1 | 正しい |
| A333 / `w13028:zh:ff` | 勘定 / 実地調査して境界などを確定する | 两国派专家去山区重新【勘定】了边界。 | 両国は専門家を山岳地帯に派遣し、国境線を改めて【実地調査のうえ確定した】。 | 1 | 正しい |
| A334 / `w07822:zh:ff` | 抠 / 指や爪でほじる、彫る、細かく詮索する、けちである | 别用指甲去【抠】墙上的油漆。 | 爪で壁のペンキを【ほじらないで】。 | 1 | 正しい |
| A335 / `w00055:zh:ff` | 从 / 〜から、〜より、従う | 他昨天【从】北京回来了。 | 彼は昨日、北京【から】帰ってきた。 | 1 | 正しい |
| A336 / `w00078:zh:ff` | 点 / 点、少し、〜時、注文する、火をつける | 我现在去饭店【点】菜。 | 私は今レストランへ料理を【注文し】に行く。 | 1 | 正しい |
| A337 / `w13260:zh:ff` | 大口 / 大きな口、大口で食べたり飲んだりすること | 他跑完步后，拿起水瓶【大口】地喝水。 | 彼は走り終えた後、水筒を手に取って【ごくごくと】水を飲んだ。 | 1 | 正しい |
| A338 / `w12257:zh:ff` | 身形 / 体つき、スタイル | 他每天运动，【身形】保持得很好。 | 彼は毎日運動していて、【体型】をとてもよく保っている。 | 1 | 正しい |
| A339 / `w11281:zh:ff` | 葛藤 / 葛と藤、複雑なもつれ・いざこざ | 这两家人之间的利益【葛藤】太深，一时很难解决。 | この二つの家族の間の利害の【もつれ】は深すぎて、すぐには解決しがたい。 | 1 | 正しい |
| A340 / `w11213:zh:ff` | 义母 / 養母、仮親の母 | 他从小失去双亲，是善良的【义母】把他收养并抚养长大的。 | 彼は幼い頃に両親を亡くし、優しい【養母】が彼を引き取って育て上げた。 | 1 | 正しい |
| A341 / `w11379:zh:ff` | 洞房 / 新婚夫婦の寝室、奥深い部屋 | 婚礼结束后，客人们笑着把新郎和新娘送进了【洞房】。 | 結婚式が終わると、招待客たちは笑いながら新郎新婦を【新婚の寝室】へと送り出した。 | 1 | 正しい |
| A342 / `w09858:zh:ff` | 下手 / 着手する、手を下す、主賓の右側の席（下座）、助手 | 面对这么复杂的任务，我真不知道该从哪儿【下手】。 | これほど複雑な任務を前にして、どこから【手をつける】べきか本当に分からない。 | 1 | 正しい |
| A343 / `w13083:zh:ff` | 社长 / 通信社・出版社・団体などの代表者（一般企業の社長は総経理・総裁など） | 那家报社的【社长】以前是一名出色的记者。 | あの新聞社の【代表】は、以前優秀な記者だった。 | 1 | 正しい |
| A344 / `w00200:zh:ff` | 考 / 試験をする、受験する、調べる | 明天上午我们要【考】汉语。 | 明日の午前、私たちは中国語の【試験を受け】ます。 | 1 | 正しい |
| A345 / `w13271:zh:ff` | 体势 / 作品のスタイル・構成、または姿勢 | 这幅书法作品结构严密，【体势】雄伟。 | この書道作品は構成が緻密で、【全体のスタイル】が雄大だ。 | 1 | 正しい |
| A346 / `w13091:zh:ff` | 出产 / （農産物や鉱物などを）産出する、生産する | 这个地区气候温暖，每年【出产】大量优质水果。 | この地域は気候が温暖で、毎年良質な果物を大量に【産出して】いる。 | 1 | 正しい |
| A347 / `w13248:zh:ff` | 要约 / 契約の申し込み、オファー、取り決める | 那家公司向我们发出了收购【要约】。 | あの会社は私たちに買収の【オファー】を出した。 | 1 | 正しい |
| A348 / `w11161:zh:ff` | 在外 / 外にある、除外される | 这次活动只对学生开放，老师除外，家长也排除【在外】。 | 今回のイベントは学生のみに開放されており、教師は除き、保護者も【対象外】となっている。 | 1 | 正しい |
| A349 / `w05620:zh:ff` | 憋 / 息が詰まる、こらえる、我慢する | 他在水下【憋】了一分多钟。 | 彼は水中で一分以上【息を止めた】。 | 1 | 正しい |
| A350 / `w11344:zh:ff` | 百姓 / 庶民、一般民衆 | 这项新政策提高了城市里普通【百姓】的生活水平。 | この新しい政策は、都市の一般【市民】の生活水準を向上させた。 | 1 | 正しい |
| A351 / `w13234:zh:ff` | 枯木 / 枯れ木 | 院子里有一棵高大的【枯木】。 | 庭に背の高い【枯れ木】が一本ある。 | 1 | 正しい |
| A352 / `w13004:zh:ff` | 一打 / 1ダース（12個） | 妈妈在超市买了【一打】鸡蛋，正好十二个。 | 母はスーパーで卵を【1ダース】、ちょうど12個買った。 | 1 | 正しい |
| A353 / `w12353:zh:ff` | 根性 / 本性、生まれつきの素質（仏教） | 高僧说这位弟子【根性】聪慧，很容易领悟佛法。 | 高僧はこの弟子は【生まれつき聡明な素質】があり、仏法を悟りやすいと言った。 | 1 | 範囲が広い |
| A354 / `w11315:zh:ff` | 构筑 / 構築する、建設する | 士兵们在河边【构筑】了坚固的防御工事。 | 兵士たちは川辺に強固な防御施設を【構築した】。 | 1 | 正しい |
| A355 / `w13135:zh:ff` | 大势 / 世の中の成り行き、全体の情勢 | 我们要看清世界发展的【大势】。 | 私たちは世界の発展の【全体的な趨勢】を見極めなければならない。 | 1 | 正しい |
| A356 / `w00958:zh:ff` | 让 / 譲る、～させる、（受身）～に…される | 老师【让】我看这本书。 | 先生は私にこの本を読ませた。（無印:merged） | — | 正しい |
| A357 / `w13014:zh:ff` | 何等 / どんな、いかに、なんと（感嘆） | 能够在这么大的舞台上演出，是【何等】荣幸的事啊！ | これほど大きな舞台で公演できるなんて、【なんと】光栄なことだろう！ | 1 | 正しい |
| A358 / `w12714:zh:ff` | 骨骼 / 骨格 | 多喝牛奶对孩子的【骨骼】发育有好处。 | 牛乳をたくさん飲むことは子どもの【骨格】の発育に良い。 | 1 | 正しい |
| A359 / `w13148:zh:ff` | 通达 / 物事の道理によく通じていること、理解が深いこと | 她是一位性格开朗、【通达】人情的长辈。 | 彼女は性格が明るく、人情の機微に【よく通じた】年長者だ。 | 1 | 正しい |
| A360 / `w01419:zh:ff` | 订 / 予約する、注文する、購読する、締結する | 我已经【订】好了去北京的机票。 | 北京行きの航空券はもう【予約】してあります。 | 1 | 正しい |
| A361 / `w13012:zh:ff` | 下地 / 畑に出る、床から起きる、生まれる | 手术后第三天，病人终于可以【下地】走路了。 | 手術から三日後、患者はやっと【ベッドから降りて】歩けるようになった。 | 1 | 正しい |
| A362 / `w13236:zh:ff` | 原价 / 値引き前の元の価格（定価） | 这件毛衣【原价】五百元，现在打五折。 | このセーターは【定価】五百元だが、今は半額になっている。 | 1 | 正しい |
| A363 / `w11277:zh:ff` | 决裂 / 決裂する、関係を断つ | 因为意见严重不合，那两个合作伙伴最终彻底【决裂】了。 | 意見がひどく食い違ったため、その二人のビジネスパートナーは最終的に完全【決裂した】。 | 1 | 正しい |
| A364 / `w13029:zh:ff` | 管制 / 管理・統制する、また中国の刑罰の一種（自由制限刑） | 因为下大雪，高速公路今天实行了交通【管制】。 | 大雪のため、高速道路では今日、交通【規制】が敷かれた。 | 1 | 正しい |
| A365 / `w13239:zh:ff` | 中中 / 中くらい・普通・中国語を教授言語とする中学校（香港） | 他在香港读的是一所著名的【中中】。 | 彼が香港で通っているのは、有名な【中国語教育の中学校】だ。 | 1 | 正しい |
| A366 / `w13124:zh:ff` | 前日 / 一昨日 | 这封信是【前日】寄出的，昨天没有到，今天终于收到了。 | この手紙は【一昨日】出されたもので、昨日は届かず、今日やっと受け取った。 | 1 | 正しい |
| A367 / `w00768:zh:ff` | 讲 / 話す、説明する、重んじる | 奶奶每天晚上给我们【讲】故事。 | 祖母は毎晩私たちに昔話を【して】くれます。 | 1 | 例外にすべき |
| A368 / `w12744:zh:ff` | 温存 / 優しくいたわる、情愛がこもっている | 老夫妻俩互相【温存】地聊着过去的事。 | 老夫婦は互いに【優しくいたわり合いながら】昔のことを話している。 | 1 | 範囲が広い |
| A369 / `w12638:zh:ff` | 中欧 / 中国とヨーロッパ | 这列火车连接了【中欧】两地的许多大城市。 | この列車は【中国とヨーロッパ】の両地域の多くの大都市を結んでいる。 | 1 | 正しい |
| A370 / `w08408:zh:ff` | 娘 / 母 | 老太太拉着儿子的手说，【娘】一直盼着你回来。 | 老婦人は息子の手を取り、【母】はずっとお前の帰りを待っていたと言った。 | 1 | 正しい |
| A371 / `w02928:zh:ff` | 挑 / 天秤棒で担ぐ、選ぶ、あら探しをする | 妈妈在超市里【挑】了几个大苹果。 | 母はスーパーで大きなりんごをいくつか【選んだ】。 | 1 | 正しい |
| A372 / `w04788:zh:ff` | 酷 / 残酷な、強烈な、（外来語）クールで格好いい | 那个年轻人在舞台上弹吉他的样子真【酷】。 | あの若者がステージでギターを弾く姿は本当に【クールで格好いい】。 | 1 | 正しい |
| A373 / `w13166:zh:ff` | 内线 / 内通者・スパイ、内部コネ、（また内線電話） | 警方通过【内线】掌握了犯罪团伙的计划。 | 警察は【内通者】を通じて犯罪グループの計画を把握した。 | 1 | 正しい |
| A374 / `w00513:zh:ff` | 爱人 / 配偶者（中国大陸） | 我给父母介绍一下我的【爱人】。 | 両親に私の【妻】を紹介します。 | 1 | 正しい |
| A375 / `w07554:zh:ff` | 尽 / 極力、できるだけ、最優先にする | 座位有限，我们要【尽】着老人和孩子先坐。 | 座席が限られているので、お年寄りと子供を【最優先に】座らせよう。 | 1 | 正しい |
| A376 / `w13032:zh:ff` | 气绝 / 息絶える、死ぬ | 救护车赶到现场时，那名伤者已经【气绝】身亡了。 | 救急車が現場に駆けつけた時、その負傷者はすでに【息絶えて】亡くなっていた。 | 1 | 正しい |
| A377 / `w13123:zh:ff` | 先辈 / 前の世代の人、先人、祖先 | 数百年前的【先辈】们用智慧建造了这座宏伟的古城。 | 数百年前の【先人たち】は、知恵を絞ってこの壮大な古い都市を築き上げた。 | 1 | 正しい |
| A378 / `w01954:zh:ff` | 汤 / スープ、汁、お湯、煎じ薬 | 妈妈做的鸡蛋【汤】非常好喝。 | 母が作った卵【スープ】はとてもおいしい。 | 1 | 正しい |
| A379 / `w02693:zh:ff` | 俩 / （口語）二つ、二人、いくつか | 我们【俩】是同一所大学毕业的。 | 私たち【二人】は同じ大学の卒業だ。 | 1 | 正しい |
| A380 / `w13264:zh:ff` | 持家 / 家計を切り盛りする・家事をする | 奶奶年轻时非常节省，很会勤俭【持家】。 | 祖母は若い頃とても倹約家で、上手に【家計を切り盛りして】いた。 | 1 | 正しい |
| A381 / `w13198:zh:ff` | 冒头 / 頭を出す、現れる、（端数が）少し出る | 一旦发现不良倾向刚一【冒头】，就要及时制止。 | 良くない傾向が少しでも【現れたら】、すぐに食い止めなければならない。 | 1 | 正しい |
| A382 / `w13142:zh:ff` | 暖房 / 温室・新居祝いに訪れること・暖房 | 这些热带植物在【暖房】里长得很好。 | これらの熱帯植物は【温室】の中でよく育っている。 | 1 | 正しい |
| A383 / `w13063:zh:ff` | 高校 / 大学・専門学校の総称（高等学校の略） | 这所【高校】设有医学院和法学院，每年招收三千名本科生。 | この【大学】には医学部と法学部があり、毎年三千人の学部生を募集している。 | 1 | 正しい |
| A384 / `w13263:zh:ff` | 私服 / （ゲームの）プライベートサーバー、非公式サーバー | 官方正在严厉打击网络游戏的非法【私服】。 | 運営側はオンラインゲームの違法な【非公式サーバー】を厳しく取り締まっている。 | 1 | 正しい |
| A385 / `w01935:zh:ff` | 输 / 負ける、運ぶ、入力する | 昨天的足球比赛我们队【输】了。 | 昨日のサッカーの試合で私たちのチームは【負けた】。 | 1 | 正しい |
| A386 / `w11358:zh:ff` | 淡薄 / （雲・霧・感情・意識などが）希薄な、うすい | 随着时间的推移，他们之间的亲情变得越来越【淡薄】了。 | 時間が経つにつれて、彼らの間の家族の情はだんだん【希薄に】なっていった。 | 1 | 正しい |
| A387 / `w13037:zh:ff` | 居间 / 二者間に立つ、仲介する、あっせんする | 经过律师【居间】调解，双方终于签了和解协议。 | 弁護士が【間に入って】調停した結果、双方はついに和解合意書に署名した。 | 1 | 正しい |
| A388 / `w13244:zh:ff` | 面面 / 各方面、あらゆる面 | 她做事非常细心，总是力求【面面】俱到。 | 彼女は仕事が非常に丁寧で、常に【あらゆる面】に気を配ろうとする。 | 1 | 正しい |
| A389 / `w13228:zh:ff` | 拍子 / 拍子・ラケット・ハエたたき | 他拿起网球【拍子】去球场打球了。 | 彼はテニス【ラケット】を手に取ってコートへ球を打ちに行った。 | 1 | 正しい |
| A390 / `w07388:zh:ff` | 煎 / 少量の油で焼く、ソテーする | 早上妈妈在平底锅里给我【煎】了两个鸡蛋。 | 朝、母がフライパンで卵を二つ【焼いて】くれた。 | 1 | 正しい |
| A391 / `w08075:zh:ff` | 溜 / こっそり抜け出す、滑る | 趁大家不注意，他悄悄从后门【溜】了出去。 | 皆が気づかないうちに、彼はこっそり裏口から【抜け出した】。 | 1 | 正しい |
| A392 / `w13132:zh:ff` | 体裁 / 文学作品のジャンル・様式 | 小说和诗歌是不同的文学【体裁】。 | 小説と詩は異なる文学【ジャンル】だ。 | 1 | 正しい |
| A393 / `w13203:zh:ff` | 满腹 / 胸いっぱいに満ちていること（知識や感情などが） | 他【满腹】心事，一整天都没有说话。 | 彼は【胸いっぱいに】悩み事を抱えていて、一日中何も話さなかった。 | 1 | 正しい |
| A394 / `w00770:zh:ff` | 交 / 手渡す、納める、交わる、友人を作る | 请大家明天早上【交】作业。 | 皆さん、明日の朝に宿題を【提出して】ください。 | 1 | 正しい |
| A395 / `w00115:zh:ff` | 干 / 木の幹、する、働く、有能な、幹部 | 你周末打算【干】什么？ | 週末は何を【する】予定ですか。 | 1 | 正しい |
| A396 / `w13209:zh:ff` | 有志 / 大志を抱いていること | 他从小就是一个【有志】青年，立志要造福家乡。 | 彼は幼い頃から【大志を抱く】青年で、故郷に貢献することを志していた。 | 1 | 正しい |
| A397 / `w04905:zh:ff` | 铺 / 敷く、広げる、並べる | 睡觉前，妈妈在床上【铺】了一条干净的毛毯。 | 寝る前に、母はベッドの上に清潔な毛布を一枚【敷いた】。 | 1 | 正しい |
| A398 / `w11145:zh:ff` | 京都 / 京都、首都 | 日本【京都】保留了许多历史悠久的寺庙。 | 日本の【京都】には、歴史の長い寺院がたくさん残っている。 | 1 | 正しい |
| A399 / `w01317:zh:ff` | 并 / そして、また、全く（〜ない）、合わせる | 这道题其实【并】不难，你再想想。 | この問題は実は【決して】難しくないから、もう一度考えてみて。 | 1 | 正しい |
| A400 / `w13133:zh:ff` | 大作 / （相手の作品の敬称）ご高著、または大いに起こる・激しく発生する | 窗外狂风【大作】，我们别出去了。 | 外は強風が【吹き荒れて】いるので、出かけるのはやめよう。 | 1 | 正しい |

## 付録B: 読んだ重点236件の全判定

タグ: zh-function=機能語候補、zh-single=1文字対象、vi-function=機能語、vi-classifier/function=viの助数的・接辞的候補、short=1文字span、long=8文字以上、repeated=複数出現、neighbour-risk=隣語を含む候補。タグは抽出条件で、言語的な正解を表しません。

| No. / Key | 対象 / 意味 | 原文 | 日本語（現 span） | occurrence | 判定 / 抽出タグ |
|---|---|---|---|---:|---|
| B1 / `w00187:zh:card` | 进来 / 文脈で確認 | 外面很冷，快【进来】吧。 | 外は寒いから、早く【入っておいで】。 | 1 | 正しい / zh-function |
| B2 / `w02030:zh:card` | 下去 / 文脈で確認 | 请大家继续说【下去】。 | 皆さん、どうぞ話を【続けて】ください。 | 1 | 正しい / zh-function |
| B3 / `w00238:zh:ff` | 没 / 〜ない、持っていない（有無・完了の否定） | 我今天【没】带雨伞。 | 私は今日、傘を持ってき【ていません】。 | 1 | 正しい / zh-function |
| B4 / `w00148:zh:ff` | 和 / 〜と（並列・共同）、引き分ける、和解する、合計 | 我【和】姐姐明天一起去看电影。 | 私【と】姉は明日一緒に映画を見に行きます。 | 1 | 正しい / zh-function, zh-single |
| B5 / `w00055:zh:ff` | 从 / 〜から、〜より、従う | 他昨天【从】北京回来了。 | 彼は昨日、北京【から】帰ってきた。 | 1 | 正しい / zh-function, zh-single |
| B6 / `w03056:zh:ff` | 呀 / 〜だなあ、〜かい（驚きや疑問を表す語気助詞） | 这么晚了，你还要去哪儿【呀】？ | こんなに遅いのに、まだどこへ行くの？（無印:particle） | — | 正しい / zh-function, zh-single |
| B7 / `w00296:zh:card` | 起来 / 文脈で確認 | 大家请站【起来】。 | 皆さん、立ち【上がって】ください。 | 1 | 正しい / zh-function |
| B8 / `w00091:zh:ff` | 都 / すべて、みな、すでに、〜さえも | 我们【都】是好朋友。 | 私たちは【みんな】仲の良い友達だ。 | 1 | 正しい / zh-function |
| B9 / `w00135:zh:ff` | 还 / まだ、さらに、やはり、また | 他在学校，【还】没有回家。 | 彼は学校にいて、【まだ】家に帰っていません。 | 1 | 正しい / zh-function |
| B10 / `w00568:zh:ff` | 场 / 広場、場所、催しや試合などを数える助数詞 | 今天下午有一【场】足球比赛。 | 今日の午後、サッカーの試合が一【試合】あります。 | 2 | 正しい / zh-function, repeated |
| B11 / `w03150:zh:ff` | 着 / 触れる、火がつく、眠りにつく、達成する | 他太累了，一躺到床上就睡【着】了。 | 彼はとても疲れていて、ベッドに横になるとすぐに【眠りについた】。 | 1 | 範囲が広い / zh-function, zh-single |
| B12 / `w00051:zh:card` | 出去 / 文脈で確認 | 今天很冷，我不想【出去】。 | 今日はとても寒いので、【外に出】たくありません。 | 1 | 正しい / zh-function |
| B13 / `w03019:zh:ff` | 项 / うなじ、項目、事柄を数える量詞 | 这【项】任务必须在星期五之前完成。 | この任務は金曜日までに完了させなければならない。（無印:classifier） | — | 正しい / zh-function |
| B14 / `w01434:zh:ff` | 顿 / 立ち止まる、整える、食事や叱責などの回数を数える量詞 | 昨天我请朋友吃了一【顿】晚饭。 | 昨日、私は友人に夕食をごちそうしました。（無印:classifier） | — | 正しい / zh-function, zh-single |
| B15 / `w00479:zh:ff` | 着 / ～している・～してある（動作や状態の持続を表す助詞） | 外边下【着】雨，别出去了。 | 外は雨が降っ【ている】から、出かけないで。 | 1 | 正しい / zh-function, zh-single |
| B16 / `w00026:zh:ff` | 别 / 別れる、区別する、ほかの、〜するな | 上课了，请【别】说话。 | 授業が始まりました、話さ【ないで】ください。 | 1 | 正しい / zh-function, zh-single |
| B17 / `w02158:zh:ff` | 只 / 鳥や動物、対の片方、船などを数える量詞 | 姐姐家里养了两【只】可爱的小猫。 | 姉の家ではかわいい子猫を二【匹】飼っている。 | 1 | 正しい / zh-function |
| B18 / `w00276:zh:ff` | 呢 / 文末の語気助詞（疑問・持続など） | 我的书包在桌子上，你的【呢】？ | 私のかばんは机の上にありますが、あなたのは？（無印:particle） | — | 正しい / zh-function |
| B19 / `w00163:zh:ff` | 会 / 〜できる、〜だろう、会う、会議、集まり | 我弟弟五岁了，还不【会】游泳。 | 私の弟は五歳ですが、まだ泳げません。（無印:merged） | — | 正しい / zh-function |
| B20 / `w00067:zh:ff` | 地 / 〜く、〜に（連用修飾語を作る構造助詞） | 她高兴【地】笑了起来。 | 彼女は嬉しそうに笑い出した。（無印:particle） | — | 正しい / zh-function, zh-single |
| B21 / `w03178:zh:ff` | 种 / 植える、栽培する | 爷爷在院子里【种】了很多西红柿。 | 祖父は庭にたくさんのトマトを【植えた】。 | 1 | 正しい / zh-function |
| B22 / `w00958:zh:ff` | 让 / 譲る、～させる、（受身）～に…される | 老师【让】我看这本书。 | 先生は私にこの本を読ませた。（無印:merged） | — | 正しい / zh-function, zh-single |
| B23 / `w00068:zh:ff` | 的 / 〜の、〜のもの（連体修飾・所有などを表す構造助詞） | 这是我【的】汉语书。 | これは私【の】中国語の本です。 | 1 | 正しい / zh-function, zh-single, repeated |
| B24 / `w10907:zh:ff` | 幢 / 建物を数える助数詞、舟や車の幕 | 我们公司就在前面那【幢】白色的大楼里办公。 | 私たちの会社は、すぐ前のあの白いビルの中で業務を行っています。（無印:classifier） | — | 正しい / zh-function, zh-single |
| B25 / `w02393:zh:ff` | 得 / 〜しなければならない、必要とする | 时间不早了，我【得】马上回家做饭。 | もう遅い時間だから、私はすぐに帰って食事を作ら【なければならない】。 | 1 | 正しい / zh-function |
| B26 / `w03613:zh:ff` | 届 / 至る、期日になる、（会議や卒業年度などの）回・期 | 一共有五百多名学生参加了这【届】运动会。 | 合わせて五百名余りの学生が今回の運動会に参加した。（無印:classifier） | — | 正しい / zh-function |
| B27 / `w00094:zh:ff` | 对 / 正しい、〜に対して、向かい合う、対（つい） | 你说的很【对】。 | あなたの言う【通り】です。 | 1 | 正しい / zh-function |
| B28 / `w00124:zh:ff` | 给 / 与える、〜に、〜のために、〜される（受身） | 妈妈【给】我买了一本书。 | 母が私【に】本を一冊買ってくれた。 | 1 | 正しい / zh-function, zh-single |
| B29 / `w00433:zh:ff` | 也 / ～もまた | 姐姐喜欢吃苹果，我【也】喜欢。 | 姉はリンゴを食べるのが好きで、私【も】好きです。 | 1 | 正しい / zh-function, zh-single |
| B30 / `w00628:zh:ff` | 得 / （動詞・形容詞の後に用い結果・程度・可能を表す構造助詞） | 她汉字写【得】非常漂亮。 | 彼女は漢字をとてもきれいに書きます。（無印:particle） | — | 正しい / zh-function |
| B31 / `w01048:zh:ff` | 头 / 名詞を作る接尾辞 | 花园里有一块很大的石【头】。 | 庭にとても大きな石が一つあります。（無印:affix） | — | 正しい / zh-function, zh-single |
| B32 / `w03053:zh:ff` | 牙 / 歯、象牙 | 少吃甜的东西对保护【牙】有好处。 | 甘いものを控えることは【歯】を守るのに良い。 | 1 | 正しい / zh-single |
| B33 / `w00687:zh:ff` | 刚 / ちょうど、ついさっき、かたい | 他【刚】走，你现在去还能看见他。 | 彼は今出た【ばかり】だから、すぐ行けばまだ会えます。 | 1 | 正しい / zh-single |
| B34 / `w02693:zh:ff` | 俩 / （口語）二つ、二人、いくつか | 我们【俩】是同一所大学毕业的。 | 私たち【二人】は同じ大学の卒業だ。 | 1 | 正しい / zh-single |
| B35 / `w02302:zh:ff` | 潮 / 潮、湿っている、流行している、ダサい（俗語） | 一直下雨，房间里的衣服都变【潮】了。 | ずっと雨が降っていて、部屋の服がすっかり【湿っぽく】なった。 | 1 | 正しい / zh-single |
| B36 / `w00056:zh:ff` | 错 / 間違い、誤った、悪い、食い違う | 对不起，我写【错】了。 | すみません、書き【間違え】ました。 | 1 | 正しい / zh-single |
| B37 / `w01254:zh:ff` | 租 / 借りる、貸す、賃貸料、租税 | 我在学校附近【租】了一间房子。 | 私は学校の近くに部屋を一つ【借りました】。 | 1 | 正しい / zh-single |
| B38 / `w04796:zh:ff` | 赖 / 頼る、居座る、しらを切る、責任をなすりつける、ならず者の | 这件事明明是你自己做错的，不能【赖】别人。 | この件は明らかに君自身が間違えたのだから、他人の【せいにして】はいけない。 | 1 | 正しい / zh-single |
| B39 / `w02891:zh:ff` | 帅 / ハンサムな、かっこいい、統帥、将帥 | 他穿上这件新西装显得真【帅】。 | 彼はこの新しいスーツを着ると本当に【かっこよく】見える。 | 1 | 正しい / zh-single |
| B40 / `w10079:zh:ff` | 虚 / 空虚な、偽りの、体力が衰えた、むなしい | 他大病初愈，身体还很【虚】，需要多休息。 | 彼は大病が治ったばかりでまだ【体力が衰えて】いるため、十分な休養が必要だ。 | 1 | 正しい / zh-single |
| B41 / `w04788:zh:ff` | 酷 / 残酷な、強烈な、（外来語）クールで格好いい | 那个年轻人在舞台上弹吉他的样子真【酷】。 | あの若者がステージでギターを弾く姿は本当に【クールで格好いい】。 | 1 | 正しい / zh-single, long |
| B42 / `w01954:zh:ff` | 汤 / スープ、汁、お湯、煎じ薬 | 妈妈做的鸡蛋【汤】非常好喝。 | 母が作った卵【スープ】はとてもおいしい。 | 1 | 正しい / zh-single |
| B43 / `w00078:zh:ff` | 点 / 点、少し、〜時、注文する、火をつける | 我现在去饭店【点】菜。 | 私は今レストランへ料理を【注文し】に行く。 | 1 | 正しい / zh-single |
| B44 / `w07054:zh:ff` | 横 / 横暴である、理不尽である、思いがけない | 那个人说话太【横】，大家都不想理他。 | あの人は話し方があまりに【横暴な】ので、誰も相手にしたがらない。 | 1 | 正しい / zh-single |
| B45 / `w03796:zh:ff` | 枪 / 銃、ピストル、やり（槍） | 在那个国家，普通人是禁止买【枪】的。 | その国では、一般人が【銃】を買うことは禁止されている。 | 1 | 正しい / zh-single |
| B46 / `w01113:zh:ff` | 信 / 手紙、信じる、信用 | 我昨天给妈妈写了一封【信】。 | 私は昨日、母に【手紙】を一通書きました。 | 1 | 正しい / zh-single |
| B47 / `w02810:zh:ff` | 圈 / 輪、円、界隈・サークル、囲む、丸をつける | 请把正确的答案用红笔【圈】出来。 | 正しい答えを赤ペンで【丸く囲んで】ください。 | 1 | 正しい / zh-single |
| B48 / `w08980:zh:ff` | 捎 / ついでに持って行く、届ける | 你去邮局的时候，顺便帮我把这封信【捎】去吧。 | 郵便局へ行く時、ついでにこの手紙を【持って行って】くれない？ | 1 | 正しい / zh-single |
| B49 / `w05641:zh:ff` | 拨 / かき分ける、ダイヤルを回す、割り当てる、弾く、（助数詞）組・群れ | 请直接【拨】这个电话号码联系我们。 | 直接この電話番号に【かけて】私たちに連絡してください。 | 1 | 正しい / zh-single |
| B50 / `w00768:zh:ff` | 讲 / 話す、説明する、重んじる | 奶奶每天晚上给我们【讲】故事。 | 祖母は毎晩私たちに昔話を【して】くれます。 | 1 | 例外にすべき / zh-single |
| B51 / `w01064:zh:ff` | 网 / 網、ネットワーク、網で捕る | 我现在上【网】查一下火车票。 | 今【インターネット】で列車の切符を調べてみます。 | 1 | 正しい / zh-single |
| B52 / `w00235:zh:ff` | 慢 / 遅い、ゆっくりしている | 这辆公共汽车开得很【慢】。 | このバスはとても【ゆっくり】走っています。 | 1 | 正しい / zh-single |
| B53 / `w03425:zh:ff` | 洞 / 洞窟、穴 | 这双袜子破了一个【洞】，不能再穿了。 | この靴下は【穴】が一つ開いてしまったので、もう履けない。 | 1 | 正しい / zh-single, short |
| B54 / `w00638:zh:ff` | 掉 / 落ちる、落とす、なくす、向きを変える、（動詞の後で）完了・除去を表す | 树上的叶子都【掉】下来了。 | 木の葉が全部【落ち】てしまいました。 | 1 | 正しい / zh-single |
| B55 / `w02749:zh:ff` | 哪 / 〜だなあ、〜ね（nの後の語気助詞「啊」の音変） | 谢谢您【哪】，给您添麻烦了！ | ありがとうございます【ね】、ご迷惑をおかけしました！ | 1 | 正しい / zh-single |
| B56 / `w02422:zh:ff` | 堵 / 塞ぐ、詰まる、（心が）塞がる、壁の助数詞 | 上班时间这条路总是很【堵】。 | 通勤時間はいつもこの道がとても【渋滞する】。 | 1 | 正しい / zh-single |
| B57 / `w02183:zh:ff` | 钟 / 鐘；時計；時間、時刻を表す語 | 我每天早上坐二十分【钟】地铁去上班。 | 私は毎朝二十【分間】地下鉄に乗って出勤する。 | 1 | 範囲が広い / zh-single |
| B58 / `w04973:zh:ff` | 赛 / 競う、競争、試合、〜に勝る | 两个班明天要【赛】一场足球。 | 二つのクラスは明日サッカーの【試合】をすることになっている。 | 1 | 正しい / zh-single |
| B59 / `w01775:zh:ff` | 念 / 声に出して読む、通学・勉強する、思う、二十（大字） | 请大声【念】这首诗。 | この詩を大きな声で【読んで】ください。 | 1 | 正しい / zh-single |
| B60 / `w02765:zh:ff` | 牌 / 看板、プレート、ブランド、トランプや麻雀の札・牌 | 休息的时候，老人们喜欢在公园里打【牌】。 | 休憩時間に、お年寄りたちは公園で【トランプ】をするのが好きだ。 | 1 | 正しい / zh-single |
| B61 / `w04881:zh:ff` | 泥 / 泥、粘土、ペースト状のもの | 下过雨后路不好走，他的鞋上沾满了【泥】。 | 雨が降った後は道が歩きにくく、彼の靴は【泥】だらけになった。 | 1 | 正しい / zh-single |
| B62 / `w03708:zh:ff` | 煤 / 石炭 | 以前人们冬天主要靠烧【煤】来取暖。 | 昔、人々は冬に主に【石炭】を燃やして暖を取っていた。 | 1 | 正しい / zh-single |
| B63 / `w02078:zh:ff` | 烟 / 煙、霧；たばこ；（煙で目が）しみる | 医院里不能抽【烟】。 | 病院の中では【たばこ】を吸ってはいけない。 | 1 | 正しい / zh-single |
| B64 / `w01361:zh:ff` | 城 / 城壁、都市、町 | 周末我们一起坐车进【城】买东西吧。 | 週末は一緒に車に乗って【町】へ買い物に行きましょう。 | 1 | 正しい / zh-single, short |
| B65 / `w08231:zh:ff` | 闷 / 蒸し暑い、息苦しい、密閉する、こもる | 夏天暴风雨来之前，天气总是特别【闷】。 | 夏に嵐が来る前は、決まって天気がとても【蒸し暑い】。 | 1 | 正しい / zh-single |
| B66 / `w07031:zh:ff` | 核 / （果実の）種、核、原子核、照合する・調べる | 吃桃子的时候小心别把【核】咽下去。 | 桃を食べる時は【種】を飲み込まないように気をつけて。 | 1 | 正しい / zh-single |
| B67 / `w05298:zh:ff` | 扎 / 刺す、突き刺す、（ビールの）ジョッキ | 护士把针头【扎】进了他的手臂。 | 看護師は彼の腕に注射針を【刺した】。 | 1 | 正しい / zh-single |
| B68 / `w10201:zh:ff` | 验 / 検査する、試験する、確かめる | 进站前，工作人员会仔细【验】每位旅客的车票。 | 駅に入る前に、係員が乗客一人ひとりの切符を念入りに【改める】。 | 1 | 正しい / zh-single |
| B69 / `w07185:zh:ff` | 晃 / 揺れる、揺らす、ぶらつく | 风太大了，树枝不停地来回【晃】。 | 風が強すぎて、木の枝が絶えず左右に【揺れて】いる。 | 1 | 正しい / zh-single |
| B70 / `w05620:zh:ff` | 憋 / 息が詰まる、こらえる、我慢する | 他在水下【憋】了一分多钟。 | 彼は水中で一分以上【息を止めた】。 | 1 | 正しい / zh-single |
| B71 / `w08466:zh:ff` | 刨 / 掘る、差し引く、除外する（口語） | 农民们正在地里用锄头【刨】土豆。 | 農家の人たちは畑でくわを使ってじゃがいもを【掘って】いる。 | 1 | 正しい / zh-single |
| B72 / `w00824:zh:ff` | 克 / グラム、克服する、打ち勝つ | 这个小苹果重两百【克】。 | この小さいリンゴは重さが二百【グラム】あります。 | 1 | 正しい / zh-single |
| B73 / `w03284:zh:ff` | 猜 / 推測する、当て推量する | 你【猜】我今天在书店买到了什么好书？ | 今日私が書店でどんな良い本を買ったか【当ててみて】。 | 1 | 正しい / zh-single |
| B74 / `w03224:zh:ff` | 棒 / 棒、こん棒、すばらしい、すごい | 你的汉语说得真【棒】，发音很标准。 | あなたの中国語は本当に【素晴らしくて】、発音がとても正確だ。 | 1 | 正しい / zh-single |
| B75 / `w01530:zh:ff` | 管 / 管理する、構う、世話をする、管、パイプ | 这件事你不用【管】，我自己能做好。 | このことは【構わないで】、私一人でちゃんとできるから。 | 1 | 正しい / zh-single |
| B76 / `w07072:zh:ff` | 哄 / あやす、なだめる、だます、言いくるめる | 妹妹哭了半天，我怎么也【哄】不好她。 | 妹がずっと泣いていて、どう【あやして】も泣き止まない。 | 1 | 正しい / zh-single |
| B77 / `w03865:zh:ff` | 社 / 団体・機関、土地の神 | 他大学毕业后进了一家著名的旅行【社】工作。 | 彼は大学を卒業した後、有名な旅行【会社】に入って働いている。 | 1 | 正しい / zh-single |
| B78 / `w00128:zh:ff` | 关 / 閉める、消す、閉じ込める、関所、関わる | 睡觉前请【关】灯。 | 寝る前に電気を【消して】ください。 | 1 | 正しい / zh-single |
| B79 / `w02138:zh:ff` | 照 / 照らす、映す、写真を撮る；〜に従って、〜の通りに | 请大家站好，我给你们【照】一张相。 | 皆さんちゃんと並んでください、写真を一枚【撮ります】よ。 | 1 | 正しい / zh-single |
| B80 / `w00200:zh:ff` | 考 / 試験をする、受験する、調べる | 明天上午我们要【考】汉语。 | 明日の午前、私たちは中国語の【試験を受け】ます。 | 1 | 正しい / zh-single |
| B81 / `w00069:zh:ff` | 等 / 待つ、〜など、等級 | 请你在门口【等】我一下。 | 入り口でちょっと私を【待って】いてください。 | 1 | 正しい / zh-single |
| B82 / `w00637:zh:ff` | 店 / 店、商店、宿屋 | 这家【店】的水果非常新鲜。 | この【店】の果物はとても新鮮です。 | 1 | 正しい / zh-single |
| B83 / `w01011:vi:card` | Sở dĩ / そもそも～のわけは（原因・理由を導く語） | 【Sở dĩ】 tôi đến muộn là vì tắc đường. | 私が遅れたのは、道が渋滞していたからだ。（無印:particle） | — | 正しい / vi-function |
| B84 / `w01757:vi:card` | mẫu thân / 文脈で確認 | Trong thư, nhà văn bày tỏ lòng biết ơn sâu sắc đối với 【mẫu thân】. | 手紙の中で、作家は【母】に対する深い感謝の念を表した。 | 1 | 正しい / short |
| B85 / `w00153:vi:ff` | hoa / 花 | Bông 【hoa】 này rất đẹp. | この【花】はとてもきれいだ。 | 1 | 正しい / short |
| B86 / `w04514:zh:card` | 队伍 / 文脈で確認 | 博物馆门口买票的【队伍】排得很长。 | 博物館の入り口でチケットを買う【列】がとても長く並んでいる。 | 1 | 正しい / short |
| B87 / `w03508:zh:card` | 关键 / 文脈で確認 | 坚持练习是学好一门外语的【关键】。 | 練習を続けることが外国語をマスターする【鍵】だ。 | 1 | 正しい / short |
| B88 / `w07600:vi:card` | tinh hoa / 文脈で確認 | Món ăn truyền thống này là sự kết hợp 【tinh hoa】 của ẩm thực cung đình và dân gian. | この伝統料理は、宮廷料理と庶民料理の【粋】を融合させたものだ。 | 1 | 正しい / short |
| B89 / `w02340:zh:card` | 春季 / 文脈で確認 | 【春季】天气变暖，公园里的花都开了。 | 【春】になり暖かくなって、公園の花がみんな咲いた。 | 1 | 正しい / short |
| B90 / `w00284:zh:card` | 女儿 / 娘（自分の子） | 我和妻子有一个五岁的【女儿】。 | 私と妻には五歳になる【娘】が一人います。 | 1 | 正しい / short |
| B91 / `w07358:zh:card` | 架子 / 文脈で確認 | 请把洗好的碗放在厨房的【架子】上。 | 洗ったお茶碗は台所の【棚】の上に置いてください。 | 1 | 正しい / short |
| B92 / `w07561:zh:card` | 锦旗 / 文脈で確認 | 病人康复后，特地给医生送来了一面【锦旗】表示感谢。 | 患者は快復後、感謝を表すためわざわざ医師に感謝の【旗】を贈った。 | 1 | 正しい / short |
| B93 / `w01941:vi:card` | Số lượng / 文脈で確認 | 【Số lượng】 khách du lịch tăng mạnh trong mùa hè này. | この夏、観光客の【数】が急増しました。 | 1 | 正しい / short |
| B94 / `w01757:zh:card` | 母亲 / 文脈で確認 | 星期天我打算给【母亲】买一件礼物。 | 日曜日に【母】へプレゼントを一つ買うつもりだ。 | 1 | 正しい / short |
| B95 / `w03178:vi:ff` | chủng / 種類、種族 | Nhà khoa học đã phát hiện một biến 【chủng】 vi rút mới. | 科学者は新しいウイルスの変異【株】を発見した。 | 1 | 正しい / short |
| B96 / `w06568:zh:card` | 风筝 / 凧（たこ） | 孩子们在草地上开心地放【风筝】。 | 子供たちが芝生の上で楽しそうに【凧】揚げをしている。 | 1 | 正しい / short |
| B97 / `w07236:zh:card` | 火焰 / 文脈で確認 | 蜡烛的【火焰】在微风中轻轻摇晃。 | ろうそくの【炎】がそよ風の中で静かに揺れている。 | 1 | 正しい / short |
| B98 / `w07547:zh:card` | 金子 / 金、黄金 | 工人们在这座矿山里挖出了闪闪发光的【金子】。 | 作業員たちはこの鉱山でキラキラと輝く【金】を掘り出した。 | 1 | 正しい / short |
| B99 / `w10152:zh:card` | 牙齿 / 文脈で確認 | 为了保护【牙齿】，我们每天都要认真刷牙。 | 【歯】を守るために、私たちは毎日丁寧に歯を磨かなければならない。 | 1 | 正しい / short, repeated |
| B100 / `w02766:zh:ff` | 盘 / 皿、盆、盤、相場、ディスク、巻く、調べる | 桌子上放着一【盘】新鲜的水果。 | テーブルの上に新鮮な果物が一【皿】置いてある。 | 1 | 正しい / short |
| B101 / `w00571:zh:card` | 车辆 / 文脈で確認 | 今天路上有很多【车辆】。 | 今日は道路にたくさんの【車】が走っている。 | 1 | 正しい / short |
| B102 / `w03758:zh:card` | 皮肤 / 文脈で確認 | 冬天天气干燥，要注意保护【皮肤】。 | 冬は空気が乾燥するので、【肌】を守るよう気をつけなければならない。 | 1 | 正しい / short |
| B103 / `w01203:zh:card` | 早晨 / 文脈で確認 | 【早晨】的空气非常好。 | 【朝】の空気はとても気持ちがいいです。 | 1 | 正しい / short |
| B104 / `w01258:zh:ff` | 嘴 / 口、くちばし、注ぎ口 | 妹妹张开【嘴】笑了起来。 | 妹は【口】を開けて笑い出しました。 | 1 | 正しい / short |
| B105 / `w13245:zh:ff` | 药罐 / 漢方薬を煎じる壺、病気がちで薬ばかり飲んでいる人 | 厨房的炉子上放着一个熬中药的【药罐】。 | 台所のコンロの上に漢方薬を煎じる【壺】が置かれている。 | 1 | 正しい / short |
| B106 / `w01118:zh:card` | 星星 / 文脈で確認 | 今天晚上天上有很多【星星】。 | 今夜は空にたくさんの【星】が出ています。 | 1 | 正しい / short |
| B107 / `w07008:zh:card` | 禾苗 / 文脈で確認 | 一场春雨过后，田野里的【禾苗】长得更绿了。 | 春の雨が降った後、野原の【苗】はさらに緑が濃くなった。 | 1 | 正しい / short |
| B108 / `w04991:zh:card` | 舌头 / 文脈で確認 | 汤太烫了，把我的【舌头】都烫疼了。 | スープが熱すぎて、【舌】をやけどして痛くなった。 | 1 | 正しい / short |
| B109 / `w06889:zh:card` | 光芒 / 文脈で確認 | 太阳从云层后面露出来，射出耀眼的【光芒】。 | 太陽が雲の後ろから顔を出し、まばゆい【光】を放った。 | 1 | 正しい / short |
| B110 / `w00324:zh:card` | 上边 / 上、上の方、上部 | 猫在桌子【上边】睡觉。 | 猫が机の【上】で寝ています。 | 1 | 正しい / short |
| B111 / `w03704:zh:card` | 毛笔 / 文脈で確認 | 爷爷每天早上都用【毛笔】练习书法。 | 祖父は毎朝、【筆】を使って書道の練習をしている。 | 1 | 正しい / short |
| B112 / `w04834:zh:card` | 旅店 / 文脈で確認 | 天黑了，我们在车站附近找了一家小【旅店】住下。 | 暗くなったので、私たちは駅の近くで小さな【宿】を見つけて泊まった。 | 1 | 正しい / short |
| B113 / `w03798:zh:card` | 墙壁 / 文脈で確認 | 房间的【墙壁】上挂着一幅美丽的画。 | 部屋の【壁】に美しい絵が一枚掛かっている。 | 1 | 正しい / short |
| B114 / `w02061:zh:card` | 形状 / 文脈で確認 | 天上的云有各种各样的【形状】。 | 空の雲にはさまざまな【形】がある。 | 1 | 正しい / short |
| B115 / `w03511:zh:card` | 光线 / 文脈で確認 | 房间里的【光线】太暗，看书对眼睛不好。 | 部屋の【光】が暗すぎて、読書をするのは目に良くない。 | 1 | 正しい / short |
| B116 / `w08393:zh:card` | 泥土 / 文脈で確認 | 春雨过后，空气中弥漫着【泥土】的芬芳。 | 春雨のあと、空気中に【土】の香りが漂っている。 | 1 | 正しい / short |
| B117 / `w03135:zh:card` | 运气 / 文脈で確認 | 祝你今天有个好【运气】。 | 今日あなたに良い【運】があることを祈っています。 | 1 | 正しい / short |
| B118 / `w01411:zh:card` | 底下 / 文脈で確認 | 小猫藏在床【底下】不出来。 | 子猫がベッドの【下】に隠れて出てこない。 | 1 | 正しい / short |
| B119 / `w03657:zh:card` | 空中 / 文脈で確認 | 有几只小鸟正在【空中】自由地飞翔。 | 数羽の小鳥が【空】を自由に飛び回っている。 | 1 | 正しい / short |
| B120 / `w00399:zh:card` | 下边 / 文脈で確認 | 小狗在桌子【下边】。 | 子犬は机の【下】にいます。 | 1 | 正しい / short |
| B121 / `w00847:zh:card` | 理想 / 文脈で確認 | 我的【理想】是当一名医生。 | 私の【夢】は医者になることです。 | 1 | 正しい / short |
| B122 / `w06103:zh:card` | 大家庭 / 文脈で確認 | 欢迎你加入我们这个温暖的【大家庭】。 | 私たちのこの温かい【大家族のような集団】へようこそ。 | 1 | 正しい / long |
| B123 / `w13028:zh:ff` | 勘定 / 実地調査して境界などを確定する | 两国派专家去山区重新【勘定】了边界。 | 両国は専門家を山岳地帯に派遣し、国境線を改めて【実地調査のうえ確定した】。 | 1 | 正しい / long |
| B124 / `w12638:zh:ff` | 中欧 / 中国とヨーロッパ | 这列火车连接了【中欧】两地的许多大城市。 | この列車は【中国とヨーロッパ】の両地域の多くの大都市を結んでいる。 | 1 | 正しい / long |
| B125 / `w00551:vi:card` | bất đồng / 文脈で確認 | Hai bên vẫn còn 【bất đồng】 về giá cả. | 双方はまだ価格について【意見が一致していない】。 | 1 | 正しい / long |
| B126 / `w08885:zh:card` | 如意 / 文脈で確認 | 祝你在新的一年里万事【如意】。 | 新しい一年、すべてのことが【思い通りになりますように】。 | 1 | 範囲が広い / long, neighbour-risk |
| B127 / `w09850:zh:ff` | 下海 / 海に出る、（安定職を辞めて）実業界に身を投じる | 他辞去了机关的工作，决定【下海】经商。 | 彼は役所の仕事を辞め、【実業界に身を投じて商売をする】ことに決めた。 | 1 | 範囲が広い / long |
| B128 / `w13075:zh:ff` | 算数 / 約束を守る、有効である、数に入る | 我说话向来【算数】，答应借给你的钱明天一定给你。 | 私はいつだって【言ったことは守る】から、貸すと約束したお金は明日必ず渡すよ。 | 1 | 正しい / long |
| B129 / `w06701:zh:card` | 告知 / 文脈で確認 | 如果行程有变，请提前【告知】我们。 | もし予定に変更があれば、事前に【お知らせください】。 | 1 | 正しい / long |
| B130 / `w09092:zh:card` | 湿润 / 文脈で確認 | 一场春雨过后，田野里的泥土变得格外【湿润】。 | 春雨が降ったあと、野原の土はひときわ【しっとりと潤った】。 | 1 | 正しい / long |
| B131 / `w07956:zh:card` | 冷落 / 文脈で確認 | 他忙于招待新朋友，不小心【冷落】了旁边的老同学。 | 彼は新しい友人をもてなすのに忙しく、うっかり隣の旧友を【ないがしろにして】しまった。 | 1 | 正しい / long |
| B132 / `w06073:zh:card` | 措手不及 / 文脈で確認 | 突然的变化让大家【措手不及】。 | 突然の変化に、みんなは【不意を突かれて対応が間に合わなかった】。 | 1 | 正しい / long |
| B133 / `w13034:zh:ff` | 疑狱 / 罪状の判断が難しい裁判事件 | 由于缺乏关键证据，这起案件成了一桩难断的【疑狱】。 | 決定的な証拠が欠けているため、この事件は【判断の難しい裁判事件】となった。 | 1 | 正しい / long |
| B134 / `w09677:zh:card` | 威风 / 文脈で確認 | 他穿上军装，看起来十分【威风】。 | 彼は軍服を着ると、とても【威厳があって堂々として】見える。 | 1 | 正しい / long |
| B135 / `w12744:zh:ff` | 温存 / 優しくいたわる、情愛がこもっている | 老夫妻俩互相【温存】地聊着过去的事。 | 老夫婦は互いに【優しくいたわり合いながら】昔のことを話している。 | 1 | 範囲が広い / long |
| B136 / `w07800:zh:card` | 刻舟求剑 / 文脈で確認 | 时代变了，再用老办法就是【刻舟求剑】。 | 時代が変わったのに古い方法を使い続けるのは、【変化に気づかず固執する】ようなものだ。 | 1 | 正しい / long |
| B137 / `w10921:zh:card` | 灼热 / 文脈で確認 | 沙漠里吹着【灼热】的风。 | 砂漠では【焼けつくように熱い】風が吹いている。 | 1 | 正しい / long |
| B138 / `w08203:zh:card` | 冒犯 / 文脈で確認 | 如果我的话【冒犯】了您，请多包涵。 | もし私の言葉が【失礼にあたりましたら】、どうかご容赦ください。 | 1 | 正しい / long |
| B139 / `w04141:zh:card` | 预期 / 文脈で確認 | 这次活动的效果完全达到了【预期】。 | 今回のイベントの効果は完全に【予期していた通り】になった。 | 1 | 正しい / long |
| B140 / `w07590:zh:card` | 惊奇 / 文脈で確認 | 看到魔术师变出鸽子，孩子们感到十分【惊奇】。 | マジシャンがハトを出すのを見て、子供たちはとても【不思議がって驚いた】。 | 1 | 正しい / long, neighbour-risk |
| B141 / `w02979:zh:card` | 问候 / 文脈で確認 | 回家以后，请代我向你的父母【问候】。 | 家に帰ったら、ご両親に【よろしくお伝えください】。 | 1 | 正しい / long |
| B142 / `w04831:zh:card` | 录音机 / 文脈で確認 | 以前我们学外语的时候，经常使用【录音机】听磁带。 | 以前私たちが外国語を学んでいた頃は、よく【テープレコーダー】を使ってカセットを聞いていた。 | 1 | 正しい / long |
| B143 / `w09115:zh:card` | 使唤 / （人を）こき使う、呼び使う；（道具や家畜を）扱う | 他自己太懒了，总喜欢随便【使唤】别人干活。 | 彼は自分が怠け者すぎて、いつも気軽に他人を【こき使って働かせたがる】。 | 1 | 範囲が広い / long |
| B144 / `w05573:zh:card` | 碧绿 / 文脈で確認 | 雨后的湖水一片【碧绿】，风景美极了。 | 雨上がりの湖の水は一面【エメラルドグリーン】で、景色が実に美しい。 | 1 | 正しい / long |
| B145 / `w05502:zh:card` | 饱满 / 文脈で確認 | 秋天到了，地里的麦穗颗粒【饱满】。 | 秋になり、畑の麦の穂は粒が【ふっくらと実って】いる。 | 1 | 正しい / long |
| B146 / `w10269:zh:card` | 依托 / 文脈で確認 | 这个城市【依托】大学发展新产业。 | この都市は大学を【よりどころとして】新しい産業を発展させている。 | 1 | 正しい / long |
| B147 / `w04635:zh:card` | 过时 / 文脈で確認 | 这种款式的衣服早就【过时】了。 | このデザインの服はとっくに【時代遅れになって】いる。 | 1 | 正しい / long |
| B148 / `w04592:vi:card` | cách tân / 文脈で確認 | Mẫu áo dài 【cách tân】 đang rất được giới trẻ ưa chuộng trong dịp Tết. | 【現代風に刷新された】アオザイのデザインが、旧正月に若者の間で大人気だ。 | 1 | 正しい / long |
| B149 / `w08204:zh:card` | 冒昧 / 文脈で確認 | 【冒昧】问一下，您今年多大年纪了？ | 【ぶしつけな質問ですが】、今年おいくつになられましたか。 | 1 | 範囲が広い / long |
| B150 / `w04419:zh:card` | 出入 / 文脈で確認 | 请出示证件，外来人员不能随便【出入】小区。 | 身分証をご提示ください、外部の人は勝手に団地に【出入りできません】。 | 1 | 正しい / long |
| B151 / `w09082:zh:card` | 失踪 / 文脈で確認 | 救援队正在全力搜寻那名在深山里【失踪】的游客。 | 救助隊は山奥で【行方不明になった】観光客を全力で捜索している。 | 1 | 正しい / long |
| B152 / `w12353:zh:ff` | 根性 / 本性、生まれつきの素質（仏教） | 高僧说这位弟子【根性】聪慧，很容易领悟佛法。 | 高僧はこの弟子は【生まれつき聡明な素質】があり、仏法を悟りやすいと言った。 | 1 | 範囲が広い / long |
| B153 / `w13138:zh:ff` | 题名 / 署名する、記念に名前を書き記す | 很多游客在这座塔下【题名】留念。 | 多くの観光客がこの塔の下に記念として【名前を書き記した】。 | 1 | 正しい / long |
| B154 / `w06522:vi:card` | phân hóa / 文脈で確認 | Kỳ thi năm nay có tính 【phân hóa】 cao, giúp các trường đại học dễ dàng tuyển sinh. | 今年の試験は学力【差がはっきりと出る】内容で、大学側が選抜しやすくなっている。 | 1 | 正しい / long |
| B155 / `w11250:zh:ff` | 护送 / 護衛して送る、エスコートする | 为了保证安全，警方派车【护送】那位重要客人去机场。 | 安全を確保するため、警察は車を出してその重要人物を空港まで【警護しながら送った】。 | 1 | 正しい / long |
| B156 / `w01749:zh:card` | 面对 / 文脈で確認 | 遇到困难的时候，我们要勇敢地【面对】。 | 困難に出会った時は、勇敢に【向き合わなければ】ならない。 | 1 | 正しい / long |
| B157 / `w06131:zh:card` | 代言人 / スポークスマン、代弁者、イメージキャラクター | 这家运动品牌请了一位著名演员做【代言人】。 | このスポーツブランドは有名な俳優を【イメージキャラクター】に起用した。 | 1 | 正しい / long |
| B158 / `w02201:vi:card` | chuyên nghiệp / 専門職の、プロフェッショナルな | Đội ngũ nhân viên ở đây làm việc rất 【chuyên nghiệp】. | ここのスタッフはとても【プロフェッショナル】な仕事ぶりだ。 | 1 | 正しい / long |
| B159 / `w10237:zh:card` | 要紧 / 文脈で確認 | 这只是一点儿小伤，不怎么【要紧】，休息两天就好了。 | これはただの軽い怪我で【大したことはない】から、二日も休めば治るよ。 | 1 | 正しい / long |
| B160 / `w07443:vi:card` | giao tiếp / コミュニケーションをとる、交流・応対する | Kỹ năng 【giao tiếp】 bằng tiếng nước ngoài rất cần thiết khi đi xin việc. | 外国語での【コミュニケーション】能力は就職活動の際にとりわけ重要だ。 | 1 | 正しい / long |
| B161 / `w01713:zh:card` | 连续剧 / 文脈で確認 | 妈妈每天晚上都看那部电视【连续剧】。 | 母は毎晩あの【連続テレビドラマ】を見ています。 | 1 | 正しい / long |
| B162 / `w01438:zh:card` | 发动 / 文脈で確認 | 天气太冷，汽车【发动】不起来。 | 寒すぎて、車の【エンジンがかから】ない。 | 1 | 正しい / long |
| B163 / `w05550:vi:card` | bản sắc / 文脈で確認 | Chúng ta cần tiếp thu cái mới nhưng vẫn phải giữ gìn 【bản sắc】 văn hóa dân tộc. | 新しいものを取り入れつつも、民族文化の【アイデンティティ】を守らなければならない。 | 1 | 正しい / long |
| B164 / `w10230:zh:card` | 遥远 / 文脈で確認 | 天空中那些闪烁的星星距离我们非常【遥远】。 | 空にきらめくあの星たちは、私たちから【気の遠くなるほど離れて】いる。 | 1 | 正しい / long |
| B165 / `w08083:vi:card` | lưu ý / 文脈で確認 | Hành khách xin 【lưu ý】 kiểm tra kỹ hành lý cá nhân trước khi rời khỏi tàu. | 乗客の皆様は、降車の際にお手荷物をよく【ご確認くださいます】ようお願いいたします。 | 1 | 例外にすべき / long |
| B166 / `w12400:vi:card` | nguyên tử / 文脈で確認 | Phân tử nước được cấu tạo từ hai 【nguyên tử】 hiđrô và một nguyên tử ôxy. | 水分子は二つの水素【原子】と一つの酸素原子からできている。 | 1 | 正しい / repeated |
| B167 / `w05190:vi:card` | huyết quản / 文脈で確認 | Tập thể dục đều đặn giúp 【huyết quản】 lưu thông tốt và bảo vệ sức khỏe tim mạch. | 定期的な運動は【血管】の巡りを良くし、心臓や血管の健康を守るのに役立つ。 | 1 | 正しい / repeated |
| B168 / `w10172:zh:card` | 炎症 / 文脈で確認 | 医生给他开了消炎药来消除伤口的【炎症】。 | 医者は傷口の【炎症】を抑えるために彼に抗炎症薬を処方した。 | 1 | 正しい / repeated |
| B169 / `w03614:zh:card` | 今日 / 文脈で確認 | 【今日】的事情最好今日做完，不要拖到明天。 | 【今日】のことは今日のうちに終わらせるのが一番よく、明日に延ばしてはいけない。 | 1 | 正しい / repeated |
| B170 / `w04642:vi:card` | Hải dương / 文脈で確認 | Viện 【Hải dương】 học Nha Trang là nơi lưu giữ hàng ngàn mẫu sinh vật biển quý hiếm. | ニャチャン【海洋】学研究所は数千点もの貴重な海洋生物の標本を保管している場所だ。 | 1 | 正しい / repeated |
| B171 / `w00602:zh:card` | 大海 / 文脈で確認 | 我喜欢在海边看【大海】。 | 私は海辺で【海】を見るのが好きだ。 | 2 | 正しい / repeated |
| B172 / `w01941:zh:card` | 数量 / 文脈で確認 | 请点一下桌子上苹果的【数量】。 | テーブルの上にあるリンゴの【数】を数えてください。 | 1 | 正しい / repeated |
| B173 / `w03811:vi:card` | tình tiết / （物語や出来事の）細かな展開、エピソード、筋 | Bộ phim trinh thám này thu hút khán giả nhờ những 【tình tiết】 bất ngờ đến phút chót. | この探偵映画は、最後まで展開が読めない【展開】で観客を惹きつけている。 | 2 | 正しい / repeated |
| B174 / `w03564:zh:card` | 或是 / あるいは、または | 无论坐火车【或是】坐飞机，我都能准时到达。 | 列車に乗る【にせよ】飛行機に乗るにせよ、時間通りに到着できる。 | 1 | 例外にすべき / repeated |
| B175 / `w00760:zh:card` | 家长 / 保護者、親、一家の主 | 明天学校请学生的【家长】来开会。 | 明日、学校が生徒の【保護者】を呼んで保護者会を開きます。 | 1 | 正しい / repeated |
| B176 / `w01247:zh:card` | 自己 / 自分、自己の | 【自己】的事情要自己做。 | 【自分】のことは自分でしなければなりません。 | 1 | 正しい / repeated |
| B177 / `w12296:vi:card` | trái quyền / 文脈で確認 | Theo luật dân sự, chủ nợ có thể chuyển nhượng 【trái quyền】 cho người khác. | 民法によれば、債権者は【債権】を他人に譲渡することができる。 | 2 | 正しい / repeated |
| B178 / `w00558:vi:card` | tham quan / 文脈で確認 | Du khách rất thích 【tham quan】 phố cổ Hội An. | 観光客はホイアンの旧市街を【観光】するのが大好きだ。 | 2 | 正しい / repeated |
| B179 / `w03415:zh:card` | 电池 / 文脈で確認 | 闹钟没电了，需要换一节新【电池】。 | 目覚まし時計の電池が切れたので、新しい【電池】に替える必要がある。 | 2 | 正しい / repeated |
| B180 / `w13225:zh:ff` | 今朝 / 今日（方言）、現在・今代（文語） | 有诗句说“【今朝】有酒今朝醉”，劝人珍惜当下。 | 「【今日】酒があれば今日のうちに酔う」という詩句があり、今を大切にするよう説いている。 | 1 | 正しい / repeated |
| B181 / `w11394:vi:card` | tâm thần / 文脈で確認 | Sau cú sốc lớn, tinh thần của ông ấy bị suy sụp và phải điều trị tại khoa 【tâm thần】. | 大きなショックを受けた後、彼は精神的に落ち込み、【精神】科で治療を受けなければならなかった。 | 2 | 正しい / repeated |
| B182 / `w10495:zh:card` | 与否 / 文脈で確認 | 成功【与否】，关键要看你努不努力。 | 成功する【かどうか】は、努力するかどうかにかかっている。 | 1 | 正しい / repeated |
| B183 / `w04689:vi:card` | cấp cứu / 文脈で確認 | Bệnh nhân nhanh chóng được xe cứu thương đưa vào khoa 【cấp cứu】 của bệnh viện. | 患者は救急車で速やかに病院の【救急】科へと搬送された。 | 2 | 正しい / repeated |
| B184 / `w00132:zh:card` | 国家 / 文脈で確認 | 中国是一个很大的【国家】。 | 中国はとても大きな【国】です。 | 2 | 正しい / repeated |
| B185 / `w10051:zh:card` | 性命 / 文脈で確認 | 多亏医生及时抢救，才保住了病人的【性命】。 | 医師の迅速な救命処置のおかげで、患者の【命】が助かった。 | 2 | 正しい / repeated |
| B186 / `w13001:zh:ff` | 一刻 / 15分（1時間の4分の1）、または一瞬 | 现在是三点【一刻】，距离开会还有十五分钟。 | 今は三時【十五分】で、会議が始まるまであと十五分ある。 | 1 | 正しい / repeated |
| B187 / `w09469:zh:card` | 天分 / 文脈で確認 | 这个孩子在音乐方面很有【天分】。 | この子は音楽の面でとても【生まれつきの才能】がある。 | 1 | 正しい / neighbour-risk |
| B188 / `w07681:zh:card` | 举一反三 / 文脈で確認 | 学习数学要学会【举一反三】，不能死记硬背。 | 数学を学ぶには、【一を聞いて十を知る】応用力を身につけるべきで、丸暗記してはいけない。 | 1 | 正しい / neighbour-risk |
| B189 / `w06015:zh:card` | 醇厚 / 文脈で確認 | 这种放了十年的老酒味道十分【醇厚】，深受客人喜爱。 | この十年寝かせた古酒はとても【まろやかで味わい深く】、客に大変好評だ。 | 1 | 正しい / neighbour-risk |
| B190 / `w07275:zh:card` | 及其 / 文脈で確認 | 这家公司【及其】子公司都参加了本次展览。 | この会社【およびその】子会社はすべて今回の展示会に参加した。 | 1 | 正しい / neighbour-risk |
| B191 / `w10951:zh:card` | 自强不息 / 文脈で確認 | 不管生活多么艰难，他始终保持着【自强不息】的精神。 | 生活がどんなに苦しくても、彼は常に【自ら努め励んで向上し続ける】精神を保っている。 | 1 | 正しい / neighbour-risk |
| B192 / `w08201:zh:card` | 茂盛 / 文脈で確認 | 夏天到了，院子里的树木长得非常【茂盛】。 | 夏になり、庭の木々がとても【青々と生い茂って】いる。 | 1 | 正しい / neighbour-risk |
| B193 / `w06628:zh:card` | 富强 / 文脈で確認 | 人民生活安定，国家才能更加【富强】。 | 国民の生活が安定してこそ、国はより【豊かで強く】なれる。 | 1 | 正しい / neighbour-risk |
| B194 / `w05425:zh:card` | 安稳 / 文脈で確認 | 喝了一杯热牛奶后，他【安稳】地睡了一觉。 | 温かい牛乳を一杯飲んだ後、彼は【ぐっすりと】眠った。 | 1 | 正しい / neighbour-risk |
| B195 / `w10492:zh:card` | 愚公移山 / 文脈で確認 | 只要有【愚公移山】的精神，再大的困难也能克服。 | 「【愚公山を移す】」という根気強い精神さえあれば、どんなに大きな困難も乗り越えられる。 | 1 | 正しい / neighbour-risk |
| B196 / `w05604:zh:card` | 辩解 / 文脈で確認 | 这件事是你错了，不要再【辩解】了。 | この件はあなたが間違っているのだから、もう【弁解しないで】ください。 | 1 | 正しい / neighbour-risk |
| B197 / `w11425:vi:card` | vô giá / 文脈で確認 | Những bức thư tay của người cha để lại là kỷ vật 【vô giá】 đối với cả gia đình. | 父が遺した手紙の数々は、家族全員にとって【かけがえのない】形見だ。 | 1 | 正しい / neighbour-risk |
| B198 / `w13128:zh:ff` | 送信 / 手紙を届ける、伝言を送る | 邮递员每天骑着自行车去【送信】。 | 郵便配達員は毎日自転車に乗って【手紙を配達に】行く。 | 1 | 正しい / neighbour-risk |
| B199 / `w08871:zh:card` | 容纳 / 文脈で確認 | 这个大厅最多可以【容纳】五百人。 | このホールは最大五百人を【収容できる】。 | 1 | 正しい / neighbour-risk |
| B200 / `w07602:zh:card` | 精练 / 文脈で確認 | 这篇文章语言十分【精练】，没有多余的废话。 | この文章の言葉遣いは非常に【簡潔で要を得ており】、無駄な言葉がない。 | 1 | 正しい / neighbour-risk |
| B201 / `w05427:zh:card` | 安逸 / 文脈で確認 | 他退休后在乡下过着【安逸】的生活。 | 彼は退職後、田舎で【気楽で快適な】生活を送っている。 | 1 | 正しい / neighbour-risk |
| B202 / `w12272:vi:card` | kiểm chứng / 文脈で確認 | Nhà báo phải 【kiểm chứng】 thông tin trước khi đăng bài. | 記者は記事を掲載する前に情報の【真偽を確かめ】なければならない。 | 1 | 正しい / neighbour-risk |
| B203 / `w09512:zh:card` | 通畅 / 文脈で確認 | 这篇文章改过之后读起来很【通畅】。 | この文章は修正したあと、とても【なめらかに】読めるようになった。 | 1 | 正しい / neighbour-risk |
| B204 / `w13035:zh:ff` | 急用 / 急いで必要とする、急場の入り用 | 这笔钱你先留着【急用】，以后再还我。 | このお金は【急場の入り用】に取っておいて、後で返してくれればいい。 | 1 | 正しい / neighbour-risk |
| B205 / `w05551:zh:card` | 本性 / 文脈で確認 | 常言道，江山易改，【本性】难移。 | よく言われるように、【生まれつきの性格】はなかなか変えられない。 | 1 | 正しい / neighbour-risk |
| B206 / `w08910:zh:card` | 散布 / 文脈で確認 | 请不要在网上随意【散布】虚假消息。 | ネット上でむやみにデマを【言い広めないで】ください。 | 1 | 正しい / neighbour-risk |
| B207 / `w07530:vi:card` | giải vi / 文脈で確認 | Đội quân tiếp viện đã kịp thời đến 【giải vi】 cho tòa thành đang bị bao vây. | 援軍が間に合い、包囲されていた城の【囲みを解いた】。 | 1 | 正しい / neighbour-risk |
| B208 / `w01753:zh:card` | 明确 / 文脈で確認 | 开会之前，大家先【明确】一下今天的目标。 | 会議の前に、まず今日の目標を【はっきりさせ】ましょう。 | 1 | 正しい / neighbour-risk |
| B209 / `w07786:zh:card` | 可观 / 文脈で確認 | 这家书店每个月的利润都很【可观】。 | この書店の毎月の利益は【かなりの額にのぼる】。 | 1 | 正しい / neighbour-risk |
| B210 / `w07648:zh:card` | 久仰 / 文脈で確認 | 【久仰】您的大名，今天终于有机会能当面向您请教。 | 【お噂はかねがね伺っておりました】が、今日ついに直接ご教示いただける機会に恵まれました。 | 1 | 範囲が広い / neighbour-risk |
| B211 / `w02627:zh:card` | 尽力 / 文脈で確認 | 遇到困难时，我会【尽力】帮你。 | 困ったときは、【全力を尽くして】あなたを助けます。 | 1 | 正しい / neighbour-risk |
| B212 / `w09555:zh:card` | 投射 / 文脈で確認 | 阳光透过树叶【投射】在草地上。 | 日差しが木の葉を通り抜けて芝生に【降り注いで】いる。 | 1 | 正しい / neighbour-risk |
| B213 / `w08872:zh:card` | 容忍 / 文脈で確認 | 我无法【容忍】他那种不负责任的态度。 | 彼のあの無責任な態度は【我慢できない】。 | 1 | 正しい / neighbour-risk |
| B214 / `w08849:zh:card` | 忍心 / 文脈で確認 | 看到小猫这么可怜，我不【忍心】不管它。 | 子猫がこんなにかわいそうなのを見て、放っておく【気にはなれない】。 | 1 | 正しい / neighbour-risk |
| B215 / `w10057:zh:card` | 凶猛 / 文脈で確認 | 狮子是一种性情【凶猛】的食肉动物。 | ライオンは【気性の荒い】肉食動物だ。 | 1 | 範囲が広い / neighbour-risk |
| B216 / `w03130:zh:card` | 约会 / 文脈で確認 | 今天晚上我有一个【约会】。 | 今晩、私は【デートの約束】がある。 | 1 | 正しい / neighbour-risk |
| B217 / `w01314:zh:card` | 表明 / 文脈で確認 | 他在会上【表明】了自己的态度。 | 彼は会議で自分の態度を【明らかにした】。 | 1 | 正しい / neighbour-risk |
| B218 / `w08110:zh:card` | 露面 / 文脈で確認 | 那位著名的作家很少在公众场合【露面】。 | あの有名な作家は、公の場にめったに【姿を見せない】。 | 1 | 正しい / neighbour-risk |
| B219 / `w04464:zh:card` | 大力 / 大いに、極力、力を入れて | 当地政府正在【大力】发展公共交通。 | 地元政府は現在、公共交通機関の発展に【大いに力を入れて】いる。 | 1 | 正しい / neighbour-risk |
| B220 / `w09177:zh:card` | 守株待兔 / 文脈で確認 | 我们应该主动寻找机会，不能【守株待兔】。 | 私たちは自ら進んでチャンスを探すべきで、【棚からぼた餅を待って】いてはいけない。 | 1 | 正しい / neighbour-risk |
| B221 / `w07990:zh:card` | 立功 / 文脈で確認 | 那位消防员在救援行动中多次【立功】。 | あの消防士は救助活動で何度も【功績を立てた】。 | 1 | 正しい / neighbour-risk |
| B222 / `w03929:zh:card` | 说法 / 文脈で確認 | 那位高僧正在寺庙里为信徒【说法】。 | あの高僧はちょうど寺で信徒たちに【説法をして】いる。 | 1 | 正しい / neighbour-risk |
| B223 / `w02408:vi:card` | điểm danh / 文脈で確認 | Giáo viên thường 【điểm danh】 học sinh vào đầu mỗi buổi học. | 先生はいつも毎回の授業の始めに【出席をとる】。 | 1 | 正しい / neighbour-risk |
| B224 / `w09767:zh:card` | 无力 / 文脈で確認 | 发烧之后，我感觉浑身【无力】。 | 熱が出たあと、全身に【力が入らない】感じがする。 | 1 | 正しい / neighbour-risk |
| B225 / `w03963:zh:card` | 提起 / 文脈で確認 | 他不想再【提起】过去那段伤心的事。 | 彼は過去のあの悲しい出来事をもう【話題にしたくない】。 | 1 | 正しい / neighbour-risk |
| B226 / `w10748:zh:card` | 执着 / 文脈で確認 | 他对音乐非常【执着】，十几年来从未放弃过自己的梦想。 | 彼は音楽に対して非常に【ひたむきで】、十数年来一度も自分の夢を諦めたことがない。 | 1 | 正しい / neighbour-risk |
| B227 / `w09982:zh:card` | 携手 / 文脈で確認 | 两家公司决定【携手】开发新产品。 | 二社は【手を携えて】新製品を開発することを決めた。 | 1 | 正しい / neighbour-risk |
| B228 / `w12889:zh:ff` | 对头 / 正しい、正常である、気が合う、（また軽声で）相手、敵 | 你的学习方法很【对头】，所以进步得特别快。 | あなたの勉強方法はとても【理にかなって】いるので、上達が特に早い。 | 1 | 正しい / neighbour-risk |
| B229 / `w11406:vi:card` | bình thân / （拝礼の後）立ち上がって姿勢を正すこと | Sau khi các quan hành lễ bái kiến, nhà vua liền truyền lệnh cho mọi người 【bình thân】. | 役人たちが拝謁の礼を行うと、王はすぐに皆へ【立ち上がる】よう命じた。 | 1 | 正しい / neighbour-risk |
| B230 / `w00124:vi:ff` | cấp / 支給する、供給する | Trường 【cấp】 sách vở cho học sinh. | 学校が生徒に本やノートを【支給】する。 | 1 | 正しい / vi-classifier/function |
| B231 / `w01954:vi:ff` | thang / 煎じ薬、スープ | Thầy thuốc kê cho ông ba 【thang】 thuốc Bắc để sắc uống. | 漢方医は彼に煎じて飲むための漢方薬を三【服】処方した。 | 1 | 正しい / vi-classifier/function |
| B232 / `w02582:vi:ff` | hệ / 系統、システム（漢越字義はつなぐ・系） | Anh ấy theo học 【hệ】 đào tạo từ xa. | 彼は通信教育【課程】で学んでいる。 | 1 | 正しい / vi-classifier/function |
| B233 / `w03019:vi:ff` | hạng / 等級、ランク、部門 | Đội tuyển của chúng tôi xếp 【hạng】 nhì giải đấu. | 私たちのチームは大会で2【位】になった。 | 1 | 正しい / vi-classifier/function |
| B234 / `w03157:vi:ff` | trận / 戦闘、試合、ひとしきり | Tối qua tôi đã xem một 【trận】 bóng đá rất hay. | 昨夜、私はとても面白いサッカーの【試合】を見た。 | 1 | 正しい / vi-classifier/function |
| B235 / `w07704:vi:ff` | quyển / 輪、一定の範囲、家畜の囲い | Khí 【quyển】 bao quanh Trái Đất giúp bảo vệ sinh vật khỏi bức xạ mặt trời. | 地球を取り巻く【大気圏】は、太陽放射から生物を守るのに役立っている。 | 1 | 範囲が広い / vi-classifier/function |
| B236 / `w09239:vi:ff` | suất / 割り当て分、比率、率いる | Nhà máy đã đầu tư máy móc mới để nâng cao năng 【suất】 lao động. | 工場は労働【生産性】を高めるために新しい機械に投資した。 | 1 | 例外にすべき / vi-classifier/function |
