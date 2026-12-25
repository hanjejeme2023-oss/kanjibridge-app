// Local-first state machine. All network I/O goes through the injected backend.
import { equal, itemKey, firstAction, mergeLog, mergeDaily, logHeads, headsIndex, rebuildCardResult, cursorAfter } from './merge.js';
import { newCard } from '../srs/sm2.js';
import { toArray, resetStoreCache } from '../app/srs/store.js';
import { nextDayStart } from '../app/srs/day.js';
import { createDebugLog } from '../app/debug.js';
import { records, completeRecords, rawStore, canonical, BackupError, validateValues, planRecords, backupKey } from '../backup/records.js';
import { commitRecords, recoverRecords, interrupted } from '../backup/commit.js';
import { createMemoryVault, SIGNED_OUT } from '../backup/safety.js';
import { pack, unpack } from './pack.js';
import { EPOCH_KEY } from '../app/storage.js';
import { createLocal } from './local.js';
import { syncedKey, logKey, fingerprint } from './local.js';

// localStorage holds about 5,241,888 characters in Chromium and WebKit (PR #10 gate 2, H3).
export const STORAGE_CAPACITY = 5_200_000;
const INITIAL_GENERATION = '00000000-0000-0000-0000-000000000000';
export const STATE_KEY = 'kb_sync_state';
const clone = v => structuredClone(v);
const fresh = () => ({ v: 1, owner: null, previousOwner: null, initialized: false,
  cursors: { items: null, logs: null }, items: {}, logs: {}, outbox: {}, seq: 0, lastSync: null, replacement: null, generation: null, importJob: null, pendingApply: false, observed: {} });
const logSlot = id => `l:${id}`;
const itemSlot = row => `i:${itemKey(row)}`;
const summary = (items, logs) => ({ cards: items.filter(r => r.kind === 'card' && !r.deleted).length,
  lastReview: logs.filter(r => !r.deleted && r.payload[2] > 0).map(r => r.reviewed_at).sort().at(-1) ?? null });
export function hasData(items, logs) {
  // Showing the initial card automatically introduces its ID. That alone is not a first-sign-in conflict.
  return logs.some(r => !r.deleted) || items.some(r => !r.deleted && (r.kind === 'daily'
    ? ['zh','vi'].some(l => r.value?.[l]?.skipped?.length || r.value?.[l]?.extra) ||
      r.value?.ff?.batches || r.value?.ff?.items?.length || r.value?.ff?.new?.length
    : true));
}

