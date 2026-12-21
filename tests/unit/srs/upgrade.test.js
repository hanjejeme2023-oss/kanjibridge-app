import { it, expect } from 'vitest';
import { installStorage } from './fake-storage.js';
import { upgrade } from '../../../src/app/srs/upgrade.js';
import { readLog, resetStoreCache } from '../../../src/app/srs/store.js';

it('replays across months, keeps no-log cards, preserves daily data and clears undo only once', () => {
  const s = installStorage();
  resetStoreCache();
  const old = { 'a:r':[29000000,3.23,5.5,2,3,0,0,28999000], 'b:l':[29000000,0,0,0,0,0,0,0] };
  const zh = {'c:f':[29000000,1.2,4,1,1,0,0,28999999]};
  for (const [key,value] of Object.entries({
    kb_fsrs_vi:old,kb_fsrs_zh:zh,kb_srs_undo:{v:1},kb_srs_known:['a'],kb_srs_day:{skipped:['b']},
    kb_revkeys:['a:vi:r','c:zh:f'],'kb_revlog_2026-10':[[80000,0,3,3],[80000,1,1,4]],
    'kb_revlog_2026-11':[[50000,0,3,1],[40000,0,3,2]]
  })) s.setItem(key,JSON.stringify(value));
  s.fail = key => key === 'kb_fsrs_vi';
  expect(upgrade()).toBe(false);
  expect(s.json('kb_sm2_version')).toBeUndefined();
  s.fail = null;
  expect(upgrade({fuzz:false})).toBe(true);
  expect(readLog().legacyFsrs).toEqual({vi:old,zh});
  expect(s.json('kb_fsrs_vi')['a:r'].slice(1,5)).toEqual([1,2500,2,3]);
  expect(s.json('kb_fsrs_vi')['b:l']).toEqual(old['b:l']);
  expect(s.json('kb_fsrs_zh')['c:f'][3]).toBe(1);
  const rows = Object.values(readLog().months).flat();
  expect(new Set(rows.map(r=>r[0])).size).toBe(4);
  expect(rows[0].slice(3)).toEqual([3000,-600,0,0,0]);
  expect(s.json('kb_srs_day')).toEqual({skipped:['b']});
  expect(s.json('kb_srs_known')).toEqual(['a']);
  expect(s.json('kb_srs_undo')).toBeUndefined();
  s.setItem('kb_srs_undo','[1]');
  const before = [...s.map];
  expect(upgrade()).toBe(true);
  expect([...s.map]).toEqual(before);
});

it('skips malformed keys without losing the original backup', () => {
  const s = installStorage();
  const old = {broken:[1,2,3,2,1,0,0,0]};
  s.setItem('kb_fsrs_vi', JSON.stringify(old));
  expect(upgrade()).toBe(true);
  expect(s.json('kb_legacyFsrs').vi).toEqual(old);
});
