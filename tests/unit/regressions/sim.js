// Two-device model of the real local + sync stack. Every device load gets its own copy of the app modules
// (vi.resetModules) and its own localStorage; the server speaks like Postgres (jsonb key order, +00:00 stamps).
import { readFileSync } from 'node:fs';
import { vi } from 'vitest';
import { FakeStorage } from '../srs/fake-storage.js';
import { fakeServer } from '../sync/helpers.js';
import { createMemoryVault } from '../../../src/backup/safety.js';

const root = new URL('../../../src/', import.meta.url).pathname;
const source = path => readFileSync(root + path, 'utf8');
const bare = text => text.replace(/^import .*$/gm, '').replace(/^export (const|function|let|class)/gm, '$1');
const storageCode = bare(source('app/storage.js')) + '\nreturn { S, EPOCH_KEY };';
const packCode = bare(source('sync/pack.js')).replace('PACK_ABOVE = 1000', 'PACK_ABOVE = above') + '\nreturn { pack, unpack, PACK_ABOVE };';

export const MIN = 60000, DAY = 86400000;
export const WORDS = ['w01','w02','w03','w04','w05','w06','w07','w08'];
const FF = [{ id: 'w01', traps: ['vi','zh'] }, { id: 'w09', traps: ['vi','zh'] }, { id: 'w10', traps: ['vi'] }];

const enc = new TextEncoder();
const byJsonb = (a, b) => enc.encode(a).length - enc.encode(b).length || (a < b ? -1 : 1);
export const jsonb = v => Array.isArray(v) ? v.map(jsonb) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort(byJsonb).map(k => [k, jsonb(v[k])])) : v;
const pg = iso => iso && iso.replace(/\.000Z$/, '+00:00').replace(/(\.\d*?)0*Z$/, '$1+00:00');
const wire = row => jsonb({ user_id: 'a', ...row, updated_at: pg(row.updated_at), ...(row.reviewed_at ? { reviewed_at: pg(new Date(row.reviewed_at).toISOString()) } : {}) });
const canon = v => JSON.stringify(jsonb(v));

