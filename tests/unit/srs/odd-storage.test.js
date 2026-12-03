// G3-F1: no stored value may stop the app from starting (docs/STAGE3_SPEC.md §3.8, §8).
import { beforeEach, describe, expect, it } from 'vitest';
import { at, DAY, MIN, setup, wid } from './fixture.js';
import { boxToCard, inspectV2, migrateV2, runMigration } from '../../../src/app/srs/migrate.js';
import { cardsOf, getCard, isCardArray, lastStudied, readCardArray, readLog, resetStoreCache, skippedRecords } from '../../../src/app/srs/store.js';
import { grade, memory, preview, retrievability } from '../../../src/app/srs/scheduler.js';
import { todayQueue, togetherQueue } from '../../../src/app/srs/queue.js';
import { addExtraNew, getDay, introduce, knownList, skippedList } from '../../../src/app/srs/today.js';
import { estimate, listeningOn, newPerDay } from '../../../src/app/srs/index.js';

process.env.TZ = 'Asia/Tokyo';

const NOW = at(2026, 12, 2, 9, 0);
const HOUR = 3600000;
const IV = [0, 1, 3, 7, 14, 30];
let env;
beforeEach(() => { env = setup({ words: 60 }); });

const put = (key, value) => env.storage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));

// Everything the start and the first card do with the stored records.
function useEverything(now = NOW) {
  for (const lang of ['zh', 'vi']) {
    const queue = todayQueue(lang, { now });
    for (const id of Object.keys(cardsOf(lang))) {
      const [wordId, type] = id.split(':'), key = `${wordId}:${lang}:${type}`;
      expect(preview(key, new Date(now)), key).toHaveLength(4);
      memory(key, now);
      retrievability(key, now);
    }
    estimate(lang, { now, items: queue });
    knownList(lang); skippedList(lang, now); listeningOn(lang); newPerDay('main', lang);
    for (const item of queue) for (const ms of preview(item.key, new Date(now))) expect(ms, item.key).toBeGreaterThan(0);
  }
  togetherQueue({ now });
  lastStudied();
  readLog();
}

// A learner's kb_srs as app v2's rate() writes it: `due` is the grading time + 1 min (box 0) or + IV days − 1 h,
// and 0 for a last card graded Again (saved with the next grade).
function v2Store(count = 40) {
  const srs = {};
  for (let i = 1; i <= count; i++) {
    const box = i % 6, graded = NOW - ((i * 7) % 45) * DAY - i * 1234567;
    srs[wid(i)] = { box, due: box === 0 ? graded + 60000 : graded + IV[box] * DAY - HOUR };
  }
  srs[wid(12)] = { box: 0, due: 0 };
  return srs;
}

describe('odd `due` values of app v2 (G3-F1)', () => {
  const odd = {
    zero: 0, negative: -5, small: 1000, seconds: Math.floor(NOW / 1000), huge: 8.64e15, beyondDate: 1e300, farFuture: NOW + 400 * DAY,
    null: null, missing: undefined, text: 'soon', emptyText: '', true: true, object: {}, array: [], nan: NaN, infinity: Infinity,
  };
  for (const [name, due] of Object.entries(odd)) {
    it(`${name}: a valid card due now in every box`, () => {
      for (let box = 0; box <= 5; box++) {
        const arr = boxToCard({ box, due }, NOW);
        expect(isCardArray(arr), `box ${box}`).toBe(true);
        expect(arr, `box ${box}`).toEqual(boxToCard({ box, due: NOW }, NOW));
      }
    });
  }

  it('keeps a real `due`, also as text, up to 31 days ahead', () => {
    for (const due of [NOW - 200 * DAY, NOW - 1, NOW + 30 * DAY]) {
      expect(boxToCard({ box: 5, due }, NOW)[0]).toBe(Math.round(due / MIN));
      expect(boxToCard({ box: 5, due: String(due) }, NOW)).toEqual(boxToCard({ box: 5, due }, NOW));
    }
  });

  it('skips only the bad records, keeps the rest and counts the skipped ones', () => {
    const bad = {
      [wid(2)]: null, [wid(3)]: 5, [wid(4)]: 'x', [wid(5)]: [], [wid(6)]: {}, [wid(7)]: { box: 9, due: NOW }, [wid(8)]: { box: -1, due: NOW },
      [wid(9)]: { box: 2.5, due: NOW }, [wid(10)]: { box: null, due: NOW }, [wid(11)]: { due: NOW },
    };
    const raw = { ...bad, [wid(1)]: { box: 3, due: 0 }, [wid(12)]: { box: '2', due: NOW } };
    const plan = migrateV2(raw, 'vi', null, NOW);
    expect(plan.cards.vi.map(([key]) => key).sort()).toEqual([`${wid(1)}:vi:r`, `${wid(12)}:vi:r`]);
    expect(inspectV2(raw)).toEqual({ total: 12, skipped: 10 });
    expect(inspectV2(null)).toEqual({ total: 0, skipped: 0 });
    expect(inspectV2([1])).toEqual({ total: 0, skipped: 0 });
  });
});

