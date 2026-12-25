// D89: words without their own ":card" example are introduced only after every other new card of that language.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { beforeEach, describe, expect, it } from 'vitest';
import { at, DAY, seed, setup, wid } from './fixture.js';
import { configure, fullOrder, newCardOrder } from '../../../src/app/srs/context.js';
import { todayQueue } from '../../../src/app/srs/queue.js';
import { grade } from '../../../src/app/srs/scheduler.js';
import { introduce } from '../../../src/app/srs/today.js';
import { setNewPerDay } from '../../../src/app/srs/config.js';
import { buildModel } from '../../../src/app/data/model.js';

process.env.TZ = 'Asia/Tokyo';

const NOW = at(2026, 12, 2, 9, 0);
// wid(1), wid(3) have no vi example; wid(2) has no zh example.
const missing = { vi: new Set([wid(1), wid(3)]), zh: new Set([wid(2)]) };
const hasExample = (id, lang) => !missing[lang].has(id);
const fresh = (lang = 'vi', now = NOW) => todayQueue(lang, { now }).filter((item) => item.kind === 'new').map((item) => item.wordId);

let env;
beforeEach(() => { env = setup({ words: 6 }); configure({ hasExample }); });

describe('new-card order (D89)', () => {
  it('moves words without an example behind all others, keeping the order inside both groups', () => {
    expect(newCardOrder('vi')).toEqual([2, 4, 5, 6, 1, 3].map(wid));
    expect(newCardOrder('zh')).toEqual([1, 3, 4, 5, 6, 2].map(wid));
    expect(fullOrder('vi'), 'the deck order used elsewhere is unchanged').toEqual([1, 2, 3, 4, 5, 6].map(wid));
  });

  it('puts custom words with an example before deck words without one', () => {
    env.custom.push('c0001');
    expect(newCardOrder('vi')).toEqual([wid(2), wid(4), wid(5), wid(6), 'c0001', wid(1), wid(3)]);
  });

  it('introduces words without an example only when no other new card is left', () => {
    setNewPerDay('main', 'vi', 3);
    expect(fresh()).toEqual([2, 4, 5].map(wid));
    setNewPerDay('main', 'vi', 5);
    expect(fresh()).toEqual([2, 4, 5, 6, 1].map(wid));
  });

  it('leaves introduced cards and their schedules unchanged', () => {
    seed(`${wid(1)}:vi:r`, { due: NOW - DAY, last: NOW - 11 * DAY });
    introduce('vi', wid(3), NOW);
    setNewPerDay('main', 'vi', 3);
    const queue = todayQueue('vi', { now: NOW });
    expect(queue.filter((item) => item.kind === 'review').map((item) => item.wordId)).toEqual([wid(1)]);
    expect(fresh()).toEqual([3, 2, 4].map(wid));
    expect(queue.find((item) => item.wordId === wid(1)).due).toBe(NOW - DAY);
  });

  it('gives two devices with the same data the same sequence', () => {
    const device = () => {
      setup({ words: 6 });
      configure({ hasExample });
      const learned = [];
      for (let ids = fresh(); ids.length; ids = fresh()) {
        introduce('vi', ids[0], NOW);
        grade(`${ids[0]}:vi:r`, 4, { now: new Date(NOW) });
        learned.push(ids[0]);
      }
      return learned;
    };
    const first = device();
    expect(first).toEqual([2, 4, 5, 6, 1, 3].map(wid));
    expect(device()).toEqual(first);
  });

  it('with the pinned data moves exactly the vi 142 and zh 986 words without an imported example', () => {
    const window = {};
    vm.runInNewContext(readFileSync('public/app/data.js', 'utf8'), { window });
    const model = buildModel(window.KB_DATA);
    const real = (id, lang) => { const x = model.EXAMPLES.get(`${id}:${lang}:card`); return !!x && !x.late; };
    configure({ order: model.SRS_ORDER, custom: () => [], hasExample: real });
    for (const [lang, count] of [['vi', 142], ['zh', 986]]) {
      const base = model.SRS_ORDER[lang];
      expect(base.filter((id) => !real(id, lang))).toHaveLength(count);
      expect(newCardOrder(lang)).toEqual([...base.filter((id) => real(id, lang)), ...base.filter((id) => !real(id, lang))]);
    }
  });
});
