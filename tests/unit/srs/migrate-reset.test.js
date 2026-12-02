import { beforeEach, describe, expect, it } from 'vitest';
import { fsrs, generatorParameters, Rating, State } from 'ts-fsrs';
import { at, DAY, MIN, setup, wid } from './fixture.js';
import { boxToCard, migrateV2, runMigration } from '../../../src/app/srs/migrate.js';
import { resetSrs } from '../../../src/app/srs/reset.js';
import { appendLog, fromArray, getCard, putCard, readChunk, resetStoreCache } from '../../../src/app/srs/store.js';
import { listeningOn, newPerDay, retention, setListening, setNewPerDay, setRetention } from '../../../src/app/srs/config.js';
import { skippedList, skipToday, markKnown } from '../../../src/app/srs/today.js';
import { todayQueue } from '../../../src/app/srs/queue.js';
import { isMastered } from '../../../src/app/srs/scheduler.js';

process.env.TZ = 'America/New_York';

const NOW = at(2026, 12, 2, 9, 0);
const HOUR = 3600000;
let env;
beforeEach(() => { env = setup({ words: 20, only: { w0019: 'zh', w0020: 'vi' } }); });

const plain = fsrs(generatorParameters({ enable_fuzz: false, learning_steps: ['1m', '10m'], relearning_steps: ['10m'] }));
const intervals = (arr, t) => {
  const p = plain.repeat(fromArray(arr), new Date(t));
  return [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy].map((g) => (p[g].card.due.getTime() - t));
};
const days = (x) => Math.round(x / DAY);

describe('migration mapping (§8)', () => {
  it('maps box 0 to Relearning with S = w[0], the initial D of Again, last review 1 min before due', () => {
    const due = NOW - 5 * MIN;
    expect(boxToCard({ box: 0, due }, NOW)).toEqual([Math.round(due / MIN), 0.212, 6.4133, State.Relearning, 1, 0, 0, Math.round(due / MIN) - 1]);
  });

  it('maps boxes 1–5 to Review with S = the v2 interval, D = 5 and reps = box', () => {
    const iv = [0, 1, 3, 7, 14, 30];
    for (let b = 1; b <= 5; b++) {
      const due = NOW + b * DAY;
      expect(boxToCard({ box: b, due }, NOW)).toEqual([
        Math.round(due / MIN), iv[b], 5, State.Review, b, 0, 0, Math.round((due - (iv[b] * DAY - HOUR)) / MIN),
      ]);
    }
  });

  it('gives the §8 next intervals for the samples of the spec simulation (fuzz off)', () => {
    // The samples of s3/migrate-d5.mjs: each card is reviewed at max(now, due).
    const now = Date.UTC(2026, 11, 2, 14, 0);
    const samples = [
      [{ box: 0, due: now - 5 * MIN }, ['10m', '15m', '1d', '1d']],
      [{ box: 1, due: now - 2 * DAY }, ['10m', '5d', '7d', '13d']],
      [{ box: 2, due: now + DAY }, ['10m', '8d', '11d', '18d']],
      [{ box: 3, due: now }, ['10m', '17d', '23d', '38d']],
      [{ box: 4, due: now - DAY }, ['10m', '32d', '45d', '71d']],
      [{ box: 5, due: now + 10 * DAY }, ['10m', '63d', '85d', '133d']],
    ];
    const fmt = (x) => (x < DAY ? `${Math.round(x / MIN)}m` : `${Math.round(x / DAY)}d`);
    for (const [entry, expected] of samples) {
      const arr = boxToCard(entry, now);
      expect(intervals(arr, Math.max(now, entry.due)).map(fmt), `box ${entry.box}`).toEqual(expected);
    }
    // A box-5 card 40 days overdue: R 83 %, Good -> 125 d.
    const late = boxToCard({ box: 5, due: now - 40 * DAY }, now);
    expect(plain.get_retrievability(fromArray(late), new Date(now), false)).toBeCloseTo(0.83, 2);
    expect(days(intervals(late, now)[2])).toBe(125);
  });

  it('uses now for a missing or non-finite due', () => {
    expect(boxToCard({ box: 2 }, NOW)[0]).toBe(Math.round(NOW / MIN));
    expect(boxToCard({ box: 2, due: null }, NOW)[0]).toBe(Math.round(NOW / MIN));
    expect(boxToCard({ box: 0, due: NaN }, NOW)[0]).toBe(Math.round(NOW / MIN));
  });

  it('counts only box 5 as mastered', () => {
    for (let b = 0; b <= 5; b++) expect(isMastered(boxToCard({ box: b, due: NOW }, NOW))).toBe(b === 5);
  });
});