export function createEngine({ backend, local, options = () => ({}), listening = () => true,
  uuid = () => crypto.randomUUID(), now = Date.now, online = () => true,
  onData = () => {}, timers = globalThis, vault = createMemoryVault(), capacity = STORAGE_CAPACITY }) {
  const storage = local.storage;
  const debug = createDebugLog(storage, now);
  const record = value => !!value && typeof value === 'object' && !Array.isArray(value);
  function load() {
    let saved = unpack(storage.get(STATE_KEY, null));
    if (!record(saved) || saved.v !== 1 || !['items','logs','outbox','cursors'].every(k => record(saved[k])) ||
      !Number.isSafeInteger(saved.seq) || saved.seq < 0) saved = fresh();
    if (typeof saved.lastSync !== 'string' || !Number.isFinite(Date.parse(saved.lastSync))) saved.lastSync = null;
    if (!record(saved.observed)) saved.observed = Object.fromEntries(Object.values(saved.items).filter(r => !r.deleted)
      .map(r => [itemKey(r), { source:local.sourceKey(r), value:JSON.stringify(r.value) }]));
    return saved;
  }
  // Another tab of this browser shares the sync history. `adopt` takes over what it saved, so neither tab overwrites the
  // other or sends the same review twice (D121). It runs before each change and after each wait for the network.
  const stored = () => storage.raw?.(STATE_KEY) ?? null;
  let state = load(), savedText = stored();
  function adopt() {
    const text = stored();
    if (text === savedText) return;
    savedText = text; state = load();
  }
  // A half-replaced or outdated copy of the records must never reach the server.
  const unsafe = () => interrupted(storage) || !!storage.stale?.();
  const observeLocal = () => { state.observed = Object.fromEntries(local.items().map(r =>
    [itemKey(r), {source:local.sourceKey(r),value:JSON.stringify(r.value)}])); };
  let user = null, member = false, active = false, stopped = false, epoch = 0;
  let pruneOff = null;
  let importing = false, preparing = false;
  let started = null, running = null, connecting = null, retry = 0, timer = null, unsubscribe = null, authOff = null;
  let status = { state: 'signed-out', user: null, pending: 0, lastSync: state.lastSync, choice: null, configured: !!backend, interrupted: false };
  const listeners = new Set();
  const emit = patch => {
    if (patch.state === 'error') debug('sync-error','sync');
    status = { ...status, ...patch, user, pending: Object.keys(state.outbox).length + Number(!!state.importJob), lastSync: state.lastSync };
    for (const fn of listeners) fn(status);
    return status;
  };
  function save() {
    if (!storage.silence(() => storage.set(STATE_KEY, pack(state)))) {
      emit({ state: 'error' }); throw new Error('sync metadata storage unavailable');
    }
    savedText = stored();
  }
  const queueItem = row => { state.items[itemKey(row)] = row; state.outbox[itemSlot(row)] = { seq: ++state.seq, row: clone(row) }; };
  const queueLog = row => { state.logs[row.log_id] = row; state.outbox[logSlot(row.log_id)] = { seq: ++state.seq, row: clone(row) }; };
  const cancelTimer = () => { if (timer !== null) timers.clearTimeout(timer); timer = null; };
  function schedule(ms = 2000) {
    cancelTimer();
    if (active && !stopped && !importing) timer = timers.setTimeout(() => { timer = null; void syncNow(); }, ms);
  }
  function capture(key, flags = {}) {
    if (!active || stopped || unsafe()) return;
    adopt();
    if (flags.reset) {
      // Reset also invalidates retained server history that the local capacity guard had pruned.
      for (const row of Object.values(state.logs)) if (!row.deleted) queueLog({ ...row, deleted:true });
      for (const row of Object.values(state.items)) if (row.kind === 'card') queueItem({ ...row, heads:[] });
      save();emit({state:online()?'pending':'offline'});schedule();return;
    }
    if (typeof key !== 'string') return;
    if (syncedKey(key)) {
      const current = local.readItems(key), seen = new Set(current.map(itemKey));
      for (const row of current) {
        const id = itemKey(row), before = state.items[id], value = JSON.stringify(row.value);
        // Compare with the last physical local snapshot, not an incoming value awaiting a retry.
        if (state.observed[id]?.value !== value && (!before || before.deleted || !equal(before.value,row.value)))
          queueItem({ ...row, updated_at: before?.updated_at ?? null, heads: before?.heads ?? [] });
        state.observed[id] = {source:key,value};
      }
      for (const [id, observed] of Object.entries(state.observed)) if (observed.source === key && !seen.has(id)) {
        const row = state.items[id];
        if (row && !row.deleted && row.kind !== 'daily') queueItem({ ...row, deleted:true });
        delete state.observed[id];
      }
    } else if (key && logKey(key)) {
      const current = local.readLogs(key), byFingerprint = new Map(Object.values(state.logs)
        .filter(r => r.local?.key === key).map(r => [fingerprint(r.card_key, r.local.row), r]));
      const seen = new Set(), touched = new Set();
      for (const row of current) {
        const fp = fingerprint(row.card_key, row.payload), before = byFingerprint.get(fp);
        if (before) { before.pendingLocal = false; seen.add(before.log_id); continue; }
        const next = { ...clone(row), log_id: uuid(), updated_at: null };
        queueLog(next); seen.add(next.log_id); touched.add(next.card_key);
      }
      for (const row of Object.values(state.logs)) if (!row.deleted && !row.pendingLocal && row.local?.key === key && !seen.has(row.log_id)) {
        if (flags.prune) { row.pruned = true; row.local = null; }
        else { queueLog({ ...row, deleted: true }); touched.add(row.card_key); }
      }
      // A local grade/undo writes the card first, the log second; bind that snapshot to its log set.
      for (const row of Object.values(state.items)) if (row.kind === 'card' && touched.has(row.item_id) && state.outbox[itemSlot(row)])
        queueItem({ ...row, heads: logHeads(state.logs, row.item_id) });
    } else return;
    save();
    if (Object.keys(state.outbox).length) {
      emit({ state: online() ? 'pending' : 'offline' }); schedule();
    }
  }
  function scan() {
    for (const key of storage.keys().filter(k => syncedKey(k) || logKey(k))) capture(key);
    // Recover deletions made between the local write and metadata persistence, including a tab crash.
    for (const key of new Set(Object.values(state.items).map(row=>local.sourceKey(row))))
      if (!storage.keys().includes(key)) capture(key);
    for (const key of new Set(Object.values(state.logs).filter(r => r.local).map(r => r.local.key)))
      if (!storage.keys().includes(key)) capture(key);
  }
  const guard = version => { if (version !== epoch || stopped || !user) throw new Error('session changed'); };
  // Reviews the server or the sync history holds that this device's storage does not.
  const missingLogs = (remote = []) => {
    const held = log => log?.local && !log.pruned;
    const all = new Map(Object.values(state.logs).map(log => [log.log_id, log]));
    for (const log of remote) if (!held(all.get(log.log_id))) all.set(log.log_id, log);
    return [...all.values()].filter(log => !log.deleted && !held(log));
  };
  const completeCopy = remote => completeRecords({ ...records(storage), ...storage.unsaved?.() }, missingLogs(remote));
  // H1: a safety copy belongs to the signed-in account, or to signed-out use. Records
  // another account left on this device stay that account's when they are copied.
  const viewer = () => user?.id ?? SIGNED_OUT;
  const copyOwner = () => user ? state.owner || state.previousOwner || user.id : SIGNED_OUT;
  // G1: called only after a whole operation succeeded. A cleanup failure is retried next time.
  let held = null;   // the copy being restored, from its confirmation dialog to the end
  const prune = async () => { try { await vault.prune(viewer(), { keep:held ? [held] : [] }); } catch { /* copies only accumulate */ } };
  const settled = () => !active || (status.state === 'synced' && !state.importJob && !Object.keys(state.outbox).length);
  // D99 for the replacement done by the sync codec itself (choosing the server records).
  const reloadOtherTabs = () => storage.transact([[EPOCH_KEY, JSON.stringify(uuid())]]);
  // The records a server snapshot would materialize on this device.
  function serverRecords(items, logs) {
    const staged = rawStore(records(storage));
    createLocal(staged,now).replace(items,logs);
    return staged;
  }
  async function fetchRows(all = false) {
    const version = epoch;
    const generation = await backend.generation(user.id); guard(version);
    const [items, logs] = await Promise.all([
      backend.pullItems(user.id, all ? null : state.cursors.items),
      backend.pullLogs(user.id, all ? null : state.cursors.logs),
    ]);
    guard(version);
    if (generation !== await backend.generation(user.id)) throw new Error('dataset changed during pull');
    guard(version); adopt();
    if (!all && generation !== state.generation) throw new Error('dataset changed');
    return { items, logs, generation };
  }
  function applyLocal(items,logs) {
    try { local.apply(items,logs); }
    catch (error) {
      // Keep cached views consistent with any physical writes that did succeed.
      observeLocal(); onData(); throw error;
    }
    observeLocal();
  }
  function completeApply() {
    const pending = state.pendingApply; state.pendingApply = false;
    try { save(); } catch (error) { state.pendingApply = pending; throw error; }
  }
  function repairLocal() {
    if (!state.pendingApply) return;
    save();
    // Map UUIDs before item writes, so a partial retry cannot re-import a foreign log as a new local review.
    applyLocal([],state.logs);
    applyLocal(Object.values(state.items),null);
    completeApply(); onData();
  }
  // A listening card starts without reviews, so its reviews cannot rebuild it. It exists as long as its reading card has
  // one; undoing that reading grade takes the mark away, and then the card goes.
  function unreviewedListening(key) {
    if (!key.endsWith(':l')) return null;
    const reading = `${key.slice(0, -1)}r`, row = state.items[itemKey({ kind:'card', item_id:reading })];
    if (!row || row.deleted) return null;
    let at = rebuildCardResult(reading, state.logs, options()).birthAt;
    if (at === null && row.value?.[8]) at = Math.max(...Object.values(state.logs)
      .filter(log => log.card_key === reading && !log.deleted).map(log => Date.parse(log.reviewed_at)));
    return Number.isFinite(at) && at !== null ? toArray(newCard(nextDayStart(at, options().dayStart))) : null;
  }
  function ingest(remote, { replace = false } = {}) {
    adopt();
    if (remote.generation !== state.generation) throw new Error('dataset changed');
    const apply = new Map(), changedLogs = new Set(), conflicted = new Set();
    for (const incoming of remote.logs) {
      const old = state.logs[incoming.log_id], next = mergeLog(old, incoming);
      if (!old || old.deleted !== next.deleted) changedLogs.add(next.card_key);
      state.logs[next.log_id] = next;
      const pending = state.outbox[logSlot(next.log_id)];
      if (pending && next.deleted && !pending.row.deleted) queueLog(next);
    }
    for (const incoming of remote.items) {
      const id = itemKey(incoming), old = state.items[id], pending = state.outbox[itemSlot(incoming)];
      if (pending && !replace) {
        if (incoming.kind === 'card' && incoming.updated_at !== old?.updated_at && !equal(incoming.value, old?.value)) conflicted.add(incoming.item_id);
        if (incoming.kind === 'daily' && !incoming.deleted && !old.deleted) {
          const value = mergeDaily(incoming.value, old.value);
          if (!equal(value, old.value)) {
            const row = { ...old, value }; queueItem(row); apply.set(id, row);
          }
        }
        continue; // An unsent edit gets its server timestamp when it is accepted.
      }
      if (old?.updated_at && incoming.updated_at < old.updated_at) continue;
      state.items[id] = clone(incoming);
      if (!old || old.deleted !== incoming.deleted || !equal(old.value, incoming.value)) apply.set(id, incoming);
    }
    // Apply incoming deck options before replaying a conflict with the current options.
    const settings = [...apply.values()].filter(r => r.kind === 'setting');
    if (settings.length) { state.pendingApply = true; save();
      applyLocal(settings,null);
    }
    const heads = headsIndex(state.logs);
    // The other device's reviews can arrive before its cards: rebuild such a card from them instead of showing it as new.
    if (!replace) for (const key of changedLogs) {
      const id = itemKey({ kind:'card', item_id:key });
      if (heads.has(key) && !state.items[id]) state.items[id] = { kind:'card', item_id:key, value:null, heads:[], deleted:false, updated_at:null };
    }
    if (!replace) for (const row of Object.values(state.items)) if (row.kind === 'card' &&
      (conflicted.has(row.item_id) || !equal(row.heads ?? [], heads.get(row.item_id) ?? []))) {
      const rebuilt = rebuildCardResult(row.item_id, state.logs, options(), !!row.value?.[8], listening(row.item_id.split(':')[1]));
      const { birthAt } = rebuilt, value = rebuilt.value ?? unreviewedListening(row.item_id);
      const next = { ...row, value: value ?? row.value, deleted: value === null, heads: logHeads(state.logs, row.item_id) };
      queueItem(next); apply.set(itemKey(next), next);
      // A merged history can cross D83's birth threshold even if neither offline branch did.
      const listenKey = row.item_id.slice(0,-1)+'l';
      if (row.item_id.endsWith(':r') && !row.value?.[8] && value?.[8] && birthAt !== null &&
        (!state.items[itemKey({kind:'card',item_id:listenKey})] || state.items[itemKey({kind:'card',item_id:listenKey})].deleted)) {
        const born = { kind:'card', item_id:listenKey, value:toArray(newCard(nextDayStart(birthAt,options().dayStart))),
          heads:logHeads(state.logs,listenKey), deleted:false, updated_at:null };
        queueItem(born); apply.set(itemKey(born),born);
      }
    }
    // Daily maxima also apply when a remote-only row replaces a previously synced daily snapshot.
    for (const incoming of remote.items.filter(r => r.kind === 'daily' && !r.deleted)) {
      const localRow = local.readItems('kb_srs_day').find(r => r.item_id === incoming.item_id);
      const current = state.items[itemKey(incoming)];
      if (localRow && !current.deleted) {
        const value = mergeDaily(localRow.value, current.value);
        if (!equal(value, current.value)) { const next = { ...current, value }; queueItem(next); apply.set(itemKey(next), next); }
      }
    }
    // A settings-only change can make an already-cached day current. Its row
    // may be behind the cursor, so materialize it using the new stored settings.
    const today = state.items[itemKey({ kind:'daily', item_id:local.studyDay() })];
    if (today && !today.deleted) {
      const current = local.readItems('kb_srs_day').find(r => r.item_id === today.item_id);
      const value = current ? mergeDaily(current.value, today.value) : today.value;
      let next = today;
      if (!equal(value, today.value)) { next = { ...today, value }; queueItem(next); }
      if (!current || !equal(current.value, value)) apply.set(itemKey(next), next);
    }
    const changed = apply.size || changedLogs.size;
    if (changed) {
      state.pendingApply = true; save();
      applyLocal([...apply.values()], changedLogs.size ? state.logs : null);
    }
    state.cursors.items = cursorAfter(state.cursors.items, remote.items);
    state.cursors.logs = cursorAfter(state.cursors.logs, remote.logs);
    completeApply();
    if (changed) onData();
  }
  async function push(type, urgent = false) {
    adopt();
    const version = epoch, prefix = type === 'logs' ? 'l:' : 'i:';
    let batch = Object.entries(state.outbox).filter(([key]) => key.startsWith(prefix)).slice(0, 500);
    if (urgent) {
      let bytes = 0; batch = batch.filter(([,entry],index) => { bytes += new TextEncoder().encode(JSON.stringify(entry.row)).length; return index === 0 || bytes < 32000; });
    }
    if (!batch.length) return false;
    const sent = batch.map(([, entry]) => clone(entry.row));
    const accepted = type === 'logs' ? await backend.pushLogs(user.id, sent, state.generation) : await backend.pushItems(user.id, sent, state.generation);
    guard(version); adopt();
    // Only acknowledge the precise revision that was sent. New local edits remain queued.
    for (const [key, entry] of batch) {
      const ack = accepted.find(r => type === 'logs' ? r.log_id === entry.row.log_id : itemKey(r) === itemKey(entry.row));
      if (!ack || (type === 'logs' && entry.row.deleted && !ack.deleted)) throw new Error('incomplete server acknowledgement');
      if (state.outbox[key]?.seq === entry.seq) {
        delete state.outbox[key];
        if (type === 'logs') state.logs[ack.log_id] = { ...state.logs[ack.log_id], ...ack };
        else state.items[itemKey(ack)] = { ...state.items[itemKey(ack)], ...ack };
      }
    }
    save(); return true;
  }
  async function checkGeneration() {
    const version = epoch, generation = await backend.generation(user.id); guard(version); adopt();
    // Existing Stage 4 baselines belong to the initial generation, before any import.
    if (!state.generation) state.generation = INITIAL_GENERATION;
    if (state.generation === generation) return;
    const remote = await fetchRows(true); guard(version);
    const next = fresh(); next.owner = user.id; next.previousOwner = state.previousOwner;
    next.generation = remote.generation; next.initialized = true; next.lastSync = state.lastSync;
    next.items = Object.fromEntries(remote.items.map(r => [itemKey(r),clone(r)]));
    next.logs = Object.fromEntries(remote.logs.map(r => [r.log_id,clone(r)]));
    // Keep each displaced copy, including unsent reviews. If it cannot be saved and
    // verified, this device keeps its records and stays fenced off from the server.
    const current = records(storage);
    const owner = copyOwner();
    await vault.add({ reason:'other-device', tag:`generation:${state.generation}`, values:completeCopy(), owner }); guard(version);
    // Stage the codec away from physical storage. Preserve the opaque local archive.
    const staged = serverRecords(remote.items,next.logs);
    next.observed = Object.fromEntries(createLocal(staged,now).items().map(r =>
      [itemKey(r),{source:local.sourceKey(r),value:JSON.stringify(r.value)}]));
    await commitRecords(staged.snapshot(), [[STATE_KEY,JSON.stringify(pack(next))]], { storage, vault, expected:current, uuid });
    state = next; savedText = stored();
    await prune();
    emit({}); onData({replace:true});
  }
  async function run(urgent = false) {
    const version = epoch;
    if (unsafe()) return;
    if (!online()) { emit({ state: Object.keys(state.outbox).length || state.importJob ? 'offline' : 'synced' }); schedule(5000); return; }
    emit({ state: 'syncing' });
    debug('sync-start',urgent?'urgent':'sync');
    try {
      const allowed = urgent ? member : await backend.member(user.id); guard(version); adopt();
      if (!allowed) { active = false; member = false; emit({ state: 'not-member' }); return; }
      if (state.importJob) {
        const job = state.importJob;
        const current = await backend.generation(user.id); guard(version);
        if (current === job.expected || current === job.token) {
          // The rows are not stored twice: the sync history already holds the whole dataset.
          const generation = await backend.replaceDataset(user.id,job.expected,job.token,
            Object.values(state.items),Object.values(state.logs)); guard(version); adopt();
          if (generation !== job.token) throw new Error('replacement not acknowledged');
          state.generation = generation; state.importJob = null; save();
        } else {
          // A later import won while this client was awaiting an acknowledgement.
          // checkGeneration retains this displaced copy before adopting that import.
          state.importJob = null;
        }
      }
      await checkGeneration();
      repairLocal();
      if (state.replacement?.direction === 'server') {
        reloadOtherTabs(); local.replace(Object.values(state.items), state.logs);
        state.replacement = null; state.initialized = true; observeLocal(); save(); onData();
      }
      // Pull before pushing; then logs before cards; pull again to detect concurrent/offline histories.
      if (!urgent && !state.replacement) ingest(await fetchRows());
      while (await push('logs', urgent)) { /* <=500 rows per request */ }
      if (!urgent && !state.replacement) ingest(await fetchRows());
      while (await push('items', urgent)) { /* <=500 rows per request */ }
      if (state.replacement) { state.replacement = null; state.initialized = true; save(); }
      ingest(await fetchRows());
      state.lastSync = new Date(now()).toISOString(); save(); retry = 0;
      emit({ state: Object.keys(state.outbox).length ? 'pending' : 'synced', choice: null });
      if (Object.keys(state.outbox).length) schedule();
    } catch {
      if (version !== epoch || stopped) return;
      emit({ state: online() ? 'error' : 'offline' });
      schedule(Math.min(300000, 2000 * 2 ** Math.min(retry++, 8)));
    } finally { debug('sync-end',urgent?'urgent':'sync'); }
  }
  function syncNow(urgent = false) {
    cancelTimer();
    if (!active || !user || !member || stopped || importing) return Promise.resolve(status);
    if (running) return running;
    running = run(urgent).finally(() => { running = null; });
    return running;
  }
  async function prepareChoice() {
    const remote = await fetchRows(true);
    const items = local.items(), logs = local.logs();
    const action = firstAction({ local: hasData(items, logs), remote: hasData(remote.items, remote.logs),
      switched: !!(state.owner || state.previousOwner) && (state.owner || state.previousOwner) !== user.id });
    if (action === 'choose') emit({ state: 'choice', choice: {
      local: summary(items, logs), server: summary(remote.items, remote.logs) } });
    else await choose(action === 'empty' ? 'local' : action, { automatic: true });
  }
  async function choose(direction, { automatic = false } = {}) {
    if (importing || !user || !member || stopped || !['local', 'server'].includes(direction)) return;
    if (running) await running;
    active = false; const version = epoch;
    try {
      // Refresh both sides at the moment of the explicit choice; cancellation never writes remotely.
      const remote = await fetchRows(true); guard(version);
      if (automatic) {
        const items = local.items(), logs = local.logs();
        const action = firstAction({ local:hasData(items,logs), remote:hasData(remote.items,remote.logs),
          switched:!!(state.owner || state.previousOwner) && (state.owner || state.previousOwner) !== user.id });
        if (action === 'choose') {
          emit({ state:'choice', choice:{ local:summary(items,logs), server:summary(remote.items,remote.logs) } });
          return;
        }
        direction = action === 'empty' ? 'local' : action;
      }
      // D102: whichever side is about to be replaced is copied first.
      if (direction === 'server' && hasData(local.items(), local.logs()))
        await vault.add({ reason:'choose-server', values:completeCopy(), owner:copyOwner() });
      if (direction === 'local' && hasData(remote.items, remote.logs)) {
        const logs = Object.fromEntries(remote.logs.map(r => [r.log_id, clone(r)]));
        await vault.add({ reason:'choose-local', values:serverRecords(remote.items, logs).snapshot(), owner:user.id });
      }
      guard(version);
      const uid = user.id, previousOwner = state.owner || state.previousOwner;
      const items = direction === 'local' ? local.items() : remote.items;
      const logs = direction === 'local' ? local.logs() : remote.logs;
      state = fresh(); state.owner = uid; state.previousOwner = previousOwner; state.generation = remote.generation;
      if (direction === 'local') {
        for (const row of remote.items) queueItem({ ...row, deleted: true });
        for (const row of remote.logs) queueLog({ ...row, deleted: true });
        for (const row of logs) queueLog({ ...clone(row), log_id: uuid(), updated_at: null });
        for (const row of items) queueItem({ ...clone(row), updated_at: null,
          ...(row.kind === 'card' ? { heads: logHeads(state.logs, row.item_id) } : {}) });
      } else {
        state.items = Object.fromEntries(items.map(r => [itemKey(r), clone(r)]));
        state.logs = Object.fromEntries(logs.map(r => [r.log_id, clone(r)]));
      }
      if (direction === 'local') observeLocal();
      state.replacement = { direction }; save();
      if (direction === 'server') {
        reloadOtherTabs(); local.replace(Object.values(state.items), state.logs); state.replacement = null;
        state.initialized = true; observeLocal(); save(); onData();
      }
      active = true; emit({ state: 'syncing', choice: null }); await syncNow();
      if (settled()) await prune();
    } catch { if (version === epoch) emit({ state: 'error' }); }
  }
  // Everything, including reviews only the server or the sync history still has.
  const exportRecords = () => completeCopy();
  async function syncBeforeImport() {
    if (!online()) throw new BackupError('online');
    if (status.state === 'choice') throw new BackupError('choice');
    if (!member || !active) await connect(user);
    if (status.state === 'choice') throw new BackupError('choice');
    if (status.state === 'not-member') return false;
    if (!member || !active) throw new BackupError('unsynced');
    for (let i = 0; i < 3; i++) {
      await syncNow();
      if (status.state === 'synced' && !state.importJob && !Object.keys(state.outbox).length) return true;
    }
    throw new BackupError('unsynced');
  }
  // Common to everything that erases records: one at a time, sync first when signed
  // in (D97), and hand `change` a complete copy of what is about to be erased.
  async function withRecordsHeld(change) {
    if (preparing || importing || stopped || storage.stale?.()) throw new BackupError('busy');
    // D125: records this device could not store yet would be missing from the copy made before the change.
    if (storage.saveAgain?.() === false) throw new BackupError('storage');
    preparing = true;
    const broken = interrupted(storage);
    try {
      // Right after a page load the session may still be restoring.
      await started;
      if (connecting) await connecting;
      if (running) await running;
      // After an unrepairable interruption, only this device is changed.
      const signed = !!user && !broken && status.state !== 'not-member' && await syncBeforeImport();
      const wasActive = active, version = epoch, uid = user?.id;
      importing = true; cancelTimer();
      try {
        const current = records(storage);
        let remote = null;
        if (signed) {
          try { remote = await fetchRows(true); } catch { throw new BackupError('unsynced'); }
          if (remote.generation !== state.generation) throw new BackupError('unsynced');
        }
        const copy = completeRecords(current, missingLogs(remote?.logs));
        // A repeated sign-out callback may bump the epoch; only another account invalidates a signed-out change.
        const unchanged = () => !stopped && user?.id === uid && (!signed || version === epoch);
        await change({ signed, broken, remote, current, copy, unchanged });
      } catch (error) { if (version === epoch) active = wasActive; throw error; }
    } finally { preparing = false; importing = false; if(active && Object.keys(state.outbox).length)schedule(); }
  }
  // H3: the size localStorage would have after writing `values` and `extra`.
  function fits(values, extra) {
    const after = storage.snapshot();
    for (const [key, text] of planRecords(values, extra, storage)) if (text === null) delete after[key]; else after[key] = text;
    return Object.entries(after).reduce((n, [key, text]) => n + key.length + text.length, 0) <= capacity;
  }
  // `copy` is the id of the safety copy being restored.
  async function importRecords(values, beforeReplace = async () => {}, { trusted = false, copy: restoring = null } = {}) {
    const unreadable = validateValues(values, { lenient: trusted });
    held = restoring;
    let importedGeneration = null, broken = false;
    await withRecordsHeld(async ({ signed, remote, current, copy, unchanged, broken: interruptedBefore }) => {
      broken = interruptedBefore;
      // The account may have changed since the copy was picked.
      if (restoring) try { await vault.get(restoring, viewer()); } catch { throw new BackupError('safety_read'); }
      const next = fresh();
      if (signed) {
        const token = importedGeneration = uuid(), decoded = createLocal(rawStore(values),now);
        next.owner = user.id; next.previousOwner = state.previousOwner;
        next.generation = token; next.initialized = true;
        for (const row of decoded.logs()) {
          const log = {...clone(row),log_id:uuid(),updated_at:null}; next.logs[log.log_id] = log;
        }
        const heads = headsIndex(next.logs);
        for (const row of decoded.items()) {
          const item = {...clone(row),updated_at:null,
            ...(row.kind === 'card' ? {heads:heads.get(row.item_id) ?? []} : {})};
          next.items[itemKey(item)] = item;
        }
        next.observed = Object.fromEntries(decoded.items().map(r =>
          [itemKey(r),{source:local.sourceKey(r),value:JSON.stringify(r.value)}]));
        next.importJob = {expected:remote.generation,token};
      }
      const extra = [[STATE_KEY,signed ? JSON.stringify(pack(next)) : null]];
      // H3: refuse before anything changes; a failed write later would only say "not saved".
      if (!fits(values, extra)) throw new BackupError('large');
      const owner = copyOwner();
      // The file itself is kept too when some of it cannot be read or synced.
      if (Object.values(unreadable).some(Boolean)) await vault.add({ reason:'file', values, owner });
      // B1: a browser cannot prove that a download was saved. This verified copy does not depend on it.
      await vault.add({ reason:'import', values:copy, owner });
      await beforeReplace(copy);
      if (!unchanged()) throw new BackupError('busy');
      // Data + ownership + durable replace intent are journaled as one replacement.
      await commitRecords(values, extra, { storage, vault, expected:current, uuid });
      state = next; savedText = stored(); active = signed; status = { ...status, interrupted:false };
      emit({state:signed?'syncing':user?status.state:'signed-out',choice:null}); onData({replace:true});
    });
    if (active) await syncNow();
    else if (broken && user) await connect(user);
    else if (!user) emit({state:'signed-out',choice:null});
    const superseded = !!importedGeneration && state.generation !== importedGeneration;
    if (settled() && !superseded) await prune();
    held = null;
    return {...status, unreadable, replacementPending:!!state.importJob, importSuperseded:superseded};
  }
  // D104/H2: `write` erases the records. Its writes, together with the sync deletions
  // they cause, are staged and then committed as one journaled replacement, so a page
  // kill leaves the complete old or the complete new state. `done` redraws the page.
  async function resetRecords(write, done = () => {}) {
    await withRecordsHeld(async ({ current, copy, unchanged }) => {
      await vault.add({ reason:'reset', values:copy, owner:copyOwner() });
      if (!unchanged() || canonical(records(storage)) !== canonical(current)) throw new BackupError('busy');
      const before = clone(state), shown = status.state;
      let entries, after;
      try { entries = storage.stage(write); }
      finally { after = state; state = before; savedText = stored(); resetStoreCache(); }
      const values = { ...current }, extra = [];
      for (const [key, text] of entries) {
        if (!backupKey(key)) extra.push([key, text]);
        else if (text === null) delete values[key]; else values[key] = text;
      }
      try { await commitRecords(values, extra, { storage, vault, expected:current, uuid }); }
      catch (error) { emit({ state:shown }); throw error; }
      state = after; savedText = stored(); status = { ...status, interrupted:false };
      done();
    });
    if (active) await syncNow();
    if (settled()) await prune();
  }
  async function connect(nextUser) {
    if (stopped) return;
    if (user?.id === nextUser?.id && (active || status.state === 'choice' || status.state === 'not-member')) {
      user = nextUser; emit({}); return;
    }
    const version = ++epoch; cancelTimer(); active = false; member = false; user = nextUser; adopt();
    if (interrupted(storage)) { emit({ state: user ? 'error' : 'signed-out', interrupted: true }); return; }
    if (!user) {
      if (state.owner) { state.previousOwner = state.owner; state.owner = null; save(); }
      emit({ state: 'signed-out', choice: null }); return;
    }
    emit({ state: 'syncing', choice: null });
    try {
      // Sign-out unowns the physical copy but retains its completed baseline.
      // lastSync also recognizes pre-fix metadata that cleared initialized.
      if (!state.owner && state.previousOwner === user.id &&
        (state.initialized || state.replacement || state.lastSync)) {
        state.owner = user.id;
        if (!state.replacement) state.initialized = true;
        save();
      }
      if (state.owner === user.id && (state.initialized || state.replacement)) {
        // A cached membership permits durable local capture while offline; every online run rechecks RLS membership.
        member = true; active = true;
        if (!state.replacement) {
          if (state.pendingApply) local.prepareLogs(state.logs);
          scan(); repairLocal();
        } else if (state.replacement.direction === 'local') scan(); // reviews made before this load reached the sync
        await syncNow(); return;
      }
      const allowed = await backend.member(user.id); guard(version); member = allowed;
      if (!member) { emit({ state: 'not-member' }); return; }
      await backend.ensureProfile(user.id); guard(version);
      if (state.owner === user.id && (state.initialized || state.replacement)) {
        active = true;
        if (state.replacement?.direction !== 'server') scan();
        await syncNow();
      } else await prepareChoice();
    } catch { if (version === epoch) emit({ state: online() ? 'error' : 'offline' }); }
  }
  const start = () => started = begin();
  async function begin() {
    if (interrupted(storage)) {
      const result = await recoverRecords({ storage, vault });
      if (result === 'blocked') status = { ...status, interrupted: true };
      else { state = load(); savedText = stored(); onData({ replace: true }); }
    }
    pruneOff = local.protectPruning?.(key => {
      // Also when signed out: otherwise the next sign-in would take the missing month for a deletion.
      adopt();
      const affected = Object.values(state.logs).filter(r => r.local?.key === key);
      if (!affected.length) return true;
      const previous = affected.map(r => [r, r.local, r.pruned]);
      for (const row of affected) { row.pruned = true; row.local = null; }
      try { save(); return true; } catch {
        for (const [row, old, pruned] of previous) { row.local = old; row.pruned = pruned; }
        return false;
      }
    });
    unsubscribe = local.subscribe((key, flags) => {
      try { capture(key, flags); } catch { emit({ state: 'error' }); schedule(5000); }
    });
    if (!backend) return emit({ state: 'signed-out' });
    authOff = backend.onAuth(next => {
      // Supabase auth callbacks must not await another auth call while its lock is held.
      timers.setTimeout(() => { connecting = connect(next); }, 0);
    });
    try { await connect(await backend.session()); } catch { emit({ state: 'error' }); }
    return status;
  }
  return {
    start, status: () => status,
    subscribe(fn) { listeners.add(fn); fn(status); return () => listeners.delete(fn); },
    async signIn() {
      try { if (!backend) throw new Error('not configured'); await backend.signIn(); }
      catch { emit({ state: 'error' }); }
    },
    async signOut() {
      ++epoch; active = false; member = false; cancelTimer(); adopt();
      state.previousOwner = state.owner || state.previousOwner; state.owner = null;
      save(); user = null; emit({ state: 'signed-out', choice: null });
      try { await backend?.signOut(); } catch { emit({ state: 'error' }); }
    },
    syncNow: async ({ urgent = false } = {}) => {
      if (connecting) await connecting;
      if (user && !active && !status.choice && status.state !== 'not-member') await connect(user);
      return syncNow(urgent);
    },
    choose, importRecords, resetRecords, exportRecords,
    // Each account, and signed-out use, sees only its own copies (H1).
    safety: { list: () => vault.list(viewer()), get: id => vault.get(id, viewer()), remove: id => vault.remove(id, viewer()),
      hold: id => { held = id; } },
    cancelChoice() { emit({ state: 'choice' }); },
    stop() { stopped = true; ++epoch; active = false; cancelTimer(); unsubscribe?.(); pruneOff?.(); authOff?.(); listeners.clear(); },
  };
}
