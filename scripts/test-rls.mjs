// Deliberately excluded from CI. No administrative credentials.
import { randomUUID } from 'node:crypto';
import { appendFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const DEV_REF = 'arruozqwkrvjeenpympe'; // Public project ref from spec §2; URL is env-only.
const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;
// Ref allowlist prevents accidentally testing prod, even with a mistaken env file.
if (!url || !key || new URL(url).hostname !== `${DEV_REF}.supabase.co`) {
  console.error('STOP: set the dev URL and anon key in .env.local. See docs/STAGE4_OWNER_SETUP.md.');
  process.exit(2);
}
const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const clients = [client(), client()];
let checks = 0;
const check = (condition, message) => { assert.ok(condition, message); checks++; };
try {
  if (process.argv.includes('--prepare')) {
    if (process.env.KB_RLS_A_EMAIL || process.env.KB_RLS_B_EMAIL) throw new Error('Test users already prepared');
    const settings = [];
    const ids = [];
    for (const [i, label] of ['A', 'B'].entries()) {
      const email = `kb-rls-${randomUUID()}@example.com`;
      const password = randomUUID() + randomUUID();
      const { data, error } = await clients[i].auth.signUp({ email, password });
      if (error || !data.session) throw new Error('Dev sign-up failed; check dev Email / Confirm email settings');
      ids.push(data.user.id);
      settings.push(`KB_RLS_${label}_EMAIL=${email}`, `KB_RLS_${label}_PASSWORD=${password}`);
    }
    appendFileSync('.env.local', '\n' + settings.join('\n') + '\n', { mode: 0o600 });
    console.log('Test credentials saved only in ignored .env.local. Run this SQL on DEV only:');
    console.log(`insert into public.members(user_id) values ('${ids[0]}') on conflict do nothing;`);
    console.log('Keep test B outside members. Seed its rows so cross-user reads test existing data:');
    console.log(`insert into public.profiles(user_id) values ('${ids[1]}') on conflict do nothing;`);
    console.log(`insert into public.items(user_id,kind,item_id,value) values ('${ids[1]}','rls_fixture','b','true'::jsonb) on conflict do nothing;`);
    console.log(`insert into public.review_logs(user_id,log_id,card_key,reviewed_at,payload) values ('${ids[1]}','${randomUUID()}','rls:zh:r',now(),'[0,0,3,0,-600,0,0,0]'::jsonb);`);
    console.log('Then run npm run test:rls.');
    console.log(`Cleanup after evidence is saved: delete these two test users in dev Auth: ${ids.join(', ')}`);
  } else {
    const ids = [];
    for (const [i, label] of ['A', 'B'].entries()) {
      const { data, error } = await clients[i].auth.signInWithPassword({
        email: process.env[`KB_RLS_${label}_EMAIL`], password: process.env[`KB_RLS_${label}_PASSWORD`],
      });
      if (error) throw new Error('Test sign-in failed; run test:rls -- --prepare first');
      ids.push(data.user.id);
    }
    const [a, b] = clients, [aid, bid] = ids;
    check((await a.from('members').select('*')).data?.some(r => r.user_id === aid), 'A must be a member');
    check((await b.from('members').select('*')).data?.length === 0, 'B must not be a member');
    const token = randomUUID();
    const rows = {
      profiles: { user_id: aid },
      items: { user_id: aid, kind: 'rls_test', item_id: token, value: { ok: true }, updated_at: '2000-01-01T00:00:00Z' },
      review_logs: { user_id: aid, log_id: token, card_key: 'rls:zh:r', reviewed_at: new Date().toISOString(),
        payload: [Date.now(), 0, 3, 0, -600, 0, 0, 0], updated_at: '2000-01-01T00:00:00Z' },
    };
    for (const [table, row] of Object.entries(rows)) {
      const own = table === 'profiles' ? await a.from(table).upsert(row).select() : await a.from(table).insert(row).select();
      check(!own.error && own.data.length === 1, `${table}: A can write own row`);
      check((await a.from(table).insert({ ...row, user_id: bid })).error, `${table}: A cannot write B`);
      check((await b.from(table).select('*')).data?.length === 0, `${table}: non-member reads no rows`);
      check((await b.from(table).insert({ ...row, user_id: bid })).error, `${table}: non-member cannot insert own row`);
      check((await a.from(table).select('*').eq('user_id', bid)).data?.length === 0, `${table}: A reads no B rows`);
      const mutation = table === 'profiles' ? { known_langs: ['ko'] } : table === 'items' ? { value: null } : { deleted: true };
      const blocked = await b.from(table).update(mutation).eq('user_id', aid).select();
      check(!blocked.data?.length, `${table}: B cannot update A`);
      const ownBlocked = await b.from(table).update(mutation).eq('user_id', bid).select();
      check(!ownBlocked.data?.length, `${table}: non-member cannot update own fixture`);
      if (table !== 'profiles') check(Date.parse(own.data[0].updated_at) > Date.now() - 60_000, `${table}: server timestamp`);
      const removed = await a.from(table).delete().eq('user_id', aid).select();
      check(removed.error || !removed.data?.length, `${table}: no client delete`);
    }
    check((await a.from('members').insert({ user_id: bid })).error, 'cannot invite from client');
    check((await a.from('members').update({ user_id: bid }).eq('user_id', aid)).error, 'cannot alter membership');
    check((await a.from('members').delete().eq('user_id', aid)).error, 'cannot delete membership');
    for (const mutation of [{ payload: [] }, { card_key: 'changed:vi:r' }, { reviewed_at: '2000-01-01' }, { user_id: bid }, { log_id: randomUUID() }])
      check((await a.from('review_logs').update(mutation).eq('log_id', token)).error, 'immutable review field');
    const updatedItem = await a.from('items').update({ updated_at: '2000-01-01', value: { updated: true } }).eq('item_id', token).select();
    check(!updatedItem.error && Date.parse(updatedItem.data[0].updated_at) > Date.now() - 60_000, 'item update stamped by server');
    const anonymous = client();
    for (const table of ['members','profiles','items','review_logs']) {
      const result = await anonymous.from(table).select('*');
      check(result.error || result.data?.length === 0, `${table}: anonymous cannot read`);
    }
    const tomb = await a.from('review_logs').update({ deleted: true, updated_at: '2000-01-01' }).eq('log_id', token).select();
    check(!tomb.error && tomb.data[0].deleted, 'tombstone allowed');
    check(Date.parse(tomb.data[0].updated_at) > Date.now() - 60_000, 'update stamped by server');
    check((await a.from('review_logs').update({ deleted: false }).eq('log_id', token)).error, 'no revival');
    console.log(`RLS: ${checks} checks passed (dev only). Save this output in the gate report.`);
  }
} catch {
  // Never print network errors, sessions, environment values or credentials.
  console.error(`RLS stopped after ${checks} checks. Check the dev setup and membership SQL in the owner guide.`);
  process.exitCode = 1;
} finally {
  await Promise.all(clients.map(c => c.auth.signOut({ scope: 'local' })));
}
