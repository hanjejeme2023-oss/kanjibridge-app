import { afterEach, expect, it } from 'vitest';
import { createEngine, STATE_KEY } from '../../../src/sync/engine.js';
import { createLocal } from '../../../src/sync/local.js';
import { defaults } from '../../../src/app/srs/config.js';
import { setDayStart } from '../../../src/app/srs/day.js';
import { emptyDay } from '../../../src/app/srs/today.js';
import { fakeServer, memory, review, settle } from './helpers.js';

const engines = [];
afterEach(() => { for (const engine of engines.splice(0)) engine.stop(); setDayStart(4); });
const at = () => new Date(2026, 10, 24, 10).getTime();
const cfg = dayStart => ({ v:1, newPerDay:{main:{vi:2,zh:2}}, deck:{...defaults,dayStart} });
const daily = hour => {
  const value = emptyDay(hour === 12 ? '2026-11-23' : '2026-11-24');
  value.vi.new = ['w0001','w0002']; value.vi.base = 2;
  return value;
};
const rows = hour => [
  // Deliberately daily before settings: server order is not a dependency order.
  {kind:'daily',item_id:daily(hour).day,value:daily(hour),deleted:false},
  {kind:'setting',item_id:'srs_cfg',value:cfg(hour),deleted:false},
];
async function start(server, initial = {}, uid = 'a') {
  const storage = memory(initial), local = createLocal(storage,at), backend = server.client(uid);
  const engine = createEngine({backend,local,options:()=>storage.get('kb_srs_cfg',{}).deck??defaults});
  engines.push(engine); await engine.start(); return {storage,local,backend,engine};
}

it('G4-F1 auto download keeps the gate daily record before the first render', async () => {
  setDayStart(4);
  const server=fakeServer(); await server.client('a').pushItems('a',rows(12));
  const a=await start(server);
  expect(a.engine.status().state).toBe('synced');
  expect(a.storage.get('kb_srs_day')).toEqual(daily(12));
});
for (const [from,to] of [[4,12],[12,4]]) {
  for (const path of ['server','local','pull','cached-day']) {
    it(`G4-F1 ${path} applies dayStart ${from}->${to} before daily selection`, async () => {
      setDayStart(from);
      const server=fakeServer(), backend=server.client('a');
      let a;
      if (path === 'server') {
        await backend.pushItems('a',rows(to));
        a=await start(server,{kb_srs_cfg:cfg(from),kb_srs_day:daily(from)});
        expect(a.engine.status().state).toBe('choice');
        await a.engine.choose('server');
      } else if (path === 'local') {
        await backend.pushItems('a',rows(from));
        a=await start(server,{kb_srs_cfg:cfg(to),kb_srs_day:daily(to)});
        expect(a.engine.status().state).toBe('choice');
        await a.engine.choose('local');
        const b=await start(server);
        expect(b.storage.get('kb_srs_day')).toEqual(daily(to));
        expect(server.rows().items.find(r=>r.kind==='setting').value).toEqual(cfg(to));
      } else {
        a=await start(server,{kb_srs_cfg:cfg(from),kb_srs_day:daily(from)});
        if (path === 'cached-day') {
          await backend.pushItems('a',[rows(to)[0],{kind:'setting',item_id:'mute',value:true,deleted:false}]);
          await a.engine.syncNow(); // Move the cursor past the cached daily row, including its inclusive boundary.
          await backend.pushItems('a',[rows(to)[1]]);
        } else await backend.pushItems('a',rows(to));
        await a.engine.syncNow();
      }
      expect(a.engine.status().state).toBe('synced');
      expect(a.storage.get('kb_srs_day')).toEqual(daily(to));
      await a.engine.syncNow();
      expect(a.storage.get('kb_srs_day')).toEqual(daily(to));
    });
  }
}

it('G4-F2 gate snippet resumes the same user with no first-sign-in choice', async () => {
  const server=fakeServer(), a=await start(server);
  review(a); await a.engine.syncNow(); await a.engine.signOut();
  expect(a.storage.get(STATE_KEY).owner).toBeNull();
  a.backend.setNextUser('a'); await a.engine.signIn(); await settle();
  expect(a.engine.status().state).toBe('synced');
  expect(a.engine.status().choice).toBeNull();
  a.backend.setNextUser('b'); await a.engine.signOut(); await a.engine.signIn(); await settle();
  expect(a.engine.status().state).toBe('choice');
  expect(server.rows('b').logs).toHaveLength(0);
});
it('G4-F2 reload and same-user return union signed-out and other-device reviews', async () => {
  const server=fakeServer(), a=await start(server), b=await start(server);
  review(a); await a.engine.syncNow(); await b.engine.syncNow();
  await a.engine.signOut();
  review(a,undefined,3,Date.UTC(2026,11,21,3,1));
  review(b,undefined,4,Date.UTC(2026,11,21,3,2)); await b.engine.syncNow();
  a.engine.stop();
  a.engine=createEngine({backend:a.backend,local:a.local}); engines.push(a.engine); await a.engine.start();
  expect(a.engine.status().state).toBe('signed-out');
  await a.engine.signIn(); await settle(); await a.engine.syncNow(); await b.engine.syncNow();
  expect(a.engine.status().choice).toBeNull();
  expect(a.engine.status().state).toBe('synced');
  expect(server.rows().logs.filter(r=>!r.deleted)).toHaveLength(3);
  expect(a.local.logs()).toHaveLength(3); expect(b.local.logs()).toHaveLength(3);
  expect(a.storage.get('kb_fsrs_vi')).toEqual(b.storage.get('kb_fsrs_vi'));
});
it('G4-F2 resumes a completed owner after an auth sign-out event', async () => {
  const server=fakeServer(), a=await start(server,{kb_read:['p1']});
  a.backend.setUser(null); await settle();
  expect(a.engine.status().state).toBe('signed-out');
  a.backend.setUser('a'); await settle(); await a.engine.syncNow();
  expect(a.engine.status().state).toBe('synced'); expect(a.engine.status().choice).toBeNull();
});
it('G4-F2 recognizes the completed last owner in pre-fix signed-out metadata', async () => {
  const server=fakeServer(), a=await start(server,{kb_read:['p1']}); await a.engine.signOut(); a.engine.stop();
  const saved=a.storage.get(STATE_KEY); saved.initialized=false; a.storage.set(STATE_KEY,saved);
  const engine=createEngine({backend:server.client('a'),local:a.local}); engines.push(engine); await engine.start();
  expect(engine.status().state).toBe('synced'); expect(engine.status().choice).toBeNull();
});