describe('migration languages and today (§8, D41)', () => {
  const v2 = { [wid(1)]: { box: 3, due: NOW }, [wid(19)]: { box: 1, due: NOW }, [wid(20)]: { box: 5, due: NOW }, gone: { box: 2, due: NOW } };

  it('migrates kb_target vi to vi only, skipping words without a Vietnamese reading', () => {
    const plan = migrateV2(v2, 'vi', null, NOW);
    expect(plan.cards.vi.map(([k]) => k)).toEqual([`${wid(1)}:vi:r`, `${wid(20)}:vi:r`]);
    expect(plan.cards.zh).toEqual([]);
  });

  it('migrates kb_target zh to zh only', () => {
    const plan = migrateV2(v2, 'zh', null, NOW);
    expect(plan.cards.zh.map(([k]) => k)).toEqual([`${wid(1)}:zh:r`, `${wid(19)}:zh:r`]);
    expect(plan.cards.vi).toEqual([]);
  });

  it('migrates kb_target both to both languages', () => {
    const plan = migrateV2(v2, 'both', null, NOW);
    expect(plan.cards.zh.map(([k]) => k)).toEqual([`${wid(1)}:zh:r`, `${wid(19)}:zh:r`]);
    expect(plan.cards.vi.map(([k]) => k)).toEqual([`${wid(1)}:vi:r`, `${wid(20)}:vi:r`]);
    expect(plan.log).toHaveLength(4);
    expect(plan.log.every(([, g]) => g === 0)).toBe(true);
  });

  it('treats a missing kb_target as app v2\'s default (vi)', () => {
    expect(migrateV2(v2, undefined, null, NOW).cards.vi).toHaveLength(2);
  });

  it('carries today\'s kb_newtoday ids into kb_srs_day for the migrated languages', () => {
    const plan = migrateV2(v2, 'both', { date: '2026-12-02', ids: [wid(2), wid(19), wid(2)] }, NOW);
    expect(plan.newToday).toEqual({ zh: [wid(2), wid(19)], vi: [wid(2)] });
    expect(migrateV2(v2, 'vi', { date: '2026-12-01', ids: [wid(2)] }, NOW).newToday).toEqual({ vi: [] });
  });

  it('does nothing for null, non-objects and records without a valid entry', () => {
    for (const raw of [null, 'x', 5, [], {}, { a: null }, { a: { box: 9 } }, { a: { due: 1 } }]) expect(migrateV2(raw, 'vi', null, NOW)).toBeNull();
  });
});

