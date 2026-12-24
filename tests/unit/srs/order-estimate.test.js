import { beforeEach, describe, expect, it } from 'vitest';
import { Rating } from '../../../src/srs/sm2.js';
import { at, DAY, seed, setup, wid } from './fixture.js';
import { charLevels, knownKanjiScore, maxCharLevel, viOrder, zhOrder } from '../../../src/app/srs/order.js';
import { configure, fullOrder } from '../../../src/app/srs/context.js';
import { ESTIMATE, estimateDay, estimateToday, ffFirstGraded } from '../../../src/app/srs/estimate.js';
import { grade } from '../../../src/app/srs/scheduler.js';
import { todayQueue } from '../../../src/app/srs/queue.js';

process.env.TZ = 'America/New_York';

const NOW = at(2026, 12, 2, 9, 0);

const row = (word_id, trad, extra = {}) => ({ word_id, trad, card_eligible: true, pinyin: 'x', vi: 'y', ...extra });
const chars = [
  { key_char: '一', jp: '一', simp: '一', level: 1 },
  { key_char: '二', jp: '二', simp: '二', level: 1 },
  { key_char: '難', jp: '難', simp: '难', level: 6 },
  { key_char: '學', jp: '学', simp: '学', level: 1 },
];

describe('new-card order (§5.4, D40)', () => {
  it('scores known kanji from non-rare Japanese and Korean readings', () => {
    expect(knownKanjiScore({ ja: 'a', ko: 'b' })).toBe(2);
    expect(knownKanjiScore({ ja: 'a', ja_use: 'rare', ko: 'b' })).toBe(1);
    expect(knownKanjiScore({ ja: '', ko: 'b', ko_use: 'rare' })).toBe(0);
  });

  it('matches characters by their written form; unknown characters are level 99', () => {
    const levels = charLevels(chars);
    expect(maxCharLevel({ trad: '一二' }, levels)).toBe(1);
    expect(maxCharLevel({ trad: '一難' }, levels)).toBe(6);
    expect(maxCharLevel({ trad: '学一' }, levels)).toBe(1);
    expect(maxCharLevel({ trad: '一龘' }, levels)).toBe(99);
  });

  it('zh: level, then the hardest character, then known kanji, then id; freq_vi has no influence', () => {
    const words = [
      row('w1', '一難', { level: 1, freq_vi: 1 }), // freq_vi would put it first
      row('w2', '一二', { level: 1, freq_vi: 900 }),
      row('w3', '二一', { level: 1 }),
      row('w4', '一一', { level: 1, ja: 'a', ko: 'b' }),
      row('w0', '一二', { level: 2, freq_vi: 1 }),
      row('w5', '二', { level: 1 }), // one character: not a card
      row('w6', '一二', { level: 1, pinyin: '' }), // no pinyin: not in the zh system
    ];
    expect(zhOrder(words, chars)).toEqual(['w4', 'w2', 'w3', 'w1', 'w0']);
  });

  it('vi: level, then freq_vi (missing last), then known kanji (only as a tie-break), then id', () => {
    const words = [
      row('w1', '一二', { level: 1, freq_vi: 50 }),
      row('w2', '一二', { level: 1, freq_vi: 10 }),
      row('w3', '一二', { level: 1, freq_vi: 50, ja: 'a', ko: 'b' }),
      row('w4', '一二', { level: 1 }),
      row('w5', '一二', { level: 1, freq_vi: 60, ja: 'a', ko: 'b' }),
      row('w0', '一二', { level: 2, freq_vi: 1 }),
      row('w6', '一二', { level: 1, freq_vi: 1, vi: '' }),
    ];
    expect(viOrder(words)).toEqual(['w2', 'w3', 'w1', 'w5', 'w4', 'w0']);
  });

  it('D113: inside a level the more common word comes first; the level still decides', () => {
    const words = [
      row('w1', '一二', { level: 1, freq_vi: 1 }),
      row('w2', '一二', { level: 1, freq_vi: 50 }),
      row('w3', '一二', { level: 1 }),
      row('w4', '一二', { level: 2 }),
    ];
    const freq = { w2: 90, w3: 5, w4: 1000 };
    expect(viOrder(words, freq)).toEqual(['w2', 'w3', 'w1', 'w4']);
    expect(zhOrder(words, [], freq)).toEqual(['w2', 'w3', 'w1', 'w4']);
  });

  it('adds custom words last, in the order added, only once and only with the reading', () => {
    const custom = ['c2', 'w1', 'c1', 'c3'];
    configure({ order: { zh: ['w1', 'w2'], vi: ['w2'] }, custom: () => custom, has: (id, lang) => !(id === 'c3' && lang === 'zh') });
    expect(fullOrder('zh')).toEqual(['w1', 'w2', 'c2', 'c1']);
    expect(fullOrder('vi')).toEqual(['w2', 'c2', 'w1', 'c1', 'c3']);
  });
});

