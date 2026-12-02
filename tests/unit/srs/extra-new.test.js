import { beforeEach, describe, expect, it } from 'vitest';
import { at, DAY, setup } from './fixture.js';
import { grade } from '../../../src/app/srs/scheduler.js';
import { todayQueue } from '../../../src/app/srs/queue.js';
import { setNewPerDay } from '../../../src/app/srs/config.js';
import { addExtraNew, getDay, introduce, markKnown, moreReviewsNote, skipToday } from '../../../src/app/srs/today.js';

process.env.TZ = 'Asia/Tokyo';

const NOW = at(2026, 12, 2, 9, 0);
beforeEach(() => { setup({ words: 120 }); });

const queue = (now = NOW) => todayQueue('vi', { now }).filter((item) => item.kind === 'new');
// Learns every new card of the queue (Easy: it leaves today).
function learnAll(now = NOW) {
  let n = 0;
  for (let next = queue(now)[0]; next; next = queue(now)[0]) { introduce('vi', next.wordId, now); grade(next.key, 4, { now: new Date(now) }); n++; }
  return n;
}

describe('"5 more new cards" (D51)', () => {
  for (const lowered of [10, 5, 0]) it(`adds 5 at every press, with the daily number 10 -> ${lowered} after 10 cards`, () => {
    expect(learnAll()).toBe(10);
    setNewPerDay('main', 'vi', lowered);
    expect(queue()).toHaveLength(0);
    for (let press = 0; press < 3; press++) { addExtraNew('vi', 5, NOW); expect(learnAll()).toBe(5); }
    expect(getDay(NOW).vi.extra, 'only the +5 cards are counted as extra').toBe(15);
    setNewPerDay('main', 'vi', 10);
    expect(queue(), 'raising the number back to 10 gives no more: 10 were learned without +5').toHaveLength(0);
    setNewPerDay('main', 'vi', 15);
    expect(queue()).toHaveLength(5);
    setNewPerDay('main', 'vi', lowered);
    expect(queue(NOW + DAY), 'the next study day goes back to the setting').toHaveLength(lowered);
  });

  it('keeps the pending extra cards when the number is lowered after the press', () => {
    setNewPerDay('main', 'vi', 20);
    learnAll();
    addExtraNew('vi', 5, NOW);
    setNewPerDay('main', 'vi', 5);
    expect(queue()).toHaveLength(5);
  });
});

describe('the note on the completion screen (D53)', () => {
  for (const [perDay, presses, total, note] of [[30, 0, 30, false], [30, 1, 35, true], [20, 1, 25, true], [10, 2, 20, false], [10, 3, 25, true]]) {
    it(`setting ${perDay}, ${presses} x "+5" = ${total}: ${note ? 'note' : 'no note'}`, () => {
      setNewPerDay('main', 'vi', perDay);
      let n = learnAll();
      for (let i = 0; i < presses; i++) { addExtraNew('vi', 5, NOW); n += learnAll(); }
      expect(n).toBe(total);
      expect(moreReviewsNote('vi', NOW)).toBe(note);
      expect(moreReviewsNote('zh', NOW), 'per language').toBe(false);
      expect(moreReviewsNote('vi', NOW + DAY), 'the next day').toBe(false);
    });
  }

  it('needs extra cards that were really learned: skipped and known ones do not count (D47)', () => {
    setNewPerDay('main', 'vi', 30);
    learnAll();
    addExtraNew('vi', 5, NOW);
    for (let next = queue()[0], i = 0; i < 5; next = queue()[0], i++) { introduce('vi', next.wordId, NOW); (i % 2 ? markKnown : skipToday)(next.key, NOW); }
    expect(moreReviewsNote('vi', NOW)).toBe(false);
    learnAll();
    expect(moreReviewsNote('vi', NOW)).toBe(true);
  });

  it('a daily number lowered below what was learned does not make a note without "+5"', () => {
    setNewPerDay('main', 'vi', 30);
    learnAll();
    setNewPerDay('main', 'vi', 5);
    expect(moreReviewsNote('vi', NOW)).toBe(false);
  });
});