describe('starting with a realistic app v2 store that has `due: 0`', () => {
  for (const target of ['vi', 'zh', 'both']) {
    it(`kb_target ${target}: everything is migrated and can be studied`, () => {
      const srs = v2Store();
      put('kb_srs', srs);
      put('kb_target', JSON.stringify(target));
      put('kb_newtoday', { date: '2026-12-02', ids: [wid(12), wid(41)] });
      expect(runMigration(new Date(NOW))).toBe(true);
      expect(env.storage.json('kb_srs_meta')).toMatchObject({ v: 1, migratedFrom: 'kb_srs' });
      expect(env.storage.json('kb_srs'), 'the backup is unchanged').toEqual(srs);
      for (const lang of target === 'both' ? ['zh', 'vi'] : [target]) {
        expect(Object.keys(cardsOf(lang))).toHaveLength(40);
        const card = todayQueue(lang, { now: NOW }).find((item) => item.wordId === wid(12));
        expect(card, 'the card with due 0 is due now').toMatchObject({ kind: 'learning', due: NOW });
        useEverything();
        for (let i = 0; i < 60; i++) {
          const [next] = todayQueue(lang, { now: NOW + i * 1000 });
          if (!next) break;
          grade(next.key, (i % 4) + 1, { now: new Date(NOW + i * 1000) });
        }
      }
      resetStoreCache();
      expect(runMigration(new Date(NOW + DAY)), 'runs once').toBe(false);
    });
  }

  it('a second run (meta record lost) never overwrites a card that was graded since', () => {
    put('kb_srs', v2Store());
    runMigration(new Date(NOW));
    grade(`${wid(12)}:vi:r`, 3, { now: new Date(NOW) });
    const after = getCard(`${wid(12)}:vi:r`), entries = readLog().months['2026-12'].length;
    env.storage.removeItem('kb_srs_meta');
    resetStoreCache();
    runMigration(new Date(NOW + HOUR));
    expect(getCard(`${wid(12)}:vi:r`)).toEqual(after);
    expect(readLog().months['2026-12']).toHaveLength(entries);
    expect(env.storage.json('kb_srs_meta').migratedFrom).toBe('kb_srs');
  });

  it('storage that fails in the middle does not stop the start, and the next start completes the migration', () => {
    put('kb_srs', v2Store());
    put('kb_target', '"both"');
    env.storage.fail = (key) => key === 'kb_fsrs_vi' || key === 'kb_srs_meta';
    expect(() => runMigration(new Date(NOW))).not.toThrow();
    env.storage.fail = null;
    resetStoreCache();
    runMigration(new Date(NOW));
    expect(Object.keys(cardsOf('vi'))).toHaveLength(40);
    expect(env.storage.json('kb_srs_meta').migratedFrom).toBe('kb_srs');
  });
});

