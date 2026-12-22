import { beforeEach, it, expect } from 'vitest';
import { installStorage } from './fake-storage.js';
import { upgrade, ARCHIVE_KEY, ARCHIVE_VERSION_KEY } from '../../../src/app/srs/upgrade.js';
import { readLog, resetStoreCache } from '../../../src/app/srs/store.js';
import { grade, preview } from '../../../src/app/srs/scheduler.js';
import { gradeWithHistory, knownWithHistory, skipWithHistory, undo } from '../../../src/app/srs/undo.js';
import { resetSrs } from '../../../src/app/srs/reset.js';
import { replaySm2 } from '../../../src/srs/replay.js';
import { createScheduler } from '../../../src/srs/sm2.js';

const old = {
  kb_fsrs_vi: { 'a:r': [29967540,30,5.5,2,100,3,0,29924340] },
  kb_fsrs_zh: { 'c:f': [0,30,5,2,100,3,0,29900000] },
  kb_revkeys: ['a:vi:r'], 'kb_revlog_2026-11': [[1000000,0,3,10]],
  kb_srs_day: { day: '2026-12-21', vi: { new: ['a'], skipped: ['b'], extra: 5 } },
  kb_srs_known: ['a:vi:r'], kb_srs_undo: { v:1, steps:[{}] }, kb_srs_meta: {v:1},
  kb_legacyFsrs: {vi:{'a:r':[1,2,3,2,1,0,0,0]}}, kb_srs: {a:{box:3,due:1}},
  kb_newtoday: {ids:['a']}, kb_custom:['a'], kb_ffcard:{a:{ok:2}}, kb_rules:{k:['国']}, kb_ruletest:{k:[1]},
  kb_glyph:{a:1}, kb_glyphquiz:{a:1}, kb_read:['a'], kb_unknown:['a'], kb_srs_ui:{logDropped:1},
};
const settings = { kb_srs_cfg:{v:1,newPerDay:{main:{zh:5,vi:15}},deck:{reviewLimit:30},listening:{vi:false}},
  kb_auto:false,kb_mute:true,kb_target:'both',kb_pairs_dir:'zh-vi',unrelated:'keep' };
let s;
const seed = values => { for (const [key,value] of Object.entries(values)) s.setItem(key,JSON.stringify(value)); };
const snapshot = () => Object.fromEntries(s.map);
beforeEach(() => { s = installStorage(); upgrade(); s.clear(); resetStoreCache(); });

it('archives every FSRS study value verbatim before resetting; keeps settings and live key names', () => {
  seed({...old,...settings});
  s.setItem('kb_srs_undo','{broken JSON');
  const before = snapshot();
  expect(upgrade()).toBe(true);
  const archive = s.json(ARCHIVE_KEY);
  expect(archive).toMatchObject({format:'kanjibridge-fsrs-archive',version:1});
  expect(Number.isFinite(Date.parse(archive.createdAt))).toBe(true);
  expect(archive.values).toEqual(Object.fromEntries(Object.keys(old).map(k=>[k,before[k]])));
  for (const key of Object.keys(old)) expect(s.getItem(key),key).toBeNull();
  for (const key of Object.keys(settings)) expect(s.getItem(key),key).toBe(before[key]);
  expect(s.json('kb_sm2_version')).toBe(1);
  expect(s.json(ARCHIVE_VERSION_KEY)).toBe(1);
  expect(readLog()).toEqual({revkeys:[],months:{}});
  grade('a:vi:r',3,{now:Date.UTC(2026,11,21)});
  expect(s.json('kb_fsrs_vi')['a:r'][4]).toBe(1);
  const after = snapshot();
  expect(upgrade()).toBe(true);
  expect(snapshot()).toEqual(after);
});

