# PR #9 Japanese highlight gate 2 — PASS

2026-12-23 / Claude Code（新しいセッション、独立レビュー）。対象: [PR #9](https://github.com/hanjejeme2023-oss/kanjibridge-app/pull/9)、製品 HEAD `00a9ea697c84755c914e5386a168715652c97aed`。差分は `3de949a..00a9ea6`。

**判定: PASS。BLOCKER はありません。** 新しい無作為400件で「別の語＋例外にすべき」は **0/400 = 0.00%**（基準 1% 以下）、全誤りは **6/400 = 1.50%**（基準 3% 以下）です。残りは下の SHOULD-FIX です。

レビューの限界: 注釈を作ったのも Claude です。同じ見落としの傾向が残る可能性があります。意味の判定は1人が1回読んだ結果で、全 10,367 件の保証ではありません。

## 指摘

| ID | 重要度 | 内容 |
|---|---|---|
| S1 | SHOULD-FIX | 隣の語が受け持つ文末の形（別・不要 → ないで、可以・能 → できる、得・cần → なければ、想 → たい）を強調に含むものが **33キー**。D92 の規則(2)では外すのが正しい。データ内で扱いが不統一（同じ形を外している例が多い）。 |
| S2 | SHOULD-FIX | `w07634:zh:card` 敬请 → 現在【ご来店ください】。ご来店は 光临 の分。案: 【どうぞ】。（標本外、検索中に発見） |
| S3 | SHOULD-FIX | 単独の誤り: `w07507:zh:card` 節気【二十四節気の一つ】→【二十四節気】、`w08101:zh:card` 龙舟【ドラゴンボートレース】→【ドラゴンボート】、`w03385:zh:ff` 待【いようよ】→【いよう】、`w05656:zh:card` 不定【変わりやすい】→ 例外 merged（変わり は 变化 の分）。 |
| N1 | NIT | 例外 `w00200:vi:ff` khảo は【口頭試問】を強調する案もある（第1回 gate は正しいと判定）。どちらも許容。 |

### 「系統的な誤り」の判断（レビュー上の判断）

S1 は共通の型です。それでも FAIL にしない理由: 対象語の中心は正しく強調されている。余分なのは動詞の文末の形だけ。否定形・可能形は「その語の活用」とも読める（第1回 gate は活用差を誤りにしていない）。件数は 10,367 中 33（0.3%）。率の計算では、標本に入ったものは厳しく「広い」に数えました。この判断に反対する場合は、S1 を直してから再確認してください。

S1 の一覧（直し方: 文末の形を外し、動詞の部分だけを残す）:

- ないで／ないよう／ず（16）: w00908:zh:ff w03152:zh:card w03653:zh:card w04129:zh:card w04906:zh:card w06383:zh:card w06446:zh:card w06481:zh:card w06829:zh:card w07822:zh:ff w08910:zh:card w09624:zh:card w10104:zh:card w10611:zh:card w10964:zh:card w13238:zh:ff
- できる／でき（14）: w02120:zh:card w02480:zh:card w02503:zh:card w02619:zh:card w03451:zh:card w03881:zh:card w04174:zh:card w04431:zh:card w07953:zh:card w08871:zh:card w09008:zh:card w09138:zh:card w09694:zh:card w13172:zh:ff
- なければ（2）: w04505:vi:card w13269:zh:ff
- たい（1）: w02700:zh:card

この一覧は正規表現の検索で拾ったものです。全部の形を拾った保証はありません。

## (a) 無作為400件

seed **20261223**。第1回 gate の文書に出る 622 キーを全て除外。vi:ff は残りが 13 件しかないため全件、他の3層は各 129 件。

| 層 | 全体 | 除外後 | 読んだ数 | 誤り（すべて「広い」） | 別の語 | 例外にすべき |
|---|---:|---:|---:|---:|---:|---:|
| vi:card | 3909 | 3784 | 129 | 0 | 0 | 0 |
| vi:ff | 115 | 13 | 13 | 0 | 0 | 0 |
| zh:card | 5783 | 5565 | 129 | 4 | 0 | 0 |
| zh:ff | 560 | 383 | 129 | 2 | 0 | 0 |
| 合計 | 10367 | 9745 | 400 | **6（1.50%）** | **0** | **0** |

層の大きさで重みを戻した全誤りの推定は約 1.8%（zh:card が多いため）。これも基準内です。「狭い」は 0。標本内の例外3件（w04881:vi:ff、w09613:vi:ff、w13031:zh:ff）は妥当。

| キー | 対象 | 現在 | 案 |
|---|---|---|---|
| w07507:zh:card | 节气 | 二十四節気の一つ | 二十四節気 |
| w09008:zh:card | 伸缩 | 伸縮でき | 伸縮 |
| w06383:zh:card | 多心 | 気を回さないで | 気を回さ |
| w08101:zh:card | 龙舟 | ドラゴンボートレース | ドラゴンボート |
| w03385:zh:ff | 待 | いようよ | いよう |
| w13269:zh:ff | 打点 | 荷造りをしなければ | 荷造り |

許容（defensible）とした例: w13195:vi:ff 放蕩三昧、w04713:zh:ff 一眠り、w12611:zh:ff 写真、w13018:zh:ff 表題。

## (b) 重点150件

条件: card、強調 8 文字以下、00a9ea6 で未変更、第1回のキーと (a) を除外。card の例文には1文字の対象語がないため、機能語 60、量詞に近い形の語 22、補語で終わる形 28、助動詞・受身などで始まる形 20、vi の接辞を持つ語 20 を選びました（文字の形で抽出したため、普通の名詞も含みます）。(a) とは別集計です。

誤り **2/150 = 1.33%**。別の語 0、例外にすべき 1（0.67%）。

| キー | 対象 | 現在 | 案 |
|---|---|---|---|
| w03881:zh:card | 生成 | 生成できる | 生成（S1） |
| w05656:zh:card | 不定 | 変わりやすい | 例外 merged |

許容とした例: w08161:zh:card 忘れ物をし、w05660:zh:card 体調の悪さ。

## (c) 例外55件と第1回の誤りキー

- 例外55件を全て読みました。許容できます（N1 の1件は両方の読み方が可能）。
- 第1回の 38 キーと G3 の 2 キー（w03613:zh:ff → 回、w04219:zh:card → みると）は、すべて提案どおりに直っています。

## データ: PASS

10,367 キーがちょうど1回ずつ。欠け・余りなし。10,312 span ＋ 55 例外。occurrence はすべて存在。例外文書は再生成結果と完全一致。`data.js` の SHA-256 `3eb99e245782a1aae7e76144bd656be9648c7b075441b70f2e1a6f7f0eb84af9`、manifest `2def8d6e8a281af082cfab376d599a6183015a4cb715bdfe26d63460fa568b11`（第1回と同じ、`dc726d3` から差分なし）。

## N14: PASS

- 第1回の2つの問題は直っています。`mark[data-ja]` だけを外し、同じノードへ戻します。他の要素・元の文の mark は測定に残ります。
- 新しい `parity-n14.spec.js` を `3de949a` の parity.js（export を足しただけ）で実行: **2 失敗 / 1 成功**。現在のコード: **3 成功**。3件目（失敗時の復元）は旧コードでも通ります。
- コードを読み、ほかの差を隠す処理は見つかりませんでした。

## 第1回で合格した項目（D89 順序、UI、回帰）

`00a9ea6` が `src/` と `public/` で変えたのは `example-ja-spans.json` だけです。該当コードは変わっていません。

## 実行結果

| 検証 | 結果 |
|---|---|
| test:unit | 464 成功 / 38 ファイル |
| build | 成功（span chunk 617.70 kB、gzip 98.75 kB。サイズ警告は既知） |
| test:build | 6 成功 |
| check:data | 成功 |
| ja-highlight / cards / gate(ff) / parity / parity-n14（ポート 4460–4463、worker 1、trace off） | 75 成功、6 skip（既存）、0 失敗、2.8分 |
| gh pr checks 9 | build-and-test pass（21分50秒）、Cloudflare Pages pass |

full `npm test` は実行していません。終了後、4460–4469 に listener はありません。製品コードとデータは変更していません。

## 次

**Next:** オーナーが Cloudflare のプレビューを確認してマージ。S1–S3 はマージ前でも後でも直せます（データだけの小さい修正）。

## 付録: 読んだキー

乱数は第1回と同じ LCG（`state = imul(1664525, state) + 1013904223`）と Fisher–Yates。層の順は vi:card → vi:ff → zh:card → zh:ff。(b) は同じ乱数状態の続きです。上の表にないキーは、正しいか許容と判定しました。

### A（400、seed 20261223）

```
w04978:vi:card w00339:vi:card w07017:vi:card w12519:vi:card w12960:vi:card w10180:vi:card w12933:vi:card w07580:vi:card
w07214:vi:card w12622:vi:card w07569:vi:card w06636:vi:card w09635:vi:card w12843:vi:card w04543:vi:card w03418:vi:card
w08226:vi:card w10918:vi:card w03731:vi:card w11125:vi:card w12549:vi:card w12332:vi:card w03020:vi:card w04042:vi:card
w10426:vi:card w03307:vi:card w11376:vi:card w07974:vi:card w06257:vi:card w07812:vi:card w11200:vi:card w10488:vi:card
w02820:vi:card w09894:vi:card w05736:vi:card w02177:vi:card w08126:vi:card w02312:vi:card w03907:vi:card w08870:vi:card
w03657:vi:card w11233:vi:card w02251:vi:card w09384:vi:card w01572:vi:card w02850:vi:card w05940:vi:card w10569:vi:card
w01772:vi:card w00378:vi:card w02399:vi:card w06648:vi:card w11201:vi:card w00407:vi:card w12903:vi:card w01768:vi:card
w12981:vi:card w11405:vi:card w03777:vi:card w11356:vi:card w12927:vi:card w05747:vi:card w12853:vi:card w00872:vi:card
w04308:vi:card w03174:vi:card w12607:vi:card w11072:vi:card w07213:vi:card w03316:vi:card w08867:vi:card w03167:vi:card
w06693:vi:card w05976:vi:card w12370:vi:card w12594:vi:card w02742:vi:card w04537:vi:card w00983:vi:card w08859:vi:card
w01884:vi:card w10023:vi:card w06756:vi:card w12833:vi:card w10507:vi:card w04570:vi:card w00494:vi:card w12897:vi:card
w04552:vi:card w08999:vi:card w09053:vi:card w04277:vi:card w01709:vi:card w03314:vi:card w12420:vi:card w03632:vi:card
w03297:vi:card w04032:vi:card w03172:vi:card w12809:vi:card w05424:vi:card w01016:vi:card w10093:vi:card w05950:vi:card
w12707:vi:card w03101:vi:card w10002:vi:card w05156:vi:card w11029:vi:card w12699:vi:card w09140:vi:card w02118:vi:card
w08295:vi:card w12950:vi:card w08144:vi:card w02459:vi:card w10459:vi:card w07548:vi:card w12971:vi:card w12423:vi:card
w11048:vi:card w05189:vi:card w07379:vi:card w01168:vi:card w04044:vi:card w02106:vi:card w12523:vi:card w04890:vi:card
w11094:vi:card w13114:vi:ff w02302:vi:ff w13015:vi:ff w01064:vi:ff w04881:vi:ff w13068:vi:ff w00208:vi:ff
w00958:vi:ff w09613:vi:ff w13195:vi:ff w03865:vi:ff w00568:vi:ff w04905:vi:ff w10205:zh:card w07504:zh:card
w03732:zh:card w07771:zh:card w01453:zh:card w09903:zh:card w04227:zh:card w06909:zh:card w10928:zh:card w00167:zh:card
w01834:zh:card w02102:zh:card w08888:zh:card w06684:zh:card w06784:zh:card w00680:zh:card w09008:zh:card w04112:zh:card
w03888:zh:card w07820:zh:card w10090:zh:card w07507:zh:card w09227:zh:card w00512:zh:card w03994:zh:card w09777:zh:card
w01498:zh:card w06585:zh:card w09341:zh:card w06350:zh:card w09717:zh:card w05257:zh:card w07009:zh:card w02967:zh:card
w07407:zh:card w06043:zh:card w09529:zh:card w07920:zh:card w07606:zh:card w04678:zh:card w02134:zh:card w00897:zh:card
w00531:zh:card w01705:zh:card w02553:zh:card w01248:zh:card w03325:zh:card w06932:zh:card w05822:zh:card w10789:zh:card
w08097:zh:card w07045:zh:card w06222:zh:card w07425:zh:card w00391:zh:card w06687:zh:card w02268:zh:card w05329:zh:card
w06281:zh:card w06659:zh:card w08346:zh:card w06798:zh:card w05214:zh:card w10351:zh:card w00578:zh:card w07096:zh:card
w07890:zh:card w07948:zh:card w00972:zh:card w02915:zh:card w08817:zh:card w02178:zh:card w05142:zh:card w03340:zh:card
w04232:zh:card w07066:zh:card w07959:zh:card w10744:zh:card w06372:zh:card w09279:zh:card w10629:zh:card w09800:zh:card
w02813:zh:card w02907:zh:card w01296:zh:card w06270:zh:card w09299:zh:card w04238:zh:card w06899:zh:card w02784:zh:card
w09676:zh:card w06160:zh:card w06862:zh:card w03928:zh:card w01744:zh:card w06383:zh:card w06191:zh:card w04216:zh:card
w02069:zh:card w01592:zh:card w04108:zh:card w02216:zh:card w05283:zh:card w04709:zh:card w02485:zh:card w06575:zh:card
w08167:zh:card w00291:zh:card w07256:zh:card w01765:zh:card w09346:zh:card w05294:zh:card w10935:zh:card w06948:zh:card
w07063:zh:card w07843:zh:card w10443:zh:card w00959:zh:card w04081:zh:card w03041:zh:card w02860:zh:card w00097:zh:card
w07815:zh:card w08908:zh:card w04091:zh:card w06860:zh:card w08101:zh:card w04994:zh:card w03588:zh:card w13018:zh:ff
w13055:zh:ff w13213:zh:ff w13164:zh:ff w13112:zh:ff w13190:zh:ff w09926:zh:ff w04806:zh:ff w07222:zh:ff
w11034:zh:ff w12885:zh:ff w11245:zh:ff w12856:zh:ff w06340:zh:ff w13042:zh:ff w11035:zh:ff w11089:zh:ff
w13268:zh:ff w13006:zh:ff w12674:zh:ff w12611:zh:ff w13072:zh:ff w11363:zh:ff w13038:zh:ff w00500:zh:ff
w13169:zh:ff w00215:zh:ff w12446:zh:ff w13100:zh:ff w13040:zh:ff w13207:zh:ff w13253:zh:ff w04713:zh:ff
w13057:zh:ff w13146:zh:ff w13230:zh:ff w03756:zh:ff w12332:zh:ff w13011:zh:ff w07626:zh:ff w13061:zh:ff
w13087:zh:ff w13188:zh:ff w09905:zh:ff w11311:zh:ff w02900:zh:ff w13031:zh:ff w12375:zh:ff w13019:zh:ff
w12494:zh:ff w13185:zh:ff w01102:zh:ff w12315:zh:ff w12786:zh:ff w13036:zh:ff w13084:zh:ff w13184:zh:ff
w13025:zh:ff w13212:zh:ff w12607:zh:ff w13062:zh:ff w00052:zh:ff w13242:zh:ff w03157:zh:ff w13210:zh:ff
w13222:zh:ff w02582:zh:ff w13221:zh:ff w12441:zh:ff w13078:zh:ff w13258:zh:ff w12996:zh:ff w02888:zh:ff
w13147:zh:ff w13211:zh:ff w12245:zh:ff w13127:zh:ff w13204:zh:ff w13044:zh:ff w13178:zh:ff w13150:zh:ff
w13071:zh:ff w09380:zh:ff w13026:zh:ff w00147:zh:ff w03385:zh:ff w13241:zh:ff w13261:zh:ff w12556:zh:ff
w04844:zh:ff w13009:zh:ff w13272:zh:ff w13097:zh:ff w13152:zh:ff w12997:zh:ff w12670:zh:ff w13255:zh:ff
w04412:zh:ff w12379:zh:ff w13107:zh:ff w12497:zh:ff w13139:zh:ff w12945:zh:ff w13226:zh:ff w13126:zh:ff
w13115:zh:ff w11246:zh:ff w13269:zh:ff w11404:zh:ff w13229:zh:ff w13270:zh:ff w13046:zh:ff w09967:zh:ff
w11327:zh:ff w13122:zh:ff w13167:zh:ff w00153:zh:ff w13050:zh:ff w13235:zh:ff w13104:zh:ff w13175:zh:ff
w13131:zh:ff w13066:zh:ff w13067:zh:ff w05783:zh:ff w12347:zh:ff w13121:zh:ff w12593:zh:ff w13058:zh:ff
```

### B（150）

```
w02223:zh:card w00110:zh:card w05225:zh:card w05291:zh:card w03280:zh:card w02690:vi:card w00040:zh:card w00924:zh:card
w00981:vi:card w00545:zh:card w04547:zh:card w01540:vi:card w01809:zh:card w01158:zh:card w01044:vi:card w09773:vi:card
w01408:zh:card w05968:zh:card w09655:zh:card w07515:vi:card w03245:zh:card w02033:vi:card w01321:vi:card w10275:zh:card
w05228:vi:card w11132:vi:card w04098:zh:card w07287:zh:card w01393:zh:card w00957:zh:card w02028:zh:card w07878:zh:card
w01391:zh:card w09370:zh:card w00799:zh:card w00034:zh:card w02279:zh:card w01305:vi:card w02089:zh:card w03837:zh:card
w03627:zh:card w01908:zh:card w01667:vi:card w01011:zh:card w01020:zh:card w02752:zh:card w07350:zh:card w01150:zh:card
w01983:vi:card w01764:zh:card w04345:zh:card w01708:zh:card w02690:zh:card w01302:zh:card w02601:zh:card w07350:vi:card
w10281:zh:card w01012:zh:card w00980:zh:card w02214:vi:card w05478:zh:card w08890:zh:card w07483:zh:card w08161:zh:card
w01638:zh:card w05431:zh:card w05472:zh:card w08424:zh:card w05360:zh:card w05218:zh:card w00263:zh:card w05481:zh:card
w00012:zh:card w03452:zh:card w03633:zh:card w08278:zh:card w02697:zh:card w05076:zh:card w02145:zh:card w04413:zh:card
w08901:zh:card w03687:zh:card w06218:zh:card w00464:zh:card w00224:zh:card w01901:zh:card w09219:zh:card w03881:zh:card
w04327:zh:card w04084:zh:card w00066:zh:card w02136:zh:card w01916:zh:card w09068:zh:card w01056:zh:card w09641:zh:card
w10031:zh:card w01095:zh:card w01160:zh:card w06546:zh:card w01436:zh:card w03529:zh:card w04529:zh:card w00669:zh:card
w00225:zh:card w06422:zh:card w04672:zh:card w09559:zh:card w03364:zh:card w09049:zh:card w00597:zh:card w05684:zh:card
w00598:zh:card w05660:zh:card w00061:zh:card w09185:zh:card w02590:zh:card w07335:zh:card w03278:zh:card w09117:zh:card
w05656:zh:card w09116:zh:card w08365:zh:card w04306:zh:card w07793:zh:card w05688:zh:card w00758:zh:card w05689:zh:card
w06083:zh:card w04646:zh:card w12477:vi:card w11198:vi:card w12917:vi:card w07811:vi:card w12363:vi:card w12914:vi:card
w06119:vi:card w07936:vi:card w00601:vi:card w11391:vi:card w12416:vi:card w03772:vi:card w09786:vi:card w06500:vi:card
w02225:vi:card w01870:vi:card w12439:vi:card w12726:vi:card w00820:vi:card w04061:vi:card
```

### 抽出スクリプト

```js
let state=20261223;
const rand=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
const shuffle=a0=>{const a=a0.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const A=[]; const pop={};
for(const lang of ['vi','zh']) for(const use of ['card','ff']){const P=ex.filter(r=>r[1]===lang&&r[2]===use&&!used.has(k(r))); pop[lang+':'+use]=[ex.filter(r=>r[1]===lang&&r[2]===use).length,P.length]; A.push(...shuffle(P).slice(0,use==='ff'&&lang==='vi'?13:129));}
console.log('pop',pop);
const Ak=new Set(A.map(k));
// B
const tgt=r=>r[3].slice(r[6],r[6]+r[7]);
const pool=ex.filter(r=>r[2]==='card'&&!used.has(k(r))&&!Ak.has(k(r))&&M.get(k(r)).span!==undefined&&[...M.get(k(r)).span].length<=8&&JSON.stringify(M.get(k(r)))===JSON.stringify(O.get(k(r))));
console.log('B pool',pool.length);
const FZH=new Set('的 了 着 过 地 得 把 被 让 叫 给 对 向 从 跟 和 与 或 或者 但是 可是 不过 虽然 尽管 因为 所以 由于 因此 如果 要是 即使 哪怕 只要 只有 除非 无论 不管 为了 关于 对于 按照 根据 通过 经过 随着 除了 连 就 才 都 也 还 又 再 更 最 很 太 挺 非常 十分 比较 相当 稍微 几乎 简直 到底 究竟 毕竟 居然 竟然 难道 反正 果然 恐怕 也许 大概 一定 必须 得 应该 能 会 可以 要 想 正 在 正在 已经 曾经 刚 刚才 马上 立刻 一直 总是 经常 往往 偶尔 忽然 突然 逐渐 渐渐 仍然 依然 依旧 仅 仅仅 只 只是 不 没 没有 别 勿 未 无 非 比 被 所 之 其 此 该 各 每 某 另 另外 其他 一切 所有 任何 吗 呢 吧 啊 嘛 呀 啦 从来 始终 千万 万一 不禁 不由 未免 何必 何况 况且 并且 而且 而 且 则 却 倒 反而 于是 然后 否则 不然 以及 及 并 既 既然 以 以便 以免 至于 凡是 似乎 仿佛 好像 如同 一样 似的 起来 下去 出来 上去 下来 过来 过去 完 掉 住 到 见 开 成 好'.split(' '));
const FVI=new Set(['và','hay','hoặc','nhưng','vì','nên','nếu','thì','mà','của','cho','với','về','từ','đến','tại','trong','ngoài','trên','dưới','bị','được','đã','đang','sẽ','rất','quá','lắm','không','chưa','chớ','đừng','cũng','vẫn','lại','chỉ','mới','vừa','cả','mọi','các','những','mỗi','tuy','dù','song','bởi','do','để','rằng','là']);
const MW=new Set('个 只 条 张 本 件 位 名 辆 艘 架 台 部 支 枝 根 把 块 片 颗 粒 滴 双 对 副 套 批 群 堆 排 串 束 朵 棵 株 间 座 所 家 户 扇 面 幅 首 篇 段 节 场 次 回 遍 趟 下 阵 番 顿 份 项 种 类 样 层 道 门 堂 句 口 头 匹 峰 尊 枚 盏 顶 件 款 桩 宗 笔 股 缕 团 滩 丝 点 些 届 期 卷 册 页 封 盘 碗 杯 瓶 盒 箱 袋 包 斤 克 米 公里 元 毛 分 岁 天 年'.split(' '));
const isF=r=>r[1]==='zh'?FZH.has(tgt(r)):FVI.has(tgt(r).toLowerCase());

const ZF='一下 一点 一些 一会 一点儿 一下儿 一块 一起 一共 一直 一定 一样 一般 一边 一面 一向 一再 一度 一番 一阵 一趟 一回 一次 个别 些许 多少 几乎 左右 上下 以上 以下 以内 之间 之后 之前 为止 为了 为着 对于 关于 至于 由于 鉴于 基于 按照 依照 根据 通过 经过 随着 沿着 顺着 朝着 向着 当着 趁着 除了 除非 除去 以及 以便 以免 以至 从而 进而 反而 然而 因而 因此 所以 既然 即使 哪怕 尽管 虽然 不管 无论 只要 只有 只是 不过 可是 但是 否则 不然 要么 或者 或是 还是 而且 并且 况且 何况 不但 不仅 不只 与其 宁可 宁愿 难道 究竟 到底 毕竟 居然 竟然 果然 固然 诚然 当然 反正 好像 仿佛 似乎 似的 也许 或许 恐怕 大概 大约 未必 不必 何必 不妨 不禁 不由 忍不住 简直 实在 万分 格外 分外 尤其 特别 十分 非常 相当 比较 稍微 略微 更加 越发 愈加 逐渐 渐渐 逐步 仍然 依然 依旧 仍旧 照样 照常 已经 曾经 刚刚 刚才 马上 立刻 立即 随即 顿时 忽然 突然 偶尔 往往 常常 时常 经常 总是 老是 始终 从来 向来 一贯 千万 万万 务必 必须 必然 势必 未免 难免 不免 只好 只得 不得 不许 不准 不要 不用 甭 难以 足以 予以 加以 给以 致使 使得 令人 让人 所谓 所在 所有 所属 之所以 来着 罢了 而已 似地 着呢 得了 算了 也好 再说 总之 总而言之 换句话说 亦即 即便 纵然 纵使 假如 假使 假若 倘若 若是 要是 如果 万一 一旦'.split(' ');
const VF='Sở dĩ|Bởi vì|Vì vậy|Do đó|Cho nên|Tuy nhiên|Tuy rằng|Mặc dù|Dù cho|Cho dù|Nếu như|Giả sử|Miễn là|Ngoài ra|Hơn nữa|Thậm chí|Huống chi|Đối với|Liên quan|Theo đó|Nhằm|Để mà|Hoặc là|Hay là|Nhưng mà|Thế mà|Vậy mà|Quả nhiên|Đương nhiên|Tất nhiên|Dĩ nhiên|Hiển nhiên|Có lẽ|Hình như|Dường như|Bỗng nhiên|Đột nhiên|Thỉnh thoảng|Thường xuyên|Luôn luôn|Vẫn còn|Đã từng|Vừa mới|Sắp sửa|Ngay lập|Lập tức|Hoàn toàn|Vô cùng|Cực kỳ|Khá là|Hầu như|Gần như|Chỉ có|Không những|Chẳng hạn|Ví dụ|Tức là|Nghĩa là|Nói chung|Tóm lại|Rốt cuộc|Kết cục|Tự nhiên|Cố nhiên|Vị tất|Bất tất|Bất luận|Bất kể|Bất cứ|Nhất định|Nhất là|Đặc biệt|Tương đối|Tuyệt đối|Tạm thời|Nhất thời|Đồng thời|Tức thì|Tức khắc|Quả thực|Thật sự|Thực ra|Thực tế'.toLowerCase().split('|');
const zf=new Set([...ZF,...FZH]);
const g1=shuffle(pool.filter(r=>r[1]==='zh'?zf.has(tgt(r)):(VF.includes(tgt(r).toLowerCase()))));
const rest=r=>!(r[1]==='zh'?zf.has(tgt(r)):VF.includes(tgt(r).toLowerCase()));
const g2=shuffle(pool.filter(r=>rest(r)&&r[1]==='zh'&&/^[一两几每这那整半]|[个只条张本件位批些点下次番回趟阵场份种类样层道句口顿项届]$/.test(tgt(r))));
const g3=shuffle(pool.filter(r=>rest(r)&&r[1]==='zh'&&/.[完掉住到见开成好上下起出过来去得着了死透满光够]$/.test(tgt(r))));
const g4=shuffle(pool.filter(r=>rest(r)&&r[1]==='zh'&&/^[可好难不被受挨给叫让令使打加]/.test(tgt(r))));
const g5=shuffle(pool.filter(r=>rest(r)&&r[1]==='vi'&&/^(được|bị|làm|cho|có|không|bất|vô|phi|khả|đáng|tự|sự|cái|con|việc|tính|hóa|đại|tiểu) | (hóa|tính|giả|viên|sĩ|sư|học|luận|phẩm|cụ)$/i.test(tgt(r))));
console.log('cand',g1.length,g2.length,g3.length,g4.length,g5.length);
const B=[],seen=new Set();
const take=(g,n,label)=>{let c=0;for(const r of g){if(c>=n)break;if(seen.has(k(r)))continue;seen.add(k(r));B.push([r,label]);c++;}console.log(label,c);};
take(g1,60,'func');take(g2,22,'clf');take(g3,28,'comp');take(g4,20,'aux');take(g5,150-B.length,'vi-affix');
```