describe('running the migration', () => {
  const seedV2 = () => {
    env.storage.setItem('kb_srs', JSON.stringify({ [wid(1)]: { box: 5, due: NOW - DAY }, [wid(2)]: { box: 0, due: NOW - MIN } }));
    env.storage.setItem('kb_target', JSON.stringify('vi'));
    env.storage.setItem('kb_newtoday', JSON.stringify({ date: '2026-12-02', ids: [wid(2), wid(3)] }));
  };

  it('writes the cards, grade-0 log entries, today\'s new cards and the meta record last', () => {
    seedV2();
    expect(runMigration(NOW)).toBe(true);
    expect(Object.keys(env.storage.json('kb_fsrs_vi'))).toEqual([`${wid(1)}:r`, `${wid(2)}:r`]);
    expect(env.storage.json('kb_revkeys')).toEqual([`${wid(1)}:vi:r`, `${wid(2)}:vi:r`]);
    const offset = Math.floor((NOW - Date.UTC(2026, 11, 1)) / 1000);
    expect(readChunk('2026-12')).toEqual([[offset, 0, 0, 0], [offset, 1, 0, 0]]);
    expect(env.storage.json('kb_srs_day').vi.new).toEqual([wid(2), wid(3)]);
    expect(env.storage.json('kb_srs_meta')).toEqual({ v: 1, migratedFrom: 'kb_srs', at: Math.floor(NOW / 1000) });
    expect([...env.storage.map.keys()].at(-1)).toBe('kb_srs_meta');
    // kb_srs and kb_newtoday are left unchanged as a backup.
    expect(env.storage.json('kb_srs')[wid(1)]).toEqual({ box: 5, due: NOW - DAY });
    expect(env.storage.json('kb_newtoday').ids).toEqual([wid(2), wid(3)]);
    // Today: the relearning card and the review first, then the introduced new card w0003, then fresh ones.
    const q = todayQueue('vi', { now: NOW });
    expect(q.slice(0, 3).map((i) => [i.wordId, i.kind])).toEqual([[wid(2), 'learning'], [wid(1), 'review'], [wid(3), 'new']]);
    expect(q.filter((i) => i.kind === 'new')).toHaveLength(9); // w0002 and w0003 used 2 of the 10 places
  });

  it('runs once', () => {
    seedV2();
    expect(runMigration(NOW)).toBe(true);
    putCard(`${wid(1)}:vi:r`, [1, 1, 1, 2, 1, 0, 0, 1]);
    resetStoreCache();
    expect(runMigration(NOW + DAY)).toBe(false);
    expect(getCard(`${wid(1)}:vi:r`)).toEqual([1, 1, 1, 2, 1, 0, 0, 1]);
    expect(readChunk('2026-12')).toHaveLength(2);
  });

  it('does not run when kb_srs is absent, null, empty or unreadable', () => {
    for (const raw of [null, 'null', '{}', '{bad', '"x"']) {
      env = setup();
      if (raw !== null) env.storage.setItem('kb_srs', raw);
      expect(runMigration(NOW)).toBe(false);
      expect(env.storage.getItem('kb_srs_meta')).toBeNull();
      expect(env.storage.getItem('kb_fsrs_vi')).toBeNull();
    }
  });
});

describe('Reset (§9)', () => {
  it('clears every new record, writes an empty day, keeps the settings and sets listening back to On', () => {
    putCard(`${wid(1)}:vi:r`, [1, 1, 1, 2, 1, 0, 0, 1]);
    putCard(`${wid(1)}:zh:r`, [1, 1, 1, 2, 1, 0, 0, 1]);
    appendLog(`${wid(1)}:vi:r`, 3, Date.UTC(2026, 10, 5), 5);
    appendLog(`${wid(1)}:vi:r`, 3, NOW, 5);
    markKnown(`${wid(2)}:vi:r`);
    skipToday(`${wid(3)}:vi:r`, NOW);
    env.storage.setItem('kb_srs_ui', JSON.stringify({ hardNote: 3, logDropped: 1 }));
    env.storage.setItem('kb_srs_meta', JSON.stringify({ v: 1, migratedFrom: 'kb_srs', at: 1 }));
    setNewPerDay('main', 'vi', 20);
    setRetention(0.85);
    setListening('vi', false);
    setListening('zh', false);
    for (const key of ['kb_lang', 'kb_target', 'kb_mute', 'kb_auto']) env.storage.setItem(key, '"keep"');

    resetSrs(NOW);

    for (const key of ['kb_fsrs_zh', 'kb_fsrs_vi', 'kb_revkeys', 'kb_revlog_2026-11', 'kb_revlog_2026-12', 'kb_srs_known', 'kb_srs_ui', 'kb_srs_meta']) {
      expect(env.storage.getItem(key), key).toBeNull();
    }
    expect(env.storage.json('kb_srs_day')).toEqual({
      day: '2026-12-02', zh: { new: [], extra: 0, base: 0, skipped: [] }, vi: { new: [], extra: 0, base: 0, skipped: [] }, ff: { batches: 0, items: [], new: [] },
    });
    expect(skippedList('vi', NOW)).toEqual([]);
    expect(listeningOn('vi')).toBe(true);
    expect(listeningOn('zh')).toBe(true);
    expect(newPerDay('main', 'vi')).toBe(20);
    expect(retention()).toBe(0.85);
    for (const key of ['kb_lang', 'kb_target', 'kb_mute', 'kb_auto']) expect(env.storage.getItem(key)).toBe('"keep"');
    expect(getCard(`${wid(1)}:vi:r`)).toBeNull();
    expect(todayQueue('vi', { now: NOW })).toHaveLength(19); // 20 new a day kept; 19 words have a vi reading
  });
});
