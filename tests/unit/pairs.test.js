import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildModel } from '../../src/app/data/model.js';
import { fullOrder, configure } from '../../src/app/srs/context.js';
import {
  COLOURS, DIRS, ROUND_SIZE, again, createRound, currentId, directionOf, fraction, good, isDone, normaliseDir, pairWords, pickRound, position, splitWord, studiedIds,
} from '../../src/app/lib/pairs.js';
import { installStorage } from './srs/fake-storage.js';

const context = { window: {} };
vm.runInNewContext(readFileSync('public/app/data.js', 'utf8'), context);
const model = buildModel(context.window.KB_DATA);
const wordOf = (id) => model.WORD_BY_ID.get(id);
const order = model.SRS_ORDER.vi;
const ids = pairWords(order, wordOf);

// A repeatable random number generator for the round tests.
function seeded(seed = 7) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }

describe('Sound pairs: the words and their syllables (§3.3, §5.2)', () => {
  it('finds the 3,828 deck words that have both readings, in the Vietnamese order', () => {
    expect(ids).toHaveLength(3828);
    expect(new Set(ids).size).toBe(3828);
    expect(ids.slice(0, 3)).toEqual(['w00132', 'w00342', 'w00487']);
    // The Vietnamese order has level first (all words of the deck without a level sort after those with one).
    expect(ids.every((id) => wordOf(id).p && wordOf(id).v)).toBe(true);
  });

  it('every pair word has one Chinese and one Vietnamese syllable per character', () => {
    const bad = ids.filter((id) => !splitWord(wordOf(id)).aligned);
    expect(bad).toEqual([]);
  });

  it('splits the 11 words of §3.3 without an apostrophe (D67)', () => {
    const expected = { w11289: ['běi', 'ōu'], w11291: ['xī', 'ōu'], w12373: ['tí', 'àn'], w11309: ['gū', 'ér', 'yuàn'], w11359: ['yī', 'shí', 'èr', 'niǎo'] };
    for (const [id, syllables] of Object.entries(expected)) {
      const split = splitWord(wordOf(id));
      expect(split.zh.map((part) => part.text), id).toEqual(syllables);
      expect(split.aligned, id).toBe(true);
    }
  });

  it('keeps the position of each syllable so the reading can be shown with its separators', () => {
    const split = splitWord(wordOf('w00126'));
    expect(split.vi.map((part) => [part.text, part.at])).toEqual([['công', 0], ['nhân', 5]]);
    expect(split.zh.map((part) => [part.text, part.at])).toEqual([['gōng', 0], ['rén', 4]]);
    expect(split.chars).toEqual(['工', '人']);
  });

  it('shows a word without colours when the counts differ (added or future data)', () => {
    expect(splitWord({ j: '日本', h: '日本', p: 'rìběn', v: 'nhật' }).aligned).toBe(false);
    expect(splitWord({ j: '日本', h: '日本', p: 'rìběn', v: 'nhật bản' }).aligned).toBe(true);
    expect(splitWord({ j: '日本人', h: '日本', p: 'rìběn', v: 'nhật bản' }).aligned).toBe(false);
  });

  it('has four colours in turn', () => { expect(COLOURS).toEqual(['#dfe3f8', '#d8efe3', '#fbe8cc', '#eedff7']); });

  it('words added from Reading that have both readings follow the deck', () => {
    const extra = [...model.WORD_BY_ID.values()].find((word) => word.p && word.v && !order.includes(word.id));
    if (!extra) return; // the data has none today
    configure({ order: { zh: [], vi: order }, has: () => true, custom: () => [extra.id], hasVoice: () => true });
    expect(pairWords(fullOrder('vi'), wordOf).at(-1)).toBe(extra.id);
  });
});

describe('Sound pairs: the direction (§5.4, §6)', () => {
  it('knows three values and defaults to "mix"', () => {
    expect(DIRS).toEqual(['vi-zh', 'zh-vi', 'mix']);
    for (const value of DIRS) expect(normaliseDir(value)).toBe(value);
    for (const value of [undefined, null, 'x', 5, '', 'VI-ZH']) expect(normaliseDir(value)).toBe('mix');
  });

  it('draws one direction for each word at the start of a round and keeps it', () => {
    const round = createRound(ids.slice(0, 20), seeded(3));
    const drawn = Object.values(round.mix);
    expect(new Set(drawn)).toEqual(new Set(['vi-zh', 'zh-vi']));
    for (const id of round.queue) expect(directionOf(round, id, 'mix')).toBe(round.mix[id]);
    expect(directionOf(round, round.queue[0], 'zh-vi')).toBe('zh-vi');
    expect(directionOf(round, round.queue[0], 'vi-zh')).toBe('vi-zh');
  });
});

