import { expect, it, vi } from 'vitest';
import { createSupabaseBackend } from '../../../src/sync/client.js';

function stub(respond) {
  const calls = [];
  const client = { from(table) {
    const call = { table, methods: [] }; calls.push(call);
    const query = new Proxy({}, { get(_target, method) {
      if (method === 'then') return (resolve,reject) => Promise.resolve(respond(call)).then(resolve,reject);
      return (...args) => { call.methods.push([method,...args]); return query; };
    } }); return query;
  }, auth: {} };
  return { client, calls };
}
it('inclusive cursors and keyset pages keep >500 equal-timestamp rows', async () => {
  const timestamp = '2026-12-21T12:00:00.123456+00:00'; let page = 0;
  const {client,calls} = stub(() => ({data: Array.from({length:++page===1?500:2},(_,i)=>({
    kind:'custom',item_id:String(i+(page-1)*500),value:true,deleted:false,updated_at:timestamp,
  }))}));
  const rows = await createSupabaseBackend(client).pullItems('a',timestamp);
  expect(rows).toHaveLength(502); expect(calls[0].methods).toContainEqual(['gte','updated_at',timestamp]);
  expect(calls[1].methods.find(m=>m[0]==='or')[1]).toContain('item_id.gt."499"');
  expect(calls[1].methods.find(m=>m[0]==='or')[1]).toContain('kind.eq."custom"');
  expect(calls.every(c=>c.methods.some(m=>m[0]==='limit'&&m[1]===500))).toBe(true);
});
it('card envelopes contain source UUIDs; local bookkeeping never reaches the server', async () => {
  const {client,calls}=stub(call=>({data:call.methods.find(m=>m[0]==='upsert')?.[1]??[]}));
  const row={kind:'card',item_id:'w1:zh:r',value:[1,2],deleted:false,heads:['uuid'],local:'private',seq:8};
  const [result]=await createSupabaseBackend(client).pushItems('a',[row]);
  expect(result.value).toEqual([1,2]); expect(result.heads).toEqual(['uuid']);
  expect(calls[0].methods[0][1][0]).toEqual({user_id:'a',kind:'card',item_id:'w1:zh:r',value:{state:[1,2],logs:['uuid']},deleted:false});
});
it('live logs insert without updates; only monotonic tombstones update review rows', async () => {
  const row={log_id:'uuid',card_key:'w1:zh:r',reviewed_at:'2026-12-21',payload:[1],deleted:true,local:{row:[1]}};
  const {client,calls}=stub(()=>({data:[row]}));
  await createSupabaseBackend(client).pushLogs('a',[row]);
  expect(calls[0].methods.find(m=>m[0]==='upsert')[2].ignoreDuplicates).toBe(true);
  expect(calls[1].methods).toContainEqual(['update',{deleted:true}]);
  expect(calls[0].methods[0][1][0]).not.toHaveProperty('local');
  expect(calls.at(-1).methods).toContainEqual(['in','log_id',['uuid']]);
});
it('Google uses redirect flow, persists the return URL, and sign-out is local to this device', async () => {
  const client={auth:{ signInWithOAuth:vi.fn(async()=>({})),signOut:vi.fn(async()=>({})) }};
  const backend=createSupabaseBackend(client,()=> 'https://example.test/app/?sync_view=read');
  await backend.signIn(); await backend.signOut();
  expect(client.auth.signInWithOAuth).toHaveBeenCalledWith({provider:'google',options:{redirectTo:'https://example.test/app/?sync_view=read'}});
  expect(client.auth.signOut).toHaveBeenCalledWith({scope:'local'});
});
it('backend errors reject without exposing their details', async () => {
  const {client}=stub(()=>({error:{message:'sensitive network detail'}}));
  await expect(createSupabaseBackend(client).pullLogs('a',null)).rejects.toThrow('backend request failed');
});

it('500-row review batches acknowledge UUIDs in URL-safe groups', async () => {
  const {client,calls}=stub(()=>({data:[]}));
  await createSupabaseBackend(client).pushLogs('a',Array.from({length:500},(_,i)=>({
    log_id:String(i),card_key:'w1:zh:r',reviewed_at:'2026-12-21',payload:[1],deleted:true,
  })));
  const filters=calls.flatMap(c=>c.methods.filter(m=>m[0]==='in'));
  expect(filters).toHaveLength(10);expect(filters.every(m=>m[2].length<=100)).toBe(true);
});
