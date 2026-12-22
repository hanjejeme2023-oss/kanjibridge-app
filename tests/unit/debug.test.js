import { expect, it } from 'vitest';
import { createDebugLog, DEBUG_KEY } from '../../src/app/debug.js';
import { memory, fakeServer, device } from './sync/helpers.js';
import { createLocal, syncedKey } from '../../src/sync/local.js';

it('keeps only the last 200 bounded-code events without notifying storage subscribers',()=>{
  const storage=memory(),events=[];storage.subscribe((...e)=>events.push(e));let at=0;
  const log=createDebugLog(storage,()=>++at);
  for(let i=0;i<205;i++)log('render-reset','queue');
  const rows=storage.get(DEBUG_KEY);expect(rows).toHaveLength(200);
  expect(rows[0]).toEqual({at:6,event:'render-reset',reason:'queue'});
  expect(rows.at(-1).at).toBe(205);expect(events).toEqual([]);
});
it('drops arbitrary strings and strips extra fields from corrupt or modified logs',()=>{
  const storage=memory({[DEBUG_KEY]:[null,{at:1,event:'sync-start',reason:'sync',email:'PRIVATE'},
    {at:2,event:'secret',reason:'sync'}]});
  const log=createDebugLog(storage,()=>3);log('error message / token','sync');log('sync-start','private answer');log('sync-end','sync');
  expect(storage.get(DEBUG_KEY)).toEqual([{at:1,event:'sync-start',reason:'sync'},{at:3,event:'sync-end',reason:'sync'}]);
  storage.set(DEBUG_KEY,{broken:true});log('error','runtime');expect(storage.get(DEBUG_KEY)).toHaveLength(1);
});
it('unavailable diagnostics never throw or prevent study',()=>{
  const storage=memory();storage.fail=true;expect(()=>createDebugLog(storage)('sync-start','sync')).not.toThrow();
  expect(()=>createDebugLog({get(){throw Error('unavailable');}})('sync-start','sync')).not.toThrow();
});
it('is outside the sync allowlist and survives local replacement',()=>{
  const storage=memory({[DEBUG_KEY]:[{at:1,event:'sync-start',reason:'sync'}]});
  const local=createLocal(storage);expect(syncedKey(DEBUG_KEY)).toBe(false);expect(local.items()).toEqual([]);
  local.replace([],{});expect(storage.get(DEBUG_KEY)).toHaveLength(1);
});
it('records sync start/end and bounded errors, without uploading diagnostics',async()=>{
  const server=fakeServer(),app=await device(server);
  try {
    app.backend.fail=true;await app.engine.syncNow();
    const events=app.storage.get(DEBUG_KEY).map(r=>r.event);
    expect(events).toContain('sync-start');expect(events).toContain('sync-error');expect(events.at(-1)).toBe('sync-end');
    expect(JSON.stringify(server.rows())).not.toContain(DEBUG_KEY);
  } finally {app.engine.stop();}
});
