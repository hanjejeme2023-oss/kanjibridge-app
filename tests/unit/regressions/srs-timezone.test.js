// Travel from Japan to Vietnam (2 hours west): a review must not come on the day it was already done.
import { afterEach, beforeEach, expect, it } from 'vitest';
import { setup, wid, at, seed, DAY } from '../srs/fixture.js';
import { grade } from '../../../src/app/srs/scheduler.js';
import { todayQueue } from '../../../src/app/srs/queue.js';
import { setNewPerDay } from '../../../src/app/srs/config.js';

const key = `${wid(1)}:vi:r`;
beforeEach(() => { process.env.TZ = 'Asia/Tokyo'; setup(); setNewPerDay('main', 'vi', 0); });
afterEach(() => { process.env.TZ = 'Asia/Tokyo'; });
const keys = (t) => todayQueue('vi', { now: t }).map((i) => i.key);

it('learned in Tokyo in the morning ("1 day"), it waits until the next day in Hanoi', () => {
  grade(key, 3, { now: at(2026, 12, 10, 8) });
  grade(key, 3, { now: at(2026, 12, 10, 8, 15) });
  expect(keys(at(2026, 12, 10, 9))).toEqual([]);
  process.env.TZ = 'Asia/Ho_Chi_Minh';
  const evening = at(2026, 12, 10, 20);
  expect(new Date(evening).getHours()).toBe(20);
  expect(new Date(evening).toISOString()).toBe('2026-12-10T13:00:00.000Z');
  expect(keys(evening)).toEqual([]);
  expect(keys(at(2026, 12, 11, 9))).toEqual([key]);
});
it('control: east (Hanoi to Tokyo) keeps the day', () => {
  process.env.TZ = 'Asia/Ho_Chi_Minh';
  grade(key, 3, { now: at(2026, 12, 10, 8) });
  grade(key, 3, { now: at(2026, 12, 10, 8, 15) });
  process.env.TZ = 'Asia/Tokyo';
  expect(keys(at(2026, 12, 10, 20))).toEqual([]);
  expect(keys(at(2026, 12, 11, 20))).toEqual([key]);
});