it('leaves versioned SM-2 cards, revlogs, daily lists and undo unchanged despite fsrs key names', () => {
  seed({...old,...settings,kb_sm2_version:1,
    kb_fsrs_vi:{'a:r':[29967540,30,2500,2,100,3,0,29924340]},
    kb_fsrs_zh:{'c:f':[29967540,0,0,1,1,0,1,29967530]},
    'kb_revlog_2026-11':[[1795000000000,0,3,1000,30,10,2500,1]],
  });
  s.removeItem('kb_legacyFsrs');
  const before = snapshot();
  expect(upgrade()).toBe(true);
  expect(snapshot()).toEqual({...before,[ARCHIVE_VERSION_KEY]:'1'});
  expect(s.getItem(ARCHIVE_KEY)).toBeNull();
});

it('archives only the legacy copy in an already converted SM-2 store', () => {
  seed({...old,kb_sm2_version:1});
  const before = snapshot();
  expect(upgrade()).toBe(true);
  expect(s.json(ARCHIVE_KEY).values).toEqual({kb_legacyFsrs:before.kb_legacyFsrs});
  for (const key of Object.keys(old).filter(k=>k!=='kb_legacyFsrs')) expect(s.getItem(key)).toBe(before[key]);
});

it('initializes a truly fresh store without an archive and preserves settings', () => {
  seed(settings);
  const before = snapshot();
  expect(upgrade()).toBe(true);
  expect(snapshot()).toEqual({...before,kb_sm2_version:'1',[ARCHIVE_VERSION_KEY]:'1'});
  expect(s.getItem(ARCHIVE_KEY)).toBeNull();
});

it('retains the v2-only migration input and its practice progress', () => {
  seed({kb_srs:{a:{box:3,due:1}},kb_newtoday:{ids:['a']},kb_rules:{k:['国']},...settings});
  const before = snapshot();
  expect(upgrade()).toBe(true);
  expect(snapshot()).toEqual({...before,kb_sm2_version:'1',[ARCHIVE_VERSION_KEY]:'1'});
  expect(s.getItem(ARCHIVE_KEY)).toBeNull();
  expect(s.json('kb_srs')).toEqual({a:{box:3,due:1}});
});

const partialStores = {
  'A: corrupt card JSON': {kb_fsrs_vi:'{broken',kb_ffcard:'{"old":{"ok":2}}',kb_read:'["old"]'},
  'B: empty cards with practice progress': {kb_fsrs_vi:'{}',kb_ffcard:'{"a":{"ok":2}}'},
  'C: practice progress only': {kb_ffcard:'{"old":{"ok":2}}',kb_read:'["old"]'},
  'v2 source with corrupt later cards': {kb_srs:'{"a":{"box":3,"due":1}}',kb_fsrs_vi:'{broken'},
};
for (const [name, values] of Object.entries(partialStores)) {
  it(`archives partial FSRS store ${name} raw before reset and completion`, () => {
    seed(settings);
    for (const [key, value] of Object.entries(values)) s.setItem(key,value);
    const before = snapshot(), get = s.getItem.bind(s), set = s.setItem.bind(s), remove = s.removeItem.bind(s);
    let verified = false;
    s.getItem = key => {
      const raw = get(key);
      if (key === ARCHIVE_KEY && raw !== null) {
        expect(JSON.parse(raw).values).toEqual(values);
        verified = true;
      }
      return raw;
    };
    s.removeItem = key => { expect(verified).toBe(true); remove(key); };
    s.setItem = (key,value) => {
      if ([ARCHIVE_VERSION_KEY,'kb_sm2_version'].includes(key)) expect(verified).toBe(true);
      set(key,value);
    };
    expect(upgrade()).toBe(true);
    expect(s.json(ARCHIVE_KEY).values).toEqual(values);
    for (const key of Object.keys(values)) expect(get(key),key).toBeNull();
    for (const key of Object.keys(settings)) expect(get(key),key).toBe(before[key]);
    expect(s.json('kb_sm2_version')).toBe(1);
    expect(s.json(ARCHIVE_VERSION_KEY)).toBe(1);
    grade('a:vi:r',3,{now:Date.UTC(2026,11,21)});
    const after = snapshot();
    expect(upgrade()).toBe(true);
    expect(snapshot()).toEqual(after);
    expect(s.json(ARCHIVE_KEY).values).toEqual(values);
  });
}

