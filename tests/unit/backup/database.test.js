// Real local PostgreSQL execution. Synthetic auth roles only; no service/keys/network.
import { PGlite } from '@electric-sql/pglite';
import { createSupabaseBackend as createOldBackend } from './fixtures/main-client.js';
import { postgrest } from './fixtures/postgrest.js';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
let db, currentId;
const a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002',c='10000000-0000-4000-8000-000000000003';
const initial='00000000-0000-0000-0000-000000000000';
const item={kind:'read',item_id:'p1',value:true,deleted:false};
const log={log_id:'20000000-0000-4000-8000-000000000001',card_key:'w1:vi:r',reviewed_at:'2026-12-22T12:00:00Z',payload:[1797940800000,0,3,1000,-600,0,2500,0],deleted:false};
const scalar=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
const generation=(expected=currentId)=>scalar('select public.sync_generation($1)',[expected]);
const push=(g=initial,items=[item],logs=[log])=>scalar('select public.sync_push($1,$2,$3::jsonb,$4::jsonb)',[currentId,g,JSON.stringify(items),JSON.stringify(logs)]);
const replace=(expected,token,items=[],logs=[])=>scalar('select public.sync_replace($1,$2,$3,$4::jsonb,$5::jsonb)',[currentId,expected,token,JSON.stringify(items),JSON.stringify(logs)]);
async function rejected(fn) {
  await db.exec('savepoint rejection');
  let failed=false;
  try {await fn();} catch {failed=true;}
  await db.exec('rollback to savepoint rejection; release savepoint rejection');
  expect(failed).toBe(true);
}
async function asUser(id,role='authenticated') {
  currentId=id;await db.exec(`set local role ${role}`);
  await db.query("select set_config('request.jwt.claim.sub',$1,true)",[id??'']);
}
beforeAll(async()=>{
  db=new PGlite();
  await db.exec(`create role anon;create role authenticated;
    create schema auth;create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth,public to anon,authenticated;
    grant execute on function auth.uid() to anon,authenticated;`);
  await db.exec(readFileSync('supabase/migrations/202612210001_stage4_sync.sql','utf8'));
  await db.exec(readFileSync('supabase/migrations/202612220001_backup_generation.sql','utf8'));
  await db.query('insert into auth.users(id) values($1),($2),($3)',[a,b,c]);
  await db.query('insert into public.members(user_id) values($1),($2)',[a,c]);
  await db.query("insert into public.items(user_id,kind,item_id,value) values($1,'read','other-user','true')",[b]);
},15000);
beforeEach(async()=>{await db.exec('begin');await asUser(a);});
afterEach(async()=>{await db.exec('rollback');});
afterAll(async()=>{await db?.close();});

it('migrations execute; member RPCs stamp server time, attribute rows to auth.uid and hide other users',async()=>{
  expect(await generation()).toBe(initial);
  const result=await push(initial,[{...item,user_id:b,updated_at:'2000-01-01'}],[{...log,user_id:b,updated_at:'2000-01-01'}]);
  expect(result.items[0].user_id).toBe(a);expect(result.logs[0].user_id).toBe(a);
  expect(Date.parse(result.items[0].updated_at)).toBeGreaterThan(Date.now()-60000);
  expect(Date.parse(result.logs[0].updated_at)).toBeGreaterThan(Date.now()-60000);
  expect((await db.query('select * from public.items')).rows.map(r=>r.user_id)).toEqual([a]);
  await asUser(c);expect((await db.query('select * from public.items')).rows).toEqual([]);
  expect(await generation()).toBe(initial);
});
it('non-members and anonymous callers cannot invoke any dataset RPC or the private lock helper',async()=>{
  for(const [id,role] of [[b,'authenticated'],[null,'anon']]){
    await asUser(id,role);
    await rejected(()=>generation());await rejected(()=>push());await rejected(()=>replace(initial,randomUUID()));
    await rejected(()=>db.query('select public.backup_lock_dataset($1)',[currentId]));
    if(role==='anon')await rejected(()=>db.query('select * from public.sync_datasets'));
    else expect((await db.query('select * from public.sync_datasets')).rows).toEqual([]);
  }
});
it('after a replacement, old clients cannot insert/update/delete either table; direct reads stay scoped',async()=>{
  await push();const token=randomUUID();await replace(initial,token,[item],[log]);
  for(const sql of [
    "insert into public.items(user_id,kind,item_id,value) values(auth.uid(),'read','old','true')",
    "update public.items set value='false' where user_id=auth.uid()",
    "delete from public.items where user_id=auth.uid()",
    "insert into public.review_logs(user_id,log_id,card_key,reviewed_at,payload) values(auth.uid(),gen_random_uuid(),'w1:vi:r',now(),'[]')",
    "update public.review_logs set deleted=true where user_id=auth.uid()",
    "delete from public.review_logs where user_id=auth.uid()",
    `select public.backup_lock_dataset('${a}')`,
  ])await rejected(()=>db.exec(sql));
  expect((await db.query('select * from public.review_logs')).rows).toHaveLength(1);
});
it('generation-fenced pushes preserve immutable logs and monotonic tombstones',async()=>{
  await push();
  let result=await push(initial,[],[{...log,card_key:'changed:zh:r',payload:[],reviewed_at:'2000-01-01'}]);
  expect(result.logs[0].payload).toEqual(log.payload);expect(result.logs[0].card_key).toBe(log.card_key);
  result=await push(initial,[],[{...log,deleted:true}]);expect(result.logs[0].deleted).toBe(true);
  result=await push(initial,[],[log]);expect(result.logs[0].deleted).toBe(true);
});
it('replacement atomically publishes all rows and generation, removes old rows, and retries idempotently',async()=>{
  await push();const token=randomUUID(),replacement={...item,item_id:'new'};
  expect(await replace(initial,token,[replacement],[])).toBe(token);expect(await generation()).toBe(token);
  expect((await db.query('select item_id from public.items')).rows).toEqual([{item_id:'new'}]);
  expect((await db.query('select * from public.review_logs')).rows).toEqual([]);
  expect(await replace(initial,token,[item],[log])).toBe(token);
  expect((await db.query('select item_id from public.items')).rows).toEqual([{item_id:'new'}]);
  expect((await db.query('select * from public.review_logs')).rows).toEqual([]);
  await rejected(()=>push(initial,[item],[log]));
  await rejected(()=>replace(initial,randomUUID(),[item],[log]));
  expect((await db.query('select item_id from public.items')).rows).toEqual([{item_id:'new'}]);
  await push(token,[],[log]);expect((await db.query('select * from public.review_logs')).rows).toHaveLength(1);
});
it('a failed replacement rolls back deletions, inserted rows and the epoch together',async()=>{
  await push();const beforeItems=(await db.query('select * from public.items')).rows,beforeLogs=(await db.query('select * from public.review_logs')).rows;
  await rejected(()=>replace(initial,randomUUID(),[{...item,item_id:'partial'}],[{...log,log_id:'invalid'}]));
  expect(await generation()).toBe(initial);expect((await db.query('select * from public.items')).rows).toEqual(beforeItems);
  expect((await db.query('select * from public.review_logs')).rows).toEqual(beforeLogs);
});
it('batch limits reject an entire oversized push with no partial changes',async()=>{
  await rejected(()=>push(initial,Array.from({length:501},(_,i)=>({...item,item_id:String(i)})),[]));
  expect((await db.query('select * from public.items')).rows).toEqual([]);
  expect((await push(initial,Array.from({length:500},(_,i)=>({...item,item_id:String(i)})),[])).items).toHaveLength(500);
});

