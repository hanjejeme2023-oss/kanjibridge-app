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
  }, rpc(name,args) { const call={rpc:name,args};calls.push(call);return Promise.resolve(respond(call)); }, auth: {} };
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
it('generation-fenced card batches contain only wire fields and source UUIDs', async () => {
  const {client,calls}=stub(call=>({data:{items:call.args.item_rows,logs:[]}}));
  const row={kind:'card',item_id:'w1:zh:r',value:[1,2],deleted:false,heads:['uuid'],local:'private',seq:8};
  const [result]=await createSupabaseBackend(client).pushItems('a',[row],'generation');
  expect(result.value).toEqual([1,2]);expect(result.heads).toEqual(['uuid']);
  expect(calls[0]).toEqual({rpc:'sync_push',args:{expected_user_id:'a',expected_generation:'generation',log_rows:[],item_rows:[{
    kind:'card',item_id:'w1:zh:r',value:{state:[1,2],logs:['uuid']},deleted:false,
  }]}});
});
it('logs and monotonic tombstones use the same atomic generation-fenced RPC', async () => {
  const row={log_id:'uuid',card_key:'w1:zh:r',reviewed_at:'2026-12-21',payload:[1],deleted:true,local:{row:[1]}};
  const {client,calls}=stub(call=>({data:{logs:call.args.log_rows,items:[]}}));
  expect(await createSupabaseBackend(client).pushLogs('a',[row],'generation')).toHaveLength(1);
  expect(calls[0].rpc).toBe('sync_push');expect(calls[0].args.expected_generation).toBe('generation');expect(calls[0].args.expected_user_id).toBe('a');
  expect(calls[0].args.log_rows[0]).not.toHaveProperty('local');
  expect(calls[0].args.log_rows[0]).not.toHaveProperty('user_id');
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

it('500-row review batches use a body rather than UUID URL filters', async () => {
  const {client,calls}=stub(()=>({data:{logs:[],items:[]}}));
  await createSupabaseBackend(client).pushLogs('a',Array.from({length:500},(_,i)=>({
    log_id:String(i),card_key:'w1:zh:r',reviewed_at:'2026-12-21',payload:[1],deleted:true,
  })),'generation');
  expect(calls).toHaveLength(1);expect(calls[0].args.log_rows).toHaveLength(500);
});
it('replacement is one idempotent request with expected and replacement generations; no device metadata',async()=>{
  const {client,calls}=stub(call=>({data:call.rpc==='sync_generation'?'before':'operation'}));
  const backend=createSupabaseBackend(client);
  expect(await backend.generation('a')).toBe('before');
  expect(await backend.replaceDataset('a','before','operation',[
    {kind:'card',item_id:'w1:zh:r',value:[1,2],heads:['log'],deleted:false,updated_at:'private'},
  ],[{log_id:'log',card_key:'w1:zh:r',reviewed_at:'2026-12-22',payload:[1],deleted:false,local:{private:true}}])).toBe('operation');
  const request=calls[1];expect(request.rpc).toBe('sync_replace');expect(request.args.expected_generation).toBe('before');
  expect(request.args.replacement_generation).toBe('operation');expect(request.args.expected_user_id).toBe('a');
  expect(request.args.item_rows[0]).not.toHaveProperty('updated_at');expect(request.args.log_rows[0]).not.toHaveProperty('local');
  expect(JSON.stringify(request)).not.toContain('private');
});