for (const key of Object.keys(old).filter(key => key !== 'kb_srs')) {
  it(`detects ${key} by existence alone, regardless of its raw content`, () => {
    for (const raw of ['', '{}', '[]', 'null', '0', '{broken']) {
      s.clear();
      s.setItem(key,raw);
      expect(upgrade()).toBe(true);
      expect(s.json(ARCHIVE_KEY).values).toEqual({[key]:raw});
      expect(s.getItem(key)).toBeNull();
    }
  });
}

for (const key of [ARCHIVE_KEY,'kb_sm2_version',ARCHIVE_VERSION_KEY]) {
  it(`rolls back failed write ${key}, blocks grading/undo, and retries next load`, () => {
    seed({...old,...settings});
    const before = snapshot();
    s.fail = k => k === key;
    expect(upgrade()).toBe(false);
    for (const action of [() => grade('a:vi:r',3,{now:1}), () => preview('a:vi:r',1),
      () => gradeWithHistory('a:vi:r',3,{now:1}), () => knownWithHistory('a:vi:r',1),
      () => skipWithHistory('a:vi:r',1), () => undo(1)]) expect(action).toThrow('study storage update required');
    expect(snapshot()).toEqual(before);
    s.fail = null;
    expect(upgrade()).toBe(true);
    expect(s.json(ARCHIVE_KEY).values.kb_fsrs_vi).toBe(before.kb_fsrs_vi);
  });
}

for (const key of Object.keys(old)) {
  it(`rolls back when removing ${key} fails`, () => {
    seed(old);
    const before = snapshot();
    const remove = s.removeItem.bind(s);
    s.removeItem = k => { if (k === key) throw new Error('remove failed'); remove(k); };
    expect(upgrade()).toBe(false);
    expect(snapshot()).toEqual(before);
  });
}

it('verifies the archive before any deletion, including silent storage corruption', () => {
  seed(old);
  const before = snapshot();
  const set = s.setItem.bind(s), remove = s.removeItem.bind(s);
  let deletedStudy = false;
  s.setItem = (k,v) => set(k,k===ARCHIVE_KEY?'{}':v);
  s.removeItem = k => { if (k!==ARCHIVE_KEY) deletedStudy = true; remove(k); };
  expect(upgrade()).toBe(false);
  expect(deletedStudy).toBe(false);
  expect(snapshot()).toEqual(before);
});

it('blocks startup on unreadable storage', () => {
  s.getItem = () => { throw new Error('unavailable'); };
  seed(old);
  expect(upgrade()).toBe(false);
  expect(() => grade('a:vi:r',3,{now:1})).toThrow();
});

it('never uses or exports the archive during study, reset or replay', () => {
  seed(old);
  expect(upgrade()).toBe(true);
  const archived = s.getItem(ARCHIVE_KEY), get = s.getItem.bind(s);
  let reads = 0;
  s.getItem = k => { if (k === ARCHIVE_KEY) { reads++; throw new Error('archive read'); } return get(k); };
  expect(upgrade()).toBe(true);
  expect(readLog()).toEqual({revkeys:[],months:{}});
  grade('a:vi:r',4,{now:Date.UTC(2026,11,21)});
  resetSrs(Date.UTC(2026,11,21));
  expect(reads).toBe(0);
  expect(get(ARCHIVE_KEY)).toBe(archived);
});

it('keeps deterministic pure SM-2 revlog replay for Stage 4', () => {
  const key = 'a:vi:r', at = Date.UTC(2026,11,21), rows = [];
  const {answerCard} = createScheduler();
  let expected;
  for (const [i,rating] of [3,3,4,1,3].entries()) {
    const time = at+i*86400000;
    const result = answerCard(expected,key,rating,time);
    expected = result.card;
    rows.push([time,0,rating,1000,result.entry.ivl,result.entry.lastIvl,result.entry.ease,result.entry.type]);
  }
  const shuffled = rows.toReversed(), original = structuredClone(shuffled);
  expect(replaySm2(key,shuffled)).toEqual(expected);
  expect(replaySm2(key,rows)).toEqual(expected);
  expect(shuffled).toEqual(original);
});