describe('Sound pairs: a round (§5.3, §5.4)', () => {
  const none = () => new Set();
  let seen;
  beforeEach(() => { seen = new Set(); });

  it('has 20 words, studied words first and then the rest in the Vietnamese order (fill order)', () => {
    const studied = new Set(ids.slice(100, 105));
    const round = pickRound({ ids, studied, seen, random: seeded() });
    expect(round).toHaveLength(ROUND_SIZE);
    expect(new Set(round.slice(0, 5))).toEqual(studied);
    expect(round.slice(5)).toEqual(ids.filter((id) => !studied.has(id)).slice(0, 15));
  });

  it('takes up to 20 studied words at random and nothing else when there are enough', () => {
    const studied = new Set(ids.slice(0, 60));
    const round = pickRound({ ids, studied, seen, random: seeded(11) });
    expect(round).toHaveLength(20);
    expect(round.every((id) => studied.has(id))).toBe(true);
    expect(round).not.toEqual(ids.slice(0, 20)); // at random
    expect(pickRound({ ids, studied, seen: new Set(), random: seeded(12) })).not.toEqual(round);
  });

  it('does not repeat a word until every word of its group has been shown', () => {
    const studied = new Set(ids.slice(0, 50));
    const first = pickRound({ ids, studied, seen, random: seeded(1) });
    const second = pickRound({ ids, studied, seen, random: seeded(2) });
    const third = pickRound({ ids, studied, seen, random: seeded(3) });
    expect(new Set([...first, ...second]).size).toBe(40);
    // The third round holds the last 10 studied words, then 10 words that are not studied yet.
    expect(third.slice(0, 10).every((id) => studied.has(id) && !first.includes(id) && !second.includes(id))).toBe(true);
    expect(third.slice(10).every((id) => !studied.has(id))).toBe(true);
    // The unstudied words go on from where they stopped: no word comes twice.
    const unstudied = [...first, ...second, ...third].filter((id) => !studied.has(id));
    expect(new Set(unstudied).size).toBe(unstudied.length);
    // Every studied word was shown, so the group starts again.
    const fourth = pickRound({ ids, studied, seen, random: seeded(4) });
    expect(fourth.every((id) => studied.has(id))).toBe(true);
  });

  it('walks through the unstudied words in order, round after round; a reload starts at the top again', () => {
    const rounds = [pickRound({ ids, studied: new Set(), seen, random: seeded() }), pickRound({ ids, studied: new Set(), seen, random: seeded() })];
    expect(rounds[0]).toEqual(ids.slice(0, 20));
    expect(rounds[1]).toEqual(ids.slice(20, 40));
    expect(pickRound({ ids, studied: new Set(), seen: none(), random: seeded() })).toEqual(ids.slice(0, 20));
  });

  it('gives fewer than 20 words only when fewer exist', () => {
    const few = ids.slice(0, 7);
    expect(pickRound({ ids: few, studied: new Set(), seen: none() })).toEqual(few);
    expect(pickRound({ ids: [], studied: new Set(), seen: none() })).toEqual([]);
  });

  it('finds the studied words: a reviewed card of any type in either language, or "Already know"', () => {
    const cards = {
      zh: { 'w1:r': [1, 1, 1, 2, 1, 0, 0, 5], 'w2:r': [1, 0, 0, 0, 0, 0, 0, 0], 'w3:f': [1, 1, 1, 1, 1, 0, 0, 7] },
      vi: { 'w4:l': [1, 1, 1, 2, 1, 0, 0, 9] },
    };
    expect([...studiedIds({ cards, known: ['w5:vi:r', 'w1:zh:r'] })].sort()).toEqual(['w1', 'w3', 'w4', 'w5']);
    expect(studiedIds({ cards: {}, known: [] }).size).toBe(0);
  });

  it('Again puts the word at the end, Good finishes it; the counter and the bar follow', () => {
    const round = createRound(['a', 'b', 'c'], seeded());
    expect([position(round), fraction(round), currentId(round)]).toEqual([1, 0, 'a']);
    again(round);
    expect(round.queue).toEqual(['b', 'c', 'a']);
    expect([position(round), fraction(round)]).toEqual([1, 0]);
    good(round);
    expect([position(round), fraction(round).toFixed(3), currentId(round)]).toEqual([2, '0.333', 'c']);
    good(round); good(round);
    expect(isDone(round)).toBe(true);
    expect([position(round), fraction(round), currentId(round)]).toEqual([3, 1, null]);
  });
});

describe('Sound pairs: nothing is recorded (§5.6)', () => {
  it('a whole round calls no storage writer', () => {
    const storage = installStorage();
    const set = vi.spyOn(storage, 'setItem'), remove = vi.spyOn(storage, 'removeItem');
    const seen = new Set();
    const picked = pickRound({ ids, studied: studiedIds({ cards: {}, known: [] }), seen });
    const round = createRound(picked);
    for (const id of picked) { splitWord(wordOf(id)); directionOf(round, id, 'mix'); }
    while (!isDone(round)) { again(round); good(round); }
    expect(set).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    expect(storage.length).toBe(0);
  });
});
