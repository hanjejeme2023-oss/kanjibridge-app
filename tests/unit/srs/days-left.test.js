// D114: how many new words are left, and how many days they take at the daily number of new words.
import { beforeEach, describe, expect, it } from 'vitest';
import { at, DAY, seed, setup, wid } from './fixture.js';
import { daysLeft } from '../../../src/app/srs/queue.js';
import { markKnown } from '../../../src/app/srs/today.js';

process.env.TZ = 'Asia/Tokyo';
const NOW = at(2026, 12, 25, 9, 0);

let env;
beforeEach(() => { env = setup({ words: 25 }); });

describe('days left (D114)', () => {
  it('counts every word not started yet and rounds the days up', () => {
    expect(daysLeft('vi', 10)).toEqual({ words: 25, days: 3 });
  });

  it('leaves out started words and "already know", per language', () => {
    seed(`${wid(1)}:vi:r`, { due: NOW + DAY, last: NOW });
    markKnown(`${wid(2)}:vi:r`);
    expect(daysLeft('vi', 10)).toEqual({ words: 23, days: 3 });
    expect(daysLeft('zh', 10)).toEqual({ words: 25, days: 3 });
  });

  it('includes custom words, and has no number of days at 0 new words a day', () => {
    env.custom.push('c0001');
    expect(daysLeft('vi', 13)).toEqual({ words: 26, days: 2 });
    expect(daysLeft('vi', 0)).toEqual({ words: 26, days: null });
  });
});
