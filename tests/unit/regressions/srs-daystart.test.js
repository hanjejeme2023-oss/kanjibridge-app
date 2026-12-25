// Changing "1日の開始時刻" (deck options) must not move already scheduled reviews to another study day.
import { afterEach, beforeEach, expect, it } from 'vitest';
import { setup, wid, at } from '../srs/fixture.js';
import { grade } from '../../../src/app/srs/scheduler.js';
import { todayQueue } from '../../../src/app/srs/queue.js';
import { defaults, saveDeck, setNewPerDay } from '../../../src/app/srs/config.js';
import { setDayStart } from '../../../src/app/srs/day.js';
import { getCard } from '../../../src/app/srs/store.js';

process.env.TZ = 'Asia/Tokyo';
const key = `${wid(1)}:vi:r`;
beforeEach(() => { setup(); setDayStart(4); setNewPerDay('main', 'vi', 0); });
afterEach(() => setDayStart(4));
const keys = (t) => todayQueue('vi', { now: t }).map((i) => i.key);
// deck-options.js apply(): saveDeck, then setDayStart
const change = (h) => { expect(saveDeck({ ...defaults, dayStart: h })).toBe(true); setDayStart(h); };
const learn = () => { grade(key, 3, { now: at(2026, 12, 10, 10) }); grade(key, 3, { now: at(2026, 12, 10, 10, 15) }); };

it('control: a card with "1 day" is not due again on the same day', () => {
  learn();
  expect(getCard(key).slice(1, 4)).toEqual([1, 2500, 2]);
  expect(keys(at(2026, 12, 10, 11))).toEqual([]);
  expect(keys(at(2026, 12, 11, 11))).toEqual([key]);
});
it('control: an earlier start hour (4 -> 0) keeps the day', () => {
  learn(); change(0);
  expect(keys(at(2026, 12, 10, 11))).toEqual([]);
});
it('after 4 -> 5 the card finished today with "1 day" waits until tomorrow', () => {
  learn(); change(5);
  expect(keys(at(2026, 12, 10, 11))).toEqual([]);
  expect(keys(at(2026, 12, 11, 11))).toEqual([key]);
});