export function world({ start = Date.UTC(2026, 11, 21, 1), packAbove = 1000, strictDeck = true } = {}) {
  const server = fakeServer(), w = { t: start, server, devices: [], ledger: new Map(), undone: new Set(), read: new Set(), errors: [], strictDeck, stats: {} };
  const count = k => { w.stats[k] = (w.stats[k] || 0) + 1; };
  let ids = 0;
  const uuid = () => { // deterministic, not in creation order
    const h = Math.imul(++ids, 0x9E3779B1) >>> 0; return `${h.toString(16).padStart(8,'0')}-0000-4000-8000-${String(ids).padStart(12,'0')}`; };
  w.tick = ms => { w.t += ms; };

  w.load = async i => {
    const d = w.devices[i] ??= { i, disk: new FakeStorage(), on: true, vault: createMemoryVault() };
    if (d.engine) { d.live.dead = true; d.engine.stop(); }
    const live = d.live = { dead: false };
    // a page that is gone cannot write any more
    const disk = { get length() { return d.disk.length; }, key: n => d.disk.key(n), getItem: k => d.disk.getItem(k),
      setItem: (k,v) => { if (!live.dead) d.disk.setItem(k,v); }, removeItem: k => { if (!live.dead) d.disk.removeItem(k); } };
    vi.resetModules();
    vi.doMock('../../../src/app/storage.js', () => new Function('localStorage', storageCode)(disk));
    const merge = await import('../../../src/sync/merge.js');
    vi.doMock('../../../src/sync/pack.js', () => new Function('equal','headsIndex','above', packCode)(merge.equal, merge.headsIndex, packAbove));
    const [{ S }, api, store, ctx, day, cfg, q, today, learn, results, est, up, eng, loc] = await Promise.all([
      import('../../../src/app/storage.js'), import('../../../src/app/srs/index.js'), import('../../../src/app/srs/store.js'),
      import('../../../src/app/srs/context.js'), import('../../../src/app/srs/day.js'), import('../../../src/app/srs/config.js'),
      import('../../../src/app/srs/queue.js'), import('../../../src/app/srs/today.js'), import('../../../src/app/srs/learn.js'),
      import('../../../src/app/lib/results.js'), import('../../../src/app/srs/estimate.js'), import('../../../src/app/srs/upgrade.js'),
      import('../../../src/sync/engine.js'), import('../../../src/sync/local.js')]);
    Object.assign(d, { S, api, store, day, cfg, q, today, learn, up, merge });
    const m = d.mem = { cur: null, reveal: null, batch: null, ffcur: null };
    const refresh = ({ replace } = {}) => {       // refreshSyncedState without the DOM
      if (replace) { store.resetStoreCache(); Object.assign(m, { cur: null, reveal: null, batch: null, ffcur: null }); }
      const list = k => { const v = S.get(k, []); return Array.isArray(v) ? v : []; };
      m.read = new Set(list('kb_read')); m.glyph = results.cleanTestResults(S.get('kb_glyphquiz', {}));
      m.ff = results.cleanFFStats(S.get('kb_ffcard', {}));
      day.setDayStart(cfg.deck().dayStart); est.clearEstimateCache();
    };
    d.refresh = refresh;
    if (!up.upgrade()) throw new Error('upgrade failed');
    refresh();
    ctx.configure({ order: { vi: WORDS, zh: WORDS }, has: id => WORDS.includes(id) || ['w09','w10'].includes(id), custom: () => [], hasVoice: () => true });
    d.render();
    const base = server.client('a'), backend = { ...base, onAuth: () => () => {} };
    for (const name of ['member','ensureProfile','generation','pullItems','pullLogs','pushItems','pushLogs']) backend[name] = async (...args) => {
      const gate = async phase => {
        if (live.dead) await new Promise(() => {});
        if (!d.on) throw new Error('offline');
        const n = d.calls = (d.calls ?? 0) + 1;
        for (const h of (d.hooks ?? []).filter(h => h.at === n)) {
          if (h.do === 'fail') { count(`fail:${phase}`); throw new Error('network'); }
          if (h.do === 'kill') { count('kill'); d.killed(); await new Promise(() => {}); }
          if (h.do === 'act') { count(`mid-sync act`); await w.act(h.action, true); }
        }
        if (live.dead) await new Promise(() => {});
      };
      await gate('before');
      if (name === 'pushItems') args[1] = args[1].map(({ kind, item_id, value, deleted, heads }) => ({ kind, item_id, value, deleted, ...(kind === 'card' ? { heads: heads ?? [] } : {}) }));
      const out = await base[name](...JSON.parse(JSON.stringify(args.map(a => a === undefined ? null : a))));
      await gate('response lost');
      return Array.isArray(out) ? out.map(wire) : out;
    };
    d.engine = eng.createEngine({ backend, local: loc.createLocal(S, () => w.t), options: cfg.deck, listening: cfg.listeningOn, uuid,
      now: () => w.t, online: () => d.on, onData: refresh, timers: { setTimeout: () => 0, clearTimeout() {} }, vault: d.vault });
    await race(d, () => d.engine.start());
    if (d.engine.status().state === 'choice') throw new Error('unexpected choice');
    return d;
  };
  async function race(d, begin) {
    let hit = false; const killed = new Promise(r => { d.killed = () => { hit = true; r(); }; });
    await Promise.race([begin(), killed]);
    d.hooks = null;
    if (hit) await w.load(d.i);
  }
  const proto = d => { d.render = () => { d.api.pruneHistory(w.t); return { vi: d.q.todayQueue('vi', { now: w.t }), zh: d.q.todayQueue('zh', { now: w.t }) }; }; };

  function show(d, r) {
    const qs = d.render(), q = r % 4 === 0 ? qs.zh : qs.vi, item = q[0];
    if (!item) return null;
    d.mem.cur = item; if (item.kind === 'new') d.today.introduce(item.lang, item.wordId, w.t);
    return item;
  }
  function record(d, key, rating, out, at) {
    if (!out.log) { w.errors.push(`log dropped ${key}`); return; }
    const id = `${key}|${out.log.entry[0]}|${rating}`;
    if (w.ledger.has(id)) w.errors.push(`duplicate id ${id}`);
    w.ledger.set(id, { d: d.i, at });
  }
  function rate(d, rating) {
    const { cur, reveal } = d.mem; if (!cur || reveal === null) return;
    d.api.pruneHistory(w.t);
    const out = d.api.gradeWithHistory(cur.key, rating, { now: new Date(reveal), clickedAt: new Date(w.t), duration: 2 });
    record(d, cur.key, rating, out, reveal); count('grade');
    d.mem.cur = null; d.mem.reveal = null; d.render();
  }
  // act: every action is { t, d, ... }. `inner` = happens while a request of some device is in flight.
  w.act = async (a, inner = false) => {
    w.t += 1;
    if (a.t === 'time') { w.t += a.ms; return; }
    const d = w.devices[a.d];
    if (a.t === 'grade') { // reveal, wait, rate
      const item = show(d, a.r); if (!item) return; w.t += a.wait ?? 3000; d.mem.reveal = w.t; w.t += 2000; rate(d, a.g);
    } else if (a.t === 'reveal') { if (show(d, a.r)) d.mem.reveal = w.t;
    } else if (a.t === 'rate') rate(d, a.g);
    else if (a.t === 'ff') {
      const m = d.mem, lang = a.r % 3 ? 'vi' : 'zh'; d.api.pruneHistory(w.t);
      if (!m.batch || m.batch.lang !== lang || !d.learn.batchStatus(m.batch.keys, w.t).next) m.batch = d.learn.startBatch(lang, { entries: FF, stats: m.ff, now: new Date(w.t) }) ?? m.batch;
      const key = m.batch && d.learn.batchStatus(m.batch.keys, w.t).next; if (!key) return;
      const at = w.t; w.t += 2000;
      const out = d.api.gradeWithHistory(key, a.g, { now: new Date(at), clickedAt: new Date(w.t), duration: 2, ff: { batch: m.batch } });
      d.learn.markGraded(m.batch, key); m.ff = out.stats; record(d, key, a.g, out, at); count('ff grade');
    } else if (a.t === 'undo') {
      const done = d.api.undo(w.t); if (!done) return; count(`undo ${done.type}`);
      if (done.type === 'grade') {
        const id = `${done.key}|${done.step.e[0]}|${done.step.g}`;
        if (!w.ledger.delete(id)) w.errors.push(`undid unknown ${id}`); w.undone.add(id);
        if (done.step.ff) { d.mem.batch = done.batch; d.mem.ff = done.stats; }
      }
      const [wordId, lang, type] = done.key.split(':');
      if (!done.step.ff) { d.mem.cur = { key: done.key, wordId, lang, type, kind: 'undone' }; d.mem.reveal = done.type === 'grade' ? w.t : null;
        const arr = d.store.getCard(done.key); if (type === 'r' && (!arr || arr[3] === 0)) d.today.introduce(lang, wordId, w.t); }
      if (d.mem.reveal === w.t) w.t += 1;
    } else if (a.t === 'known') { const i = show(d, a.r); if (i) { d.api.knownWithHistory(i.key, w.t); d.mem.cur = null; count('known'); } }
    else if (a.t === 'skip') { const i = show(d, a.r); if (i) { d.api.skipWithHistory(i.key, w.t); d.mem.cur = null; count('skip'); } }
    else if (a.t === 'more') d.api.addExtraNew('vi', 5, w.t);
    else if (a.t === 'read') { d.mem.read.add(a.id); d.S.set('kb_read', [...d.mem.read]); w.read.add(a.id); count('read'); }
    else if (a.t === 'glyph') { d.mem.glyph[a.id] = { ...d.mem.glyph[a.id], [a.r % 2 ? 'vi' : 'zh']: a.g % 2 }; d.S.set('kb_glyphquiz', d.mem.glyph); }
    else if (a.t === 'setting') { count('setting');
      if (a.r % 5 === 0) d.S.set('kb_mute', a.g > 2);
      else if (a.r % 5 === 1) d.cfg.setNewPerDay('main', 'vi', [0,5,10,30][a.g - 1]);
      else if (a.r % 5 === 2) d.S.set('kb_target', ['vi','zh','both','vi'][a.g - 1]);
      else if (a.r % 5 === 3) d.cfg.setListening('vi', a.g > 1);
      else if (!strictDeck) { const o = { ...d.cfg.deck(), graduatingInterval: a.g, maximumInterval: a.g === 4 ? 30 : 36500, dayStart: [4,4,0,6][a.g - 1] };
        d.cfg.saveDeck(o, { vi: 10 }); d.day.setDayStart(o.dayStart); }
      else d.S.set('kb_auto', a.g > 2);
    } else if (a.t === 'online') d.on = a.v;
    else if (a.t === 'reload') { if (!inner) { count('reload'); await w.load(a.d); } }
    else if (a.t === 'sync') {
      if (inner && w.syncing?.has(a.d)) return;
      (w.syncing ??= new Set()).add(a.d); count(d.on ? 'sync' : 'sync offline');
      d.calls = 0; d.hooks = a.hooks ?? null;
      try { await race(d, () => d.engine.syncNow({ urgent: !!a.urgent })); } finally { w.syncing.delete(a.d); }
    }
  };
  w.settle = async () => {
    for (const d of w.devices) { d.on = true; d.hooks = null; }
    for (let i = 0; i < 12; i++) {
      const before = canon(server.rows().items.map(r => [r.kind, r.item_id, r.value, r.deleted]));
      for (const d of w.devices) await race(d, () => d.engine.syncNow());
      if (i > 1 && before === canon(server.rows().items.map(r => [r.kind, r.item_id, r.value, r.deleted])) &&
        w.devices.every(d => d.engine.status().state === 'synced' && !d.engine.status().pending)) return;
    }
    w.errors.push(`6 not stable: ${w.devices.map(d => JSON.stringify({ s: d.engine.status().state, p: d.engine.status().pending }))}`);
  };
  w.logs = d => { const { revkeys, months } = d.store.readLog();
    return Object.values(months).flat().map(e => `${revkeys[e[1]]}|${e[0]}|${e[2]}`).sort(); };
  w.check = () => {
    const bad = [...w.errors], [a, b] = w.devices;
    for (const d of w.devices) d.store.resetStoreCache();
    const same = (what, x, y) => { if (canon(x) !== canon(y)) bad.push(`1 ${what} differ: ${canon(x).slice(0,300)} <> ${canon(y).slice(0,300)}`); };
    for (const key of ['kb_fsrs_vi','kb_fsrs_zh','kb_glyphquiz','kb_ffcard']) same(key, a.S.get(key, {}), b.S.get(key, {}));
    for (const key of ['kb_read','kb_srs_known']) same(key, a.S.get(key, []).slice().sort(), b.S.get(key, []).slice().sort());
    for (const key of ['kb_srs_cfg','kb_target','kb_mute','kb_auto']) same(key, a.S.get(key, null), b.S.get(key, null));
    if ([a, b].every(d => d.S.get('kb_srs_day', {}).day === d.day.dayKey(w.t))) { // a finished day is never read again
      const norm = r => ({ ...r, ...Object.fromEntries(['zh','vi'].map(l => [l, { ...r[l], new: r[l].new.slice().sort() }])), ff: { ...r.ff, items: r.ff.items.slice().sort(), new: r.ff.new.slice().sort() } });
      same('day', norm(a.S.get('kb_srs_day')), norm(b.S.get('kb_srs_day')));
    }
    const want = [...w.ledger.keys()].sort();
    for (const d of w.devices) {
      const have = w.logs(d), set = new Set(have);
      for (const id of want) if (!set.has(id)) bad.push(`2 device ${d.i} lost ${id}`);
      if (set.size !== have.length) bad.push(`2 device ${d.i} duplicate log`);
      for (const id of have) if (!w.ledger.has(id)) bad.push(`3 device ${d.i} ${w.undone.has(id) ? 'undone grade is back' : 'unknown log'} ${id}`);
      for (const id of w.read) if (!d.S.get('kb_read', []).includes(id)) bad.push(`2 device ${d.i} lost read ${id}`);
      const day = d.S.get('kb_srs_day', null);
      for (const l of ['zh','vi']) if (day && !(day[l].extra >= 0 && day[l].base >= 0)) bad.push('5 negative counter');
      for (const row of Object.values(d.S.get('kb_ffcard', {}))) if (!(row.miss >= 0 && row.ok >= 0)) bad.push('5 negative ff');
      for (const lang of ['zh','vi']) {
        const cards = d.S.get(`kb_fsrs_${lang}`, {}), byKey = new Map();
        for (const id of have) { const [key, at, g] = id.split('|'); if (!byKey.has(key)) byKey.set(key, []); byKey.get(key).push([+at, 0, +g]); }
        for (const [id, arr] of Object.entries(cards)) {
          const [word, type] = id.split(':'), key = `${word}:${lang}:${type}`, logs = byKey.get(key) ?? [];
          if (!d.store.isCardArray(arr)) bad.push(`5 bad card ${key} ${JSON.stringify(arr)}`);
          const due = arr[0] * MIN, last = arr[7] * MIN;
          if (!(due > Date.UTC(2026,0,1)) || due > w.t + 2 * DAY + Math.max(arr[1], 1) * DAY || (last && due < last)) bad.push(`5 due ${key} ${JSON.stringify(arr)}`);
          if (!logs.length && type !== 'l') bad.push(`4 card without log ${key}`);
          if (logs.length && strictDeck) {
            const by = Object.fromEntries(logs.map(([at,,g], n) => [n, { log_id: String(n).padStart(6,'0'), card_key: key, reviewed_at: new Date(at).toISOString(), payload: [at,0,g], deleted: false }]));
            const re = d.merge.rebuildCard(key, by, d.cfg.deck(), !!arr[8]);
            if (canon(re.slice(0,8)) !== canon(arr.slice(0,8))) bad.push(`4 device ${d.i} ${key} stored ${JSON.stringify(arr)} replay ${JSON.stringify(re)}`);
          }
          if (type === 'r' && arr[8] && !cards[`${word}:l`]) bad.push(`8 device ${d.i} ${key} is born but its listening card is gone`);
        }
        for (const key of byKey.keys()) { const [word, l, type] = key.split(':'); if (l === lang && !cards[`${word}:${type}`]) bad.push(`4 log without card ${key}`); }
      }
    }
    return [...new Set(bad)];
  };
  w.open = async () => { for (const i of [0,1]) { w.devices[i] = { i, disk: new FakeStorage(), on: true, vault: createMemoryVault() }; proto(w.devices[i]); await w.load(i); } return w; };
  w.close = () => { for (const d of w.devices) { d.live.dead = true; d.engine.stop(); } };
  return w;
}

