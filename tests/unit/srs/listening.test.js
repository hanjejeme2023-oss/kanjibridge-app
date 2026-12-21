import { beforeEach, describe, expect, it } from 'vitest';
import { Rating } from '../../../src/srs/sm2.js';
import { at, DAY, MIN, seed, setup, wid } from './fixture.js';
import { buildQueue, todayQueue, togetherQueue } from '../../../src/app/srs/queue.js';
import { grade } from '../../../src/app/srs/scheduler.js';
import { getCard } from '../../../src/app/srs/store.js';
import { listeningOn, newPerDay, setListening } from '../../../src/app/srs/config.js';
import { estimateDay } from '../../../src/app/srs/estimate.js';

process.env.TZ = 'America/New_York';

const NOW = at(2026, 12, 2, 9, 0);
let env;
beforeEach(() => { env = setup(); });

const seedListening = () => {
  seed(`${wid(1)}:vi:l`, { due: NOW - DAY, last: NOW - 10 * DAY, ivl: 8 });
  seed(`${wid(2)}:zh:l`, { due: NOW - DAY, last: NOW - 10 * DAY, ivl: 8 });
};
const hasL = (items, lang) => items.some((i) => i.type === 'l' && i.lang === lang);

describe('listening setting (D43)', () => {
  it('defaults to On: missing key, missing language, non-boolean value', () => {
    expect(listeningOn('vi')).toBe(true);
    env.storage.setItem('kb_srs_cfg', JSON.stringify({ v: 1, listening: { zh: false } }));
    expect(listeningOn('vi')).toBe(true);
    expect(listeningOn('zh')).toBe(false);
    env.storage.setItem('kb_srs_cfg', JSON.stringify({ v: 1, listening: { zh: 'off', vi: 0 } }));
    expect(listeningOn('zh')).toBe(true);
    expect(listeningOn('vi')).toBe(true);
    env.storage.setItem('kb_srs_cfg', 'null');
    expect(listeningOn('zh')).toBe(true);
  });

  it('Off removes that language\'s listening cards from the queue, the counts and Together; the other language is unaffected', () => {
    seedListening();
    const before = { vi: todayQueue('vi', { now: NOW }).length, zh: todayQueue('zh', { now: NOW }).length };
    setListening('vi', false);
    expect(env.storage.json('kb_srs_cfg')).toMatchObject({ v: 1, listening: { vi: false } });
    const vi = buildQueue('vi', { now: NOW });
    expect(hasL(vi.items, 'vi')).toBe(false);
    expect(vi.hidden.listeningOff).toBe(1);
    expect(vi.items.length).toBe(before.vi - 1);
    expect(hasL(todayQueue('zh', { now: NOW }), 'zh')).toBe(true);
    expect(todayQueue('zh', { now: NOW }).length).toBe(before.zh);
    const together = togetherQueue({ now: NOW });
    expect(hasL(together, 'vi')).toBe(false);
    expect(hasL(together, 'zh')).toBe(true);
  });

  it('Off: no birth and no born flag when a reading card reaches interval ≥ 7 d', () => {
    setListening('vi', false);
    seed(`${wid(1)}:vi:r`, { due: NOW, last: NOW - 3 * DAY, ivl: 3 });
    const { card, born } = grade(`${wid(1)}:vi:r`, Rating.Good, { now: new Date(NOW) });
    expect(card.ivl).toBeGreaterThanOrEqual(7);
    expect(born).toBe(false);
    expect(getCard(`${wid(1)}:vi:l`)).toBeNull();
    expect(getCard(`${wid(1)}:vi:r`)).toHaveLength(8);
  });

  it('Off keeps every listening record byte-identical', () => {
    seedListening();
    seed(`${wid(3)}:vi:r`, { due: NOW, last: NOW - 3 * DAY, ivl: 3 });
    const before = JSON.stringify(getCard(`${wid(1)}:vi:l`));
    setListening('vi', false);
    todayQueue('vi', { now: NOW });
    grade(`${wid(3)}:vi:r`, Rating.Good, { now: new Date(NOW) });
    todayQueue('vi', { now: NOW + 2 * DAY });
    expect(JSON.stringify(JSON.parse(env.storage.getItem('kb_fsrs_vi'))[`${wid(1)}:l`])).toBe(before);
  });

  it('On again brings the due listening cards back at once', () => {
    seedListening();
    setListening('vi', false);
    expect(hasL(todayQueue('vi', { now: NOW }), 'vi')).toBe(false);
    setListening('vi', true);
    expect(hasL(todayQueue('vi', { now: NOW }), 'vi')).toBe(true);
  });

  it('On again: a reading card with interval ≥ 7 d and no born flag gets its listening card at its next grade, not before', () => {
    setListening('vi', false);
    seed(`${wid(1)}:vi:r`, { due: NOW, last: NOW - 3 * DAY, ivl: 3 });
    grade(`${wid(1)}:vi:r`, Rating.Good, { now: new Date(NOW) });
    setListening('vi', true);
    expect(getCard(`${wid(1)}:vi:l`)).toBeNull();
    expect(todayQueue('vi', { now: NOW + 30 * DAY }).some((i) => i.type === 'l')).toBe(false);
    const next = getCard(`${wid(1)}:vi:r`)[0] * MIN;
    grade(`${wid(1)}:vi:r`, Rating.Good, { now: new Date(next) });
    expect(getCard(`${wid(1)}:vi:l`)).not.toBeNull();
    expect(getCard(`${wid(1)}:vi:r`)[8]).toBe(1);
  });

  it('the estimate uses LISTEN_PER_NEW = 0 while Off (10 new: 15 min)', () => {
    expect(estimateDay('vi', newPerDay('main', 'vi'), { now: NOW })).toBe(25);
    setListening('vi', false);
    expect(estimateDay('vi', 10, { now: NOW })).toBe(15);
    expect(estimateDay('zh', 10, { now: NOW })).toBe(25);
  });
});