describe('minutes estimate (§6.8)', () => {
  let env;
  beforeEach(() => { env = setup(); });

  it('exports the constants of §6.8', () => {
    expect(ESTIMATE).toEqual({
      SEC_REVIEW_READING: 10, SEC_REVIEW_LISTEN: 6, SEC_REVIEW_FF: 8, SEC_STEP: 8, STEPS_PER_NEW: 3, REVIEWS_PER_NEW: 7, LISTEN_PER_NEW: 7,
    });
  });

  it('gives about 25 min a day for 10 new with a voice, 15 without', () => {
    expect(estimateDay('vi', 10, { now: NOW })).toBe(25);
    env.voices.vi = false;
    expect(estimateDay('vi', 10, { now: NOW })).toBe(15);
  });

  it('rounds to the nearest 5 and gives at least 5', () => {
    expect(estimateDay('vi', 0, { now: NOW })).toBe(5);
    expect(estimateDay('vi', 30, { now: NOW })).toBe(70); // 68 min
    expect(estimateDay('vi', 5, { now: NOW, ffPerDay: 10 })).toBe(25); // 11.3 + 13.3 = 24.7
  });

  it('counts false-friend cards first graded in the last 7 days', () => {
    for (let i = 1; i <= 14; i++) grade(`${wid(i)}:vi:f`, Rating.Good, { now: new Date(NOW - i * DAY / 2) });
    grade(`${wid(1)}:vi:f`, Rating.Good, { now: new Date(NOW) });
    grade(`${wid(30)}:zh:f`, Rating.Good, { now: new Date(NOW) });
    expect(ffFirstGraded('vi', NOW)).toBe(13);
    expect(ffFirstGraded('zh', NOW)).toBe(1);
    // 10 × 136 s + 13/7 × 80 s = 1508.6 s = 25.1 min -> 25
    expect(estimateDay('vi', 10, { now: NOW })).toBe(25);
  });

  it('estimates today from the queue: new 24 s, reading 10 s, listening 6 s, false friend 8 s, learning step 8 s', () => {
    expect(estimateToday([])).toBe(1);
    const items = [
      ...Array(10).fill({ kind: 'new', type: 'r' }),
      ...Array(12).fill({ kind: 'review', type: 'r' }),
      ...Array(5).fill({ kind: 'review', type: 'l' }),
      { kind: 'born', type: 'l' },
      ...Array(4).fill({ kind: 'review', type: 'f' }),
      ...Array(3).fill({ kind: 'learning', type: 'r' }),
    ];
    // 240 + 120 + 36 + 32 + 24 = 452 s -> 7.53 -> 8
    expect(estimateToday(items)).toBe(8);
    seed(`${wid(1)}:vi:r`, { due: NOW - DAY, last: NOW - 9 * DAY, ivl: 8 });
    expect(estimateToday(todayQueue('vi', { now: NOW }))).toBe(5); // 10 new + 1 review = 250 s
  });
});