export const rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
export function script(seed, n = 60, { reveal = true } = {}) {
  const r = rng(seed), int = k => Math.floor(r() * k), dev = () => int(2);
  const pick = table => { let x = r() * table.reduce((s, [p]) => s + p, 0); for (const [p, f] of table) if ((x -= p) < 0) return f(); return table[0][1](); };
  const g = () => [1,2,3,3,3,3,4,4][int(8)];
  const local = [[30, () => ({ t:'grade', d:dev(), g:g(), r:int(100) })], [8, () => ({ t:'ff', d:dev(), g:g(), r:int(100) })],
    [10, () => ({ t:'undo', d:dev() })], [3, () => ({ t:'known', d:dev(), r:int(100) })], [3, () => ({ t:'skip', d:dev(), r:int(100) })],
    [1, () => ({ t:'more', d:dev() })], [4, () => ({ t:'read', d:dev(), id:`p${int(6)}` })], [3, () => ({ t:'glyph', d:dev(), id:`g${int(3)}`, r:int(100), g:g() })],
    [4, () => ({ t:'setting', d:dev(), r:int(100), g:1+int(4) })], ...(reveal ? [[4, () => ({ t:'reveal', d:dev(), r:int(100) })], [4, () => ({ t:'rate', d:dev(), g:g() })]] : [])];
  const hooks = () => Array.from({ length: int(3) }, () => { const at = 1 + int(26), k = int(10);
    return k < 3 ? { at, do:'fail' } : k < 5 ? { at, do:'kill' } : { at, do:'act', action: int(5) ? pick(local) : { t:'sync', d:dev() } }; });
  const out = [];
  for (let i = 0; i < n; i++) out.push(pick([...local, [14, () => ({ t:'sync', d:dev(), hooks:hooks() })], [2, () => ({ t:'sync', d:dev(), urgent:true, hooks:hooks() })],
    [6, () => ({ t:'online', d:dev(), v:r() < .5 })], [4, () => ({ t:'reload', d:dev() })],
    [16, () => ({ t:'time', ms: [2*MIN, 11*MIN, 40*MIN, 5*3600e3, DAY, DAY, 2*DAY, 5*DAY, 9*DAY][int(9)] + int(60000) })]]));
  return out;
}
export async function run(actions, options) {
  const w = world(options); await w.open();
  try { for (const a of actions) await w.act(a); await w.settle(); return { bad: w.check(), stats: w.stats, w }; } finally { w.close(); }
}
export async function shrink(actions, options, wanted, limit = 400) {
  let best = actions, budget = limit;
  const fails = async list => { if (budget-- <= 0) return false; try { const r = await Promise.race([run(list, options), new Promise(ok => setTimeout(() => ok({ bad: ['HANG'] }), 1500))]); return r.bad.some(wanted); } catch { return false; } };
  for (let size = Math.ceil(best.length / 2); size >= 1; size = size === 1 ? 0 : Math.ceil(size / 2)) {
    for (let i = 0; i < best.length;) { const next = [...best.slice(0, i), ...best.slice(i + size)]; if (await fails(next)) best = next; else i += size; }
  }
  for (let i = 0; i < best.length; i++) for (let j = 0; j < (best[i].hooks?.length ?? 0);) {
    const next = best.slice(); next[i] = { ...best[i], hooks: best[i].hooks.filter((_, k) => k !== j) }; if (await fails(next)) best = next; else j++; }
  return best;
}
