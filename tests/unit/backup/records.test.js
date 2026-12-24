import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createBackup, readBackup, records, replaceRecords, filename, validateValues, BACKUP_KEYS, RECOVERY_KEY } from '../../../src/backup/records.js';
import { S } from '../../../src/app/storage.js';
import { installStorage } from '../srs/fake-storage.js';
import { createScheduler } from '../../../src/srs/sm2.js';
import { toArray, fromArray } from '../../../src/app/srs/store.js';
import { createLocal } from '../../../src/sync/local.js';
import { createEngine } from '../../../src/sync/engine.js';

let store;
beforeEach(() => { store=installStorage(); });
afterEach(() => vi.restoreAllMocks());
const at=Date.UTC(2026,11,22,12);
const seed=()=>{
  const {card,entry}=createScheduler().answerCard(undefined,'w0001:vi:r',4,at);
  const values={kb_sm2_version:1,kb_fsrs_archive_version:1,kb_fsrs_vi:{'w0001:r':toArray(card)},
    kb_revkeys:['w0001:vi:r'], 'kb_revlog_2026-12':[[at,0,4,1700,entry.ivl,entry.lastIvl,entry.ease,entry.type]],
    kb_target:'both',kb_mute:true,kb_auto:false,kb_ex_open:true,kb_pairs_dir:'ja-zh',kb_lang:'ko',
    kb_srs_cfg:{v:1,listening:{zh:false},newPerDay:{main:{zh:20,vi:10}}},kb_custom:['w0001'],kb_unknown:['w0002'],
    kb_read:['p1'],kb_rules:{r1:['字']},kb_ruletest:{r1:{zh:{ok:2}}},kb_glyphquiz:{g1:{vi:{ok:1}}},
    kb_ffcard:{f1:{ok:2,miss:1}},kb_srs_known:['w0002:vi:r'],kb_glyph:{g1:1},kb_srs:{},
    kb_newtoday:{date:'2026-12-22',ids:['w0001']},kb_srs_day:{day:'2026-12-22',vi:{ids:['w0001'],base:1,extra:5}},
    kb_srs_ui:{hardNote:1,logDropped:0},kb_srs_meta:{v:1},kb_fsrs_zh:{}};
  for(const [k,v] of Object.entries(values))S.set(k,v);
  // The outer archive, and the original data inside it, remain exact opaque text.
  store.setItem('kb_archive_fsrs','{ malformed old raw archive\n');
  return {card,values};
};
it('covers every Appendix A backup key; excludes auth, sync, undo, diagnostics and recovery',async()=>{
  seed();
  for(const k of ['sb-project-auth-token','kb_sync_state','kb_srs_undo','kb_debug_log',RECOVERY_KEY,'other-app'])store.setItem(k,'excluded');
  const file=await createBackup();
  expect(Object.keys(file.values).filter(k=>!k.startsWith('kb_revlog_')).sort()).toEqual([...BACKUP_KEYS].sort());
  expect(JSON.stringify(file)).not.toContain('excluded');
  expect(file).toMatchObject({format:'kanjibridge-backup',version:1,appVersion:'1.0.0'});
  expect(file.checksum).toMatch(/^sha256:[a-f0-9]{64}$/);
  expect(filename(new Date(2026,11,22,9,4))).toBe('kanjibridge-backup-20261222-0904.json');
});
it('export → reset → import preserves every raw value and the exact next SM-2 schedule',async()=>{
  const {card}=seed(),before=records(),file=await createBackup();
  for(const k of S.keys())S.remove(k);
  S.set('kb_srs_undo',{old:'must clear'});S.set('kb_read',['changed']);
  replaceRecords(await readBackup(JSON.stringify(file)));
  expect(records()).toEqual(before);expect(S.keys()).not.toContain('kb_srs_undo');
  const restored=fromArray(S.get('kb_fsrs_vi')['w0001:r']);
  for(const rating of [1,2,3,4])expect(createScheduler().answerCard(restored,'w0001:vi:r',rating,at+86400000)).toEqual(
    createScheduler().answerCard(card,'w0001:vi:r',rating,at+86400000));
});
it.each(['json','format','checksum','corrupt','old-version','future-version','extra-field','excluded-key','unversioned'])('rejects %s without changing a byte',async(kind)=>{
  seed();const before=S.snapshot(),file=await createBackup();let text;
  if(kind==='json')text='{truncated';
  else {
    if(kind==='format')file.format='other';
    if(kind==='checksum')file.checksum='sha256:bad';
    if(kind==='corrupt')file.values.kb_target='"zh"';
    if(kind==='old-version')file.version=0;
    if(kind==='future-version')file.version=2;
    if(kind==='extra-field')file.surprise=true;
    if(kind==='excluded-key')file.values.kb_sync_state='{}';
    if(kind==='unversioned')delete file.values.kb_sm2_version;
    // Valid checksums cannot legitimize unsupported keys or missing version markers.
    if(['excluded-key','unversioned'].includes(kind))Object.assign(file,await createBackup(file.values));
    text=JSON.stringify(file);
  }
  await expect(readBackup(text).then(v=>replaceRecords(v))).rejects.toThrow();
  expect(S.snapshot()).toEqual(before);
});
it.each([['card','kb_fsrs_vi','{"w0001:r":["broken"]}',{cards:1}],['log','kb_revlog_2026-12','[[0,99,3,0,0,0,0,0]]',{reviews:1}]])(
  'D100: an unreadable %s is reported and restored byte for byte',async(_kind,key,raw,counts)=>{
  seed();const file=await createBackup({...records(),[key]:raw}),values=await readBackup(JSON.stringify(file));
  expect(validateValues(values)).toMatchObject(counts);replaceRecords(values);expect(store.getItem(key)).toBe(raw);
});
it.each(['kb_read','kb_sm2_version','kb_sync_state'])('verified write failure at %s restores exact raw storage and auth',async(key)=>{
  seed();store.setItem('kb_srs_undo','old raw undo');store.setItem('kb_sync_state','old raw metadata');store.setItem('sb-test-auth-token','session');
  const before=S.snapshot(),values={...records(),kb_read:'["new"]'};let failed=false;
  store.fail=k=>k===key&&!failed&&(failed=true);
  expect(()=>replaceRecords(values,[['kb_sync_state','new metadata']])).toThrow('storage');
  expect(S.snapshot()).toEqual(before);
});
it('quota failure restores deletions and leaves the original schedule',()=>{
  seed();const before=S.snapshot();store.quota=store.used()+20;
  expect(()=>replaceRecords({...records(),kb_read:JSON.stringify(['x'.repeat(5000)])})).toThrow('storage');
  expect(S.snapshot()).toEqual(before);
});
it('a silently dropped write fails verification and rolls back',()=>{
  seed();const before=S.snapshot(),original=store.setItem.bind(store);let once=true;
  vi.spyOn(store,'setItem').mockImplementation((key,value)=>{if(key==='kb_read'&&once){once=false;return;}original(key,value);});
  expect(()=>replaceRecords({...records(),kb_read:'["new"]'})).toThrow('storage');
  expect(S.snapshot()).toEqual(before);
});
it('exports current records before replacing and stops when the download fails',async()=>{
  seed();const initial=records(),values={...initial,kb_read:'["replacement"]'};
  const engine=createEngine({backend:null,local:createLocal()});await engine.start();
  try {
    let exported;
    await engine.importRecords(values,async current=>{expect(records()).toEqual(initial);exported=await createBackup(current);});
    expect(await readBackup(JSON.stringify(exported))).toEqual(initial);expect(records()).toEqual(values);
    const before=S.snapshot();
    await expect(engine.importRecords(initial,async()=>{throw new Error('download failed');})).rejects.toThrow('download failed');
    expect(S.snapshot()).toEqual(before);
  } finally {engine.stop();}
});
it('a failed import transaction leaves sync metadata and all records untouched, with no notification',async()=>{
  seed();const engine=createEngine({backend:null,local:createLocal()});await engine.start();
  const before=S.snapshot(),onWrite=vi.fn(),off=S.subscribe(onWrite);let fail=true;
  store.fail=k=>k==='kb_read'&&fail&&(fail=false,true);
  try {await expect(engine.importRecords({...records(),kb_read:'["new"]'})).rejects.toThrow('storage');expect(S.snapshot()).toEqual(before);expect(onWrite).not.toHaveBeenCalled();}
  finally {off();engine.stop();}
});

it('device recovery copies do not make the live-log guard prune imported reviews',async()=>{
  const {kbSize,guard}=await import('../../../src/app/srs/store.js');
  seed();const before=kbSize();
  S.set(RECOVERY_KEY,[{at:new Date(at).toISOString(),values:{kb_read:JSON.stringify(['x'.repeat(4_000_000)])}}]);
  expect(kbSize()).toBe(before);expect(guard(at)).toEqual([]);
});