it('an auth change between client intent and RPC execution cannot write an old user dataset into the new account',async()=>{
  await push();await asUser(c);
  await rejected(()=>generation(a));
  await rejected(()=>scalar('select public.sync_push($1,$2,$3::jsonb,$4::jsonb)',[a,initial,JSON.stringify([item]),JSON.stringify([log])]));
  await rejected(()=>scalar('select public.sync_replace($1,$2,$3,$4::jsonb,$5::jsonb)',[a,initial,randomUUID(),JSON.stringify([item]),JSON.stringify([log])]));
  expect((await db.query('select * from public.items')).rows).toEqual([]);
  expect((await db.query('select * from public.review_logs')).rows).toEqual([]);
});

// D103: origin/main's sync client, byte for byte, against the migrated schema.
// It talks PostgREST; this adapter runs the same statements as the authenticated role.
const direct=async(sql,args)=>{
  await db.exec('savepoint direct');
  try {
    const rows=(await db.query(sql,args)).rows.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,v instanceof Date?v.toISOString():v])));
    await db.exec('release savepoint direct');return rows;
  } catch(error) { await db.exec('rollback to savepoint direct; release savepoint direct');throw error; }
};
const oldApp=()=>createOldBackend(postgrest(direct));
it('D103: the current production client still pushes and pulls right after the migration; no window',async()=>{
  const app=oldApp(),card={kind:'card',item_id:'w1:vi:r',value:[1,2],heads:[log.log_id],deleted:false};
  expect(await app.pushItems(a,[item,card])).toHaveLength(2);
  expect((await app.pushItems(a,[{...item,value:false}]))[0].value).toBe(false);
  expect(await app.pushLogs(a,[log])).toHaveLength(1);
  expect((await app.pushLogs(a,[{...log,deleted:true}]))[0].deleted).toBe(true);
  expect(await app.pullItems(a,null)).toHaveLength(2);expect(await app.pullLogs(a,null)).toHaveLength(1);
  // The new app shares the initial generation at the same time.
  expect(await generation()).toBe(initial);expect((await push(initial,[{...item,item_id:'new-app'}],[])).items).toHaveLength(1);
});
it('D103: after the first replacement the production client is refused, so old history cannot mix in',async()=>{
  const app=oldApp();await app.pushLogs(a,[log]);
  await replace(initial,randomUUID(),[],[]);
  const second={...log,log_id:'20000000-0000-4000-8000-000000000002'};
  await expect(app.pushItems(a,[item])).rejects.toThrow();await expect(app.pushLogs(a,[log])).rejects.toThrow();
  await expect(app.pushLogs(a,[second])).rejects.toThrow();
  expect(await app.pullLogs(a,null)).toEqual([]);expect(await app.pullItems(a,null)).toEqual([]);
  // Another member, not yet replaced, is unaffected.
  await asUser(c);expect(await oldApp().pushItems(c,[item])).toHaveLength(1);
});
it('a 20,000 review dataset is replaced in one call and pushed in batches',async()=>{
  const logs=Array.from({length:20000},(_,i)=>({...log,log_id:`30000000-0000-4000-8000-${String(i).padStart(12,'0')}`}));
  const token=randomUUID();await replace(initial,token,[item],logs);
  expect(await scalar('select count(*) from public.review_logs')).toBe(20000);
  expect((await push(token,[],logs.slice(0,500))).logs).toHaveLength(500);
},120000);
