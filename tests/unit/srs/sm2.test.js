import { beforeEach, describe, expect, it } from 'vitest';
import { dayNumber, dayStartOfNumber } from '../../../src/app/srs/day.js';
import { cardStage, createScheduler, DEFAULT_CONFIG, intervalLabel, newCard, Rating, State, withReviewFuzz } from '../../../src/srs/sm2.js';
const at = (m, d, h, min = 0)=>new Date(2026, m - 1, d, h, min).getTime();
const reviewCard = (o)=>({
    ...newCard(),
    state: State.Review,
    reps: 1,
    ...o
  });
let answerCard, previewIntervals, fuzzFactor, options;
function configureSm2(o) {
  options = o;
  ({ answerCard, previewIntervals, fuzzFactor } = createScheduler(o));
}
beforeEach(()=>configureSm2({
    fuzz: false
  }));
const KEY = 'w01627:ja:r';
const DAY = 86_400_000;
const MIN = 60_000;
const t0 = at(12, 24, 10);
function run(ratings, start = t0) {
  let card;
  let now = start;
  const out = [];
  for (const rating of ratings){
    ({ card } = answerCard(card, KEY, rating, now));
    out.push(card);
    now = card.due;
  }
  return out;
}
const review = (ivl, daysLate = 0, over = {})=>{
  const now = at(1, 20, 10);
  return {
    now,
    card: reviewCard({
      ivl,
      ease: 2500,
      due: dayStartOfNumber(dayNumber(now) - daysLate),
      last: now - (ivl + daysLate) * DAY,
      ...over
    })
  };
};
const grade = (c, rating)=>answerCard(c.card, KEY, rating, c.now);
describe('初期設定（Anki のデッキの初期設定）', ()=>{
  it('学習ステップ 1分・10分、卒業 1日、Easy 4日、ease 2.50、Easy ボーナス 1.30、倍率 1.00、Hard 1.20、再学習 10分、新しい間隔 0%、最低 1日、最大 36500日、リーチ 8回', ()=>{
    expect(DEFAULT_CONFIG).toEqual({
      learningSteps: [
        1,
        10
      ],
      graduatingInterval: 1,
      easyInterval: 4,
      startingEase: 2.5,
      easyBonus: 1.3,
      intervalModifier: 1,
      hardInterval: 1.2,
      relearningSteps: [
        10
      ],
      newInterval: 0,
      minimumInterval: 1,
      maximumInterval: 36500,
      leechThreshold: 8,
      fuzz: true
    });
  });
});
describe('新しいカード・学習中', ()=>{
  it('Good → 10分 → Good → 卒業（1日）。ease は初期の 2.50', ()=>{
    const [first, second] = run([
      Rating.Good,
      Rating.Good
    ]);
    expect(first).toMatchObject({
      state: State.Learning,
      left: 1,
      due: t0 + 10 * MIN,
      reps: 1
    });
    expect(second).toMatchObject({
      state: State.Review,
      ivl: 1,
      ease: 2500,
      reps: 2,
      lapses: 0
    });
    expect(second.due).toBe(dayStartOfNumber(dayNumber(first.due) + 1));
  });
  it('Easy → すぐ卒業（4日）', ()=>{
    expect(run([
      Rating.Easy
    ])[0]).toMatchObject({
      state: State.Review,
      ivl: 4,
      ease: 2500
    });
    expect(run([
      Rating.Good,
      Rating.Easy
    ])[1]).toMatchObject({
      state: State.Review,
      ivl: 4
    });
  });
  it('Again → 最初のステップ（1分）。2つ目のステップからも、最初に戻る', ()=>{
    expect(run([
      Rating.Again
    ])[0]).toMatchObject({
      state: State.Learning,
      left: 2,
      due: t0 + MIN
    });
    const back = run([
      Rating.Good,
      Rating.Again
    ])[1];
    expect(back).toMatchObject({
      left: 2,
      due: back.last + MIN
    });
  });
  it('Hard：最初のステップは、1分と10分の平均（5.5分。マニュアルの「6m」）。ほかのステップは、同じステップをくり返す', ()=>{
    expect(run([
      Rating.Hard
    ])[0]).toMatchObject({
      state: State.Learning,
      left: 2,
      due: t0 + 330_000
    });
    const [good, hard] = run([
      Rating.Good,
      Rating.Hard
    ]);
    expect(hard).toMatchObject({
      left: good.left,
      due: hard.last + 10 * MIN
    });
  });
  it('ステップが1つだけのとき、Hard は1.5倍（ただし1日までしか長くしない）', ()=>{
    configureSm2({
      fuzz: false,
      learningSteps: [
        10
      ]
    });
    expect(run([
      Rating.Hard
    ])[0].due).toBe(t0 + 15 * MIN);
    configureSm2({
      fuzz: false,
      learningSteps: [
        3 * 24 * 60
      ]
    });
    expect(run([
      Rating.Hard
    ])[0].due).toBe(dayStartOfNumber(dayNumber(t0) + 4));
  });
  it('ステップが空なら、Good で卒業', ()=>{
    configureSm2({
      fuzz: false,
      learningSteps: []
    });
    expect(run([
      Rating.Good
    ])[0]).toMatchObject({
      state: State.Review,
      ivl: 1
    });
  });
  it('ステップが日をまたぐなら、日に直す（朝4時まであと5分のとき、10分後は「次の学習日」）', ()=>{
    const late = at(12, 25, 3, 55);
    const { card } = answerCard(undefined, KEY, Rating.Good, late);
    expect(card).toMatchObject({
      state: State.Learning,
      due: at(12, 25, 4)
    });
    expect(previewIntervals(undefined, KEY, late)[2].label).toBe('1d');
  });
});
describe('復習：Hard・Good・Easy（Anki のマニュアルの例：間隔10日・ease 2.50）', ()=>{
  it('Hard は 12日（×1.20）、Good は 25日（×2.50）、Easy は 33日（25日 ×1.30）', ()=>{
    const c = review(10);
    expect(grade(c, Rating.Hard).card).toMatchObject({
      state: State.Review,
      ivl: 12,
      ease: 2350
    });
    expect(grade(c, Rating.Good).card).toMatchObject({
      state: State.Review,
      ivl: 25,
      ease: 2500
    });
    expect(grade(c, Rating.Easy).card).toMatchObject({
      state: State.Review,
      ivl: 33,
      ease: 2650
    });
  });
  it('期限は、答えた日から間隔の日数あと（朝4時）', ()=>{
    const c = review(10);
    expect(grade(c, Rating.Good).card.due).toBe(dayStartOfNumber(dayNumber(c.now) + 25));
  });
  it('いつも前より1日以上長い（間隔1日・2日・3日）', ()=>{
    expect(grade(review(1), Rating.Hard).card.ivl).toBe(2);
    expect(grade(review(1), Rating.Good).card.ivl).toBe(3);
    expect(grade(review(1), Rating.Easy).card.ivl).toBe(4);
    expect(grade(review(2), Rating.Hard).card.ivl).toBe(3);
  });
  it('遅れて復習したとき：Good は（間隔＋遅れの半分）×ease、Easy は（間隔＋遅れ）×ease×ボーナス。Hard は遅れを足さない', ()=>{
    const c = review(10, 4);
    expect(grade(c, Rating.Hard).card.ivl).toBe(12);
    expect(grade(c, Rating.Good).card.ivl).toBe(30);
    expect(grade(c, Rating.Easy).card.ivl).toBe(46);
  });
  it('早く復習したとき（期限の前）は、遅れを足さない決まり', ()=>{
    const c = review(10, -3);
    expect(grade(c, Rating.Good).card.ivl).toBeGreaterThanOrEqual(10);
    expect(grade(c, Rating.Hard).card.ivl).toBeLessThan(grade(c, Rating.Good).card.ivl);
  });
  it('ease：Again −0.20、Hard −0.15、Easy +0.15、Good は変わらない。最低 1.30', ()=>{
    const c = review(10, 0, {
      ease: 1350
    });
    expect(grade(c, Rating.Good).card.ease).toBe(1350);
    expect(grade(c, Rating.Hard).card.ease).toBe(1300);
    expect(grade(c, Rating.Again).card.ease).toBe(1300);
    expect(grade(review(10, 0, {
      ease: 1300
    }), Rating.Hard).card.ease).toBe(1300);
    expect(grade(review(10, 0, {
      ease: 1300
    }), Rating.Easy).card.ease).toBe(1450);
    expect(grade(review(10), Rating.Again).card.ease).toBe(2300);
  });
  it('学習中は ease が変わらない（卒業のとき初期の 2.50 になる）', ()=>{
    const [a, b] = run([
      Rating.Hard,
      Rating.Hard
    ]);
    expect([
      a.ease,
      b.ease
    ]).toEqual([
      0,
      0
    ]);
  });
  it('最大の間隔：Hard・Good・Easy が全部同じ（36500日）', ()=>{
    const c = review(36400);
    expect([
      Rating.Hard,
      Rating.Good,
      Rating.Easy
    ].map((r)=>grade(c, r).card.ivl)).toEqual([
      36500,
      36500,
      36500
    ]);
    configureSm2({
      fuzz: false,
      maximumInterval: 100
    });
    expect(grade(review(90), Rating.Easy).card.ivl).toBe(100);
  });
});
describe('まちがえた（Again）→ 再学習', ()=>{
  it('Again → 再学習（10分）→ Good → 間隔1日（新しい間隔 0% は、最低の 1日になる）', ()=>{
    const c = review(20, 0, {
      lapses: 2
    });
    const lapsed = grade(c, Rating.Again).card;
    expect(lapsed).toMatchObject({
      state: State.Relearning,
      lapses: 3,
      ease: 2300,
      ivl: 1,
      left: 1,
      due: c.now + 10 * MIN
    });
    const back = answerCard(lapsed, KEY, Rating.Good, lapsed.due).card;
    expect(back).toMatchObject({
      state: State.Review,
      ivl: 1,
      ease: 2300,
      lapses: 3
    });
    expect(back.due).toBe(dayStartOfNumber(dayNumber(lapsed.due) + 1));
  });
  it('再学習で Again → 最初に戻る。Hard → 15分。Easy → 間隔 +1日（ease は変えない）', ()=>{
    const lapsed = grade(review(20), Rating.Again).card;
    expect(answerCard(lapsed, KEY, Rating.Again, lapsed.due).card).toMatchObject({
      state: State.Relearning,
      lapses: 1,
      due: lapsed.due + 10 * MIN
    });
    expect(answerCard(lapsed, KEY, Rating.Hard, lapsed.due).card).toMatchObject({
      state: State.Relearning,
      due: lapsed.due + 15 * MIN
    });
    expect(answerCard(lapsed, KEY, Rating.Easy, lapsed.due).card).toMatchObject({
      state: State.Review,
      ivl: 2,
      ease: 2300
    });
  });
  it('新しい間隔（％）と最低の間隔が効く', ()=>{
    configureSm2({
      fuzz: false,
      newInterval: 50
    });
    expect(grade(review(20), Rating.Again).card.ivl).toBe(10);
    configureSm2({
      fuzz: false,
      newInterval: 50,
      minimumInterval: 15
    });
    expect(grade(review(20), Rating.Again).card.ivl).toBe(15);
  });
  it('再学習のステップが空なら、すぐ復習に戻る（間隔1日）', ()=>{
    configureSm2({
      fuzz: false,
      relearningSteps: []
    });
    expect(grade(review(20), Rating.Again).card).toMatchObject({
      state: State.Review,
      ivl: 1,
      lapses: 1,
      ease: 2300
    });
  });
  it('リーチ：8回まちがえたら印をつける（印だけ。そのあとも、しきい値の半分＝4回ごと）', ()=>{
    const now = at(1, 20, 10);
    const lapse = (card)=>answerCard(answerCard(card, KEY, Rating.Again, now).card, KEY, Rating.Good, now).card;
    let card = review(20, 0, {
      lapses: 6
    }).card;
    card = lapse(card);
    expect([
      card.lapses,
      card.leech
    ]).toEqual([
      7,
      undefined
    ]);
    card = lapse(card);
    expect([
      card.lapses,
      card.leech
    ]).toEqual([
      8,
      1
    ]);
    expect(answerCard(card, KEY, Rating.Good, now).card.leech).toBe(1);
    expect(lapse(lapse(lapse(card))).leech).toBe(1);
    configureSm2({
      fuzz: false,
      leechThreshold: 0
    });
    expect(answerCard(review(5, 0, {
      lapses: 7
    }).card, KEY, Rating.Again, now).card.leech).toBeUndefined();
  });
});
describe('ゆらぎ（fuzz）：Anki のソースの単体テストと同じ数字', ()=>{
  const cases = [
    [
      1.0,
      1,
      1000,
      1,
      1,
      1
    ],
    [
      2.49,
      1,
      1000,
      2,
      2,
      2
    ],
    [
      2.5,
      1,
      1000,
      2,
      3,
      4
    ],
    [
      7.0,
      1,
      1000,
      5,
      7,
      9
    ],
    [
      17.0,
      1,
      1000,
      14,
      17,
      20
    ],
    [
      37.0,
      1,
      1000,
      33,
      37,
      41
    ],
    [
      2.0,
      2,
      1000,
      2,
      2,
      2
    ],
    [
      2.0,
      3,
      1000,
      3,
      4,
      4
    ],
    [
      2.0,
      3,
      3,
      3,
      3,
      3
    ],
    [
      6.9,
      3,
      1000,
      5,
      7,
      9
    ],
    [
      7.1,
      3,
      1000,
      5,
      7,
      9
    ],
    [
      19.9,
      3,
      1000,
      17,
      20,
      23
    ],
    [
      20.1,
      3,
      1000,
      17,
      20,
      23
    ],
    [
      100.0,
      101,
      1000,
      101,
      105,
      108
    ],
    [
      100.0,
      1,
      99,
      92,
      96,
      99
    ],
    [
      100.0,
      97,
      103,
      97,
      100,
      103
    ]
  ];
  it.each(cases)('間隔 %f（最小 %i・最大 %i）→ %i・%i・%i', (interval, min, max, lower, middle, upper)=>{
    expect([
      0,
      0.5,
      0.99
    ].map((f)=>withReviewFuzz(f, interval, min, max))).toEqual([
      lower,
      middle,
      upper
    ]);
  });
  it('ゆらぎなしは、四捨五入して最小・最大の中へ', ()=>{
    expect(withReviewFuzz(null, 1.5, 1, 100)).toBe(2);
    expect(withReviewFuzz(null, 0.1, 1, 100)).toBe(1);
    expect(withReviewFuzz(null, 101, 1, 100)).toBe(100);
  });
  it('同じカードの同じ回数なら、いつも同じ結果（ボタンの下の間隔と、答えたあとの間隔が同じになる）。0 以上 1 未満', ()=>{
    configureSm2({});
    expect({
      ...DEFAULT_CONFIG,
      ...options
    }.fuzz).toBe(true);
    const c = review(20);
    const shown = previewIntervals(c.card, KEY, c.now).map((p)=>p.secs / 86400);
    for (const [i, r] of [
      Rating.Hard,
      Rating.Good,
      Rating.Easy
    ].entries())expect(grade(c, r).card.ivl).toBe(shown[i + 1]);
    expect(grade(c, Rating.Good).card.ivl).toBe(grade(c, Rating.Good).card.ivl);
    const f = fuzzFactor(KEY, 3);
    expect(f).toBeGreaterThanOrEqual(0);
    expect(f).toBeLessThan(1);
    expect(fuzzFactor(KEY, 4)).not.toBe(f);
    const good = grade(review(20), Rating.Good).card.ivl;
    expect(good).toBeGreaterThanOrEqual(46);
    expect(good).toBeLessThanOrEqual(54);
  });
  it('学習ステップは、25%まで（5分まで）長くなる。短いステップに、短すぎる遅れは付かない', ()=>{
    configureSm2({});
    const { card } = answerCard(undefined, KEY, Rating.Again, t0);
    expect(card.due - t0).toBeGreaterThanOrEqual(60_000);
    expect(card.due - t0).toBeLessThan(75_000);
  });
  it('Easy（4日）にも、ゆらぎ：3〜5日', ()=>{
    configureSm2({});
    const ivls = new Set(Array.from({
      length: 60
    }, (_, i)=>answerCard(undefined, `w${i}:ja:r`, Rating.Easy, t0).card.ivl));
    expect([
      ...ivls
    ].sort()).toEqual([
      3,
      4,
      5
    ]);
  });
});
describe('ボタンの下の間隔の書き方（Anki の answer_button_time）', ()=>{
  it('30s・<1m・<6m・<10m・20m・1.5h・4d・1.5mo・1.1y', ()=>{
    expect([
      30,
      60,
      330,
      600,
      1200,
      5400,
      4 * 86400,
      45 * 86400,
      400 * 86400
    ].map(intervalLabel)).toEqual([
      '<30s',
      '<1m',
      '<6m',
      '<10m',
      '20m',
      '1.5h',
      '4d',
      '1.5mo',
      '1.1y'
    ]);
    expect(intervalLabel(365 / 12 * 1.1 * 86400)).toBe('1.1mo');
  });
  it('新しいカード：<1m・<6m・<10m・4d。復習カード（10日）：<10m・12d・25d・1.1mo（33日）', ()=>{
    expect(previewIntervals(undefined, KEY, t0).map((p)=>p.label)).toEqual([
      '<1m',
      '<6m',
      '<10m',
      '4d'
    ]);
    const c = review(10);
    expect(previewIntervals(c.card, KEY, c.now).map((p)=>p.label)).toEqual([
      '<10m',
      '12d',
      '25d',
      '1.1mo'
    ]);
    const lapsed = grade(c, Rating.Again).card;
    expect(previewIntervals(lapsed, KEY, c.now).map((p)=>p.label)).toEqual([
      '<10m',
      '<15m',
      '1d',
      '2d'
    ]);
  });
});
describe('カードの段階', ()=>{
  it('新しい・学習中（再学習も）・若い（21日未満）・成熟（21日以上）', ()=>{
    expect(cardStage(undefined)).toBe('new');
    expect(cardStage(newCard())).toBe('new');
    expect(cardStage(reviewCard({
      state: State.Learning
    }))).toBe('learning');
    expect(cardStage(reviewCard({
      state: State.Relearning
    }))).toBe('learning');
    expect(cardStage(reviewCard({
      ivl: 20
    }))).toBe('young');
    expect(cardStage(reviewCard({
      ivl: 21
    }))).toBe('mature');
  });
});
describe('評価の記録（revlog に近い形）', ()=>{
  it('時刻・評価・新しい間隔（正：日、負：秒）・前の間隔・ease・種類（0 学習・1 復習・2 再学習）', ()=>{
    const [{ entry: first }] = [
      answerCard(undefined, KEY, Rating.Good, t0)
    ];
    expect(first).toEqual({
      at: t0,
      rating: 3,
      ivl: -600,
      lastIvl: 0,
      ease: 0,
      type: 0
    });
    const c = review(10);
    expect(grade(c, Rating.Good).entry).toEqual({
      at: c.now,
      rating: 3,
      ivl: 25,
      lastIvl: 10,
      ease: 2500,
      type: 1
    });
    const lapsed = grade(c, Rating.Again);
    expect(lapsed.entry).toMatchObject({
      rating: 1,
      ivl: -600,
      lastIvl: 10,
      ease: 2300,
      type: 1
    });
    expect(answerCard(lapsed.card, KEY, Rating.Good, lapsed.card.due).entry).toMatchObject({
      type: 2,
      ivl: 1,
      lastIvl: -600
    });
  });
});

it('all Good without fuzz', () => {
  expect(run([3,3,3,3,3]).map(c=>c.ivl)).toEqual([0,1,3,8,20]);
});

it('isolates the configured day boundary for replay and preview', () => {
  const now = at(12,24,5,55);
  const early = createScheduler({dayStart:4,fuzz:false});
  const late = createScheduler({dayStart:6,fuzz:false});
  expect(late.answerCard(undefined,KEY,3,now).card.due).toBe(at(12,24,6));
  expect(late.previewIntervals(undefined,KEY,now)[2].secs).toBe(86400);
  expect(early.previewIntervals(undefined,KEY,now)[2].secs).toBe(600);
});