describe('odd Stage 3 records and keys', () => {
  const good = [Math.round(NOW / MIN), 10, 5, 2, 3, 0, 0, Math.round((NOW - 10 * DAY) / MIN)];
  const withField = (i, v) => good.map((x, j) => (j === i ? v : x));

  it('repairs impossible numbers and skips records with a wrong type', () => {
    expect(readCardArray(good)).toBe(good);
    expect(readCardArray([...good, 1])).toEqual([...good, 1]);
    for (let i = 0; i < 8; i++) {
      for (const value of [0, -5, 1e300, 2.5]) {
        const arr = readCardArray(withField(i, value));
        if (i === 3 && value !== 0) expect(arr, 'unknown state').toBeNull();
        else expect(isCardArray(arr), `field ${i} = ${value}`).toBe(true);
      }
      for (const value of [null, '5', true, {}, []]) expect(readCardArray(withField(i, value)), `field ${i} = ${JSON.stringify(value)}`).toBeNull();
    }
    for (const value of [null, 5, 'x', {}, [], good.slice(1), [...good, 1, 1]]) expect(readCardArray(value)).toBeNull();
  });

  it('never throws for any number in any field, keeps the other records and counts the skipped ones', () => {
    const odd = [0, -1, 1, 2.5, 1e-9, 1e6, 1e12, 1e300, Math.round((NOW + 3 * DAY) / MIN), null, '7'];
    const all = [];
    for (let i = 0; i < 8; i++) for (const value of odd) for (const state of [0, 1, 2, 3]) {
      const arr = withField(3, state);
      arr[i] = value;
      all.push(arr);
    }
    for (let from = 0; from < all.length; from += 59) {
      const records = { [`${wid(60)}:r`]: good };
      all.slice(from, from + 59).forEach((arr, i) => { records[`${wid(i + 1)}:${'rlf'[i % 3]}`] = arr; });
      put('kb_fsrs_vi', records);
      put('kb_fsrs_zh', records);
      resetStoreCache();
      useEverything();
      expect(getCard(`${wid(60)}:vi:r`)).toEqual(good);
      const skipped = Object.values(records).filter((arr) => !readCardArray(arr)).length;
      expect(skippedRecords('vi')).toBe(skipped);
      for (const id of Object.keys(cardsOf('vi'))) {
        const [wordId, type] = id.split(':');
        for (const rating of [1, 2, 3, 4]) grade(`${wordId}:vi:${type}`, rating, { now: new Date(NOW) });
      }
    }
  });

  const KEYS = [
    'kb_fsrs_zh', 'kb_fsrs_vi', 'kb_revkeys', 'kb_revlog_2026-12', 'kb_srs_known', 'kb_srs_day', 'kb_srs_cfg', 'kb_srs_ui', 'kb_srs_meta',
    'kb_srs', 'kb_newtoday', 'kb_target',
  ];
  const VALUES = {
    null: 'null', zero: '0', number: '7', text: '"x"', true: 'true', list: '[null,1,"x",[],{}]', object: '{"a":null,"vi":5,"zh":"x","ff":[]}', broken: '{bad', empty: '',
  };
  for (const [name, value] of Object.entries(VALUES)) {
    it(`every key = ${name}: the migration and every reader keep working, and a grade is saved`, () => {
      for (const key of KEYS) put(key, value);
      resetStoreCache();
      runMigration(new Date(NOW));
      useEverything();
      introduce('vi', wid(1), NOW);
      addExtraNew('vi', 5, NOW);
      expect(getDay(NOW).vi.new).toContain(wid(1));
      grade(`${wid(1)}:vi:r`, 3, { now: new Date(NOW), duration: 3 });
      resetStoreCache();
      expect(getCard(`${wid(1)}:vi:r`)[3]).toBe(1);
    });
  }
});
