import { createLocal } from '../../../src/sync/local.js';
import { createEngine } from '../../../src/sync/engine.js';
import { itemKey } from '../../../src/sync/merge.js';
import { createScheduler } from '../../../src/srs/sm2.js';
import { createMemoryVault } from '../../../src/backup/safety.js';
import { fromArray, toArray } from '../../../src/app/srs/store.js';

export function memory(initial = {}) {
  const values = new Map(Object.entries(initial).map(([k,v]) => [k, JSON.stringify(v)])), listeners = new Set(), guards = new Set();
  let silent = false;
  // quota counts key+value characters like a browser; onWrite sees every physical change.
  const put = (k, v) => {
    const used = [...values].reduce((n, [key, text]) => key === k ? n : n + key.length + text.length, 0);
    if (used + k.length + v.length > api.quota) return false;
    values.set(k, v); api.onWrite?.(); return true;
  };
  const api = {
    fail: false, values, quota: Infinity, onWrite: null,
    snapshot: () => Object.fromEntries(values),
    transact(entries) {
      if (this.fail) return false;
      const before = new Map(values), wasSilent = silent;silent = true;
      try {
        for (const [k,v] of entries) {
          if (v === null) { if (!this.remove(k)) throw new Error('write'); }
          else if (!put(k,v)) throw new Error('quota');
        }
        return true;
      } catch { values.clear();for(const [k,v] of before)values.set(k,v);return false; }
      finally { silent = wasSilent; }
    },
    // Like S.stage: run the writes, hand them back, leave the disk untouched.
    stage(fn) {
      const before = new Map(values), hook = this.onWrite, quota = this.quota;
      this.onWrite = null; this.quota = Infinity;
      try {
        fn();
        return [...new Set([...before.keys(), ...values.keys()])].filter(k => before.get(k) !== values.get(k))
          .map(k => [k, values.get(k) ?? null]);
      } finally {
        values.clear(); for (const [k,v] of before) values.set(k,v);
        this.onWrite = hook; this.quota = quota;
      }
    },
    signal(flags) { for (const fn of listeners) fn(null, flags); },
    get: (k, d) => values.has(k) ? JSON.parse(values.get(k)) : d,
    set(k, v, flags = {}) { if (this.fail || !put(k, JSON.stringify(v))) return false;
      if (!silent) for (const fn of listeners) fn(k, flags); return true; },
    remove(k, flags = {}) { if (this.fail || (flags.prune && [...guards].some(fn=>!fn(k)))) return false; values.delete(k); api.onWrite?.();
      if (!silent) for (const fn of listeners) fn(k, flags); return true; },
    keys: () => [...values.keys()],
    protectPruning(fn) { guards.add(fn); return () => guards.delete(fn); },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    silence(fn) { const old = silent; silent = true; try { return fn(); } finally { silent = old; } },
  };
  return api;
}
const copy = x => structuredClone(x);
export function fakeServer() {
  const generations = new Map();
  const generation = uid => { if (!generations.has(uid)) generations.set(uid,'00000000-0000-0000-0000-000000000000'); return generations.get(uid); };
  const fence = (uid,g) => { if (generation(uid) !== g) throw new Error('dataset changed'); };
  const items = new Map(), logs = new Map(), members = new Set(['a', 'b']);
  let tick = Date.UTC(2026,11,21), beforePushItems = null;
  const stamp = () => new Date(++tick).toISOString();
  const get = (map, uid) => { if (!map.has(uid)) map.set(uid, new Map()); return map.get(uid); };
  const server = {
    items, logs, members, batches: [],
    set beforePushItems(fn) { beforePushItems = fn; },
    rows(uid = 'a') { return { items: copy([...get(items, uid).values()]), logs: copy([...get(logs, uid).values()]) }; },
    client(initialUser = 'a') {
      let uid = initialUser, nextUser = 'a', fail = false;
      const listeners = new Set();
      const user = () => uid ? { id: uid, email: `${uid}@example.test` } : null;
      const check = id => { if (fail) throw new Error('network'); if (id && (!members.has(id) || id !== uid)) throw new Error('RLS'); };
      return {
        set fail(v) { fail = v; },
        setNextUser(id) { nextUser = id; },
        setUser(id) { uid = id; for (const fn of listeners) fn(user()); },
        async session() { return user(); },
        onAuth(fn) { listeners.add(fn); return () => listeners.delete(fn); },
        async signIn() { uid = nextUser; for (const fn of listeners) fn(user()); return user(); },
        async signOut() { uid = null; for (const fn of listeners) fn(null); },
        async member(id) { check(); return members.has(id); },
        async ensureProfile(id) { check(id); },
        async pullItems(id, cursor) { check(id); return server.rows(id).items.filter(r => !cursor || r.updated_at >= cursor); },
        async pullLogs(id, cursor) { check(id); return server.rows(id).logs.filter(r => !cursor || r.updated_at >= cursor); },
        async generation(id) { check(id); return generation(id); },
        async replaceDataset(id, expected, token, replacementItems, replacementLogs) {
          check(id); if (generation(id) === token) return token;
          fence(id,expected);
          const nextItems = new Map(replacementItems.map(row => [itemKey(row),{...copy(row),updated_at:stamp()}]));
          const nextLogs = new Map(replacementLogs.map(({log_id,card_key,reviewed_at,payload,deleted}) =>
            [log_id,{log_id,card_key,reviewed_at,payload:copy(payload),deleted,updated_at:stamp()}]));
          items.set(id,nextItems); logs.set(id,nextLogs); generations.set(id,token);return token;
        },
        async pushItems(id, rows, expected = generation(id)) {
          check(id); if (beforePushItems) await beforePushItems(rows);
          check(id); fence(id,expected);
          server.batches.push(['items', rows.length]);
          return rows.map(row => { const saved = { ...copy(row), updated_at: stamp() };
            get(items, id).set(itemKey(saved), saved); return copy(saved); });
        },
        async pushLogs(id, rows, expected = generation(id)) {
          check(id); fence(id,expected); server.batches.push(['logs', rows.length]);
          return rows.map(row => {
            const old = get(logs, id).get(row.log_id);
            if (old) { if (row.deleted) { old.deleted = true; old.updated_at = stamp(); } return copy(old); }
            const { log_id, card_key, reviewed_at, payload, deleted } = copy(row);
            const saved = { log_id, card_key, reviewed_at, payload, deleted, updated_at: stamp() };
            get(logs, id).set(log_id, saved); return copy(saved);
          });
        },
      };
    },
  };
  return server;
}
export async function device(server, initial = {}, uid = 'a', extra = {}) {
  const storage = memory(initial), local = createLocal(storage, () => Date.UTC(2026,11,21,12)), backend = server.client(uid);
  let online = true;
  const vault = extra.vault ?? createMemoryVault();
  const engine = createEngine({ backend, local, online: () => online, ...extra, vault });
  const d = { storage, local, backend, engine, vault, offline(v = true) { online = !v; backend.fail = v; } };
  await engine.start(); return d;
}
export function review(d, key = 'w0001:vi:r', rating = 3, at = Date.UTC(2026,11,21,3)) {
  const [word, lang, type] = key.split(':'), storageKey = `kb_fsrs_${lang}`;
  const cards = d.storage.get(storageKey, {}), old = cards[`${word}:${type}`];
  const { card, entry } = createScheduler().answerCard(old ? fromArray(old) : undefined, key, rating, at);
  const next = toArray(card); cards[`${word}:${type}`] = next; d.storage.set(storageKey, cards);
  const keys = d.storage.get('kb_revkeys', []); if (!keys.includes(key)) keys.push(key);
  d.storage.set('kb_revkeys', keys);
  const month = `kb_revlog_${new Date(at).toISOString().slice(0,7)}`, logs = d.storage.get(month, []);
  const row = [at, keys.indexOf(key), rating, 1234, entry.ivl, entry.lastIvl, entry.ease, entry.type];
  logs.push(row); d.storage.set(month, logs);
  return { old, next, row, month, key, storageKey, localId: `${word}:${type}` };
}
export function undoReview(d, step) {
  const cards = d.storage.get(step.storageKey, {});
  if (step.old) cards[step.localId] = step.old; else delete cards[step.localId];
  d.storage.set(step.storageKey, cards);
  d.storage.set(step.month, d.storage.get(step.month, []).filter(r => JSON.stringify(r) !== JSON.stringify(step.row)));
}
export const settle = () => new Promise(resolve => setTimeout(resolve, 5));
