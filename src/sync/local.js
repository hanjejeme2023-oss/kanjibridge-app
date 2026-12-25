// Appendix A codec. Backend rows never contain a device-local key index as identity.
import { S } from '../app/storage.js';
import { parseKey, readCardArray, resetStoreCache } from '../app/srs/store.js';
import { dayKey } from '../app/srs/day.js';
import { defaults, validDeck } from '../app/srs/config.js';

export const MAPS = { kb_rules: 'rule', kb_ruletest: 'rule_test', kb_glyphquiz: 'glyph_quiz',
  kb_ffcard: 'ff', kb_glyph: 'glyph_legacy' };
export const SETS = { kb_srs_known: 'known', kb_custom: 'custom', kb_unknown: 'unknown', kb_read: 'read' };
export const SETTINGS = { kb_srs_cfg: 'srs_cfg', kb_target: 'target', kb_mute: 'mute',
  kb_auto: 'auto', kb_ex_open: 'ex_open', kb_pairs_dir: 'pairs_dir' };
const REVERSE = Object.fromEntries([...Object.entries(MAPS), ...Object.entries(SETS)].map(([k,v]) => [v,k]));
const object = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
export const syncedKey = key => key in MAPS || key in SETS || key in SETTINGS ||
  ['kb_fsrs_zh', 'kb_fsrs_vi', 'kb_srs_day'].includes(key);
export const logKey = key => /^kb_revlog_\d{4}-\d{2}$/.test(key);
export const fingerprint = (key, row) => JSON.stringify([key, row]);
function must(ok) { if (!ok) throw new Error('local storage unavailable'); }

export function createLocal(storage = S, now = Date.now) {
  // Read this device's persisted settings, never a stale UI/global day boundary.
  function studyDay() {
    const deck = storage.get('kb_srs_cfg', null)?.deck;
    return dayKey(now(), validDeck(deck) ? deck.dayStart : defaults.dayStart);
  }
  function writeItems(items) {
    // Server/key order is arbitrary; settings are dependencies of daily rows.
    for (const row of items.filter(r => r.kind === 'setting')) writeItem(row);
    for (const row of items.filter(r => r.kind !== 'setting')) writeItem(row);
  }
  function readItems(key) {
    const value = storage.get(key, null);
    if (value === null) return [];
    const row = (kind, item_id, value) => ({ kind, item_id, value, deleted: false });
    if (key.startsWith('kb_fsrs_')) {
      const lang = key.slice(-2);
      return Object.entries(object(value)).flatMap(([id, v]) => {
        const i = id.lastIndexOf(':'), k = `${id.slice(0,i)}:${lang}:${id.slice(i+1)}`;
        return parseKey(k) && readCardArray(v) ? [row('card', k, v)] : [];
      });
    }
    if (key in MAPS) return Object.entries(object(value)).map(([id,v]) => row(MAPS[key], id, v));
    if (key in SETS) return (Array.isArray(value) ? [...new Set(value)] : []).filter(v => typeof v === 'string')
      .map(id => row(SETS[key], id, true));
    if (key in SETTINGS) return [row('setting', SETTINGS[key], value)];
    if (key === 'kb_srs_day' && typeof value.day === 'string') return [row('daily', value.day, value)];
    return [];
  }
  function sourceKey(row) {
    if (row.kind === 'card') return `kb_fsrs_${parseKey(row.item_id)?.lang}`;
    if (row.kind === 'setting') return Object.keys(SETTINGS).find(k => SETTINGS[k] === row.item_id);
    if (row.kind === 'daily') return 'kb_srs_day';
    return REVERSE[row.kind];
  }
  function writeItem(row) {
    const key = sourceKey(row);
    if (!key) return;
    if (row.kind === 'card') {
      const k = parseKey(row.item_id); if (!k) return;
      const value = { ...object(storage.get(key, {})) }, id = `${k.wordId}:${k.type}`;
      if (row.deleted) delete value[id]; else value[id] = row.value;
      must(storage.set(key, value));
    } else if (key in MAPS) {
      const value = { ...object(storage.get(key, {})) };
      if (row.deleted) delete value[row.item_id]; else value[row.item_id] = row.value;
      must(storage.set(key, value));
    } else if (key in SETS) {
      const value = new Set(Array.isArray(storage.get(key, [])) ? storage.get(key, []) : []);
      if (row.deleted) value.delete(row.item_id); else value.add(row.item_id);
      must(storage.set(key, [...value]));
    } else if (row.kind === 'daily') {
      if (row.item_id === studyDay()) {
        if (row.deleted) must(storage.remove(key)); else must(storage.set(key, row.value));
      }
    } else if (row.deleted) must(storage.remove(key)); else must(storage.set(key, row.value));
  }
  function readLogs(key) {
    const indices = storage.get('kb_revkeys', []), rows = storage.get(key, []);
    return (Array.isArray(rows) ? rows : []).flatMap(row => {
      const card_key = indices?.[row?.[1]];
      return Array.isArray(row) && row.length === 8 && row.every(Number.isInteger) && Number.isFinite(new Date(row[0]).getTime()) && parseKey(card_key)
        ? [{ card_key, payload: row, reviewed_at: new Date(row[0]).toISOString(),
          local: { key, row }, deleted: false }] : [];
    });
  }
  function writeLogs(logs, prepareOnly = false) {
    // Preserve every surviving local row verbatim so device-only undo snapshots remain valid.
    const keys = storage.get('kb_revkeys', []), indices = Array.isArray(keys) ? keys.slice() : [];
    const months = new Map(), used = new Map();
    const position = new Map();
    indices.forEach((k,i) => { if (!position.has(k)) position.set(k,i); });
    for (const log of Object.values(logs).filter(r => !r.deleted && !r.pruned).sort((a,b) => Number(!!b.local) - Number(!!a.local) || a.log_id.localeCompare(b.log_id, 'en'))) {
      const month = log.reviewed_at.slice(0,7), key = `kb_revlog_${month}`;
      if (!months.has(key)) { months.set(key, []); used.set(key, new Set()); }
      if (!position.has(log.card_key)) position.set(log.card_key, indices.push(log.card_key) - 1);
      let row = log.local?.row?.slice() ?? log.payload.slice();
      row[1] = position.get(log.card_key);
      // Independent devices may review at the identical millisecond. Keep both.
      const taken = used.get(key); let id = row[0];
      while (taken.has(id)) id++;
      if (new Date(id).toISOString().slice(0,7) !== month) {
        id = Date.parse(log.reviewed_at); while (taken.has(id)) id--;
      }
      row[0] = id; taken.add(id); months.get(key).push(row);
      if (!log.local) log.pendingLocal = true;
      log.local = { key, row };
    }
    if (prepareOnly) return;
    // Rows that cannot be read are not in the sync history; they stay on this device as they are (D100).
    for (const key of storage.keys().filter(logKey)) {
      const rows = storage.get(key, []), readable = new Set(readLogs(key).map(log => JSON.stringify(log.payload)));
      const odd = (Array.isArray(rows) ? rows : []).filter(row => !readable.has(JSON.stringify(row)));
      if (odd.length) months.set(key, [...(months.get(key) ?? []), ...odd]);
    }
    must(storage.set('kb_revkeys', indices));
    for (const key of storage.keys().filter(logKey)) if (!months.has(key)) must(storage.remove(key));
    for (const [key, rows] of months) must(storage.set(key, rows.sort((a,b) => (Number(a?.[0]) || 0) - (Number(b?.[0]) || 0))));
    for (const log of Object.values(logs)) if (!log.deleted && !log.pruned) log.pendingLocal = false;
  }
  return {
    storage, sourceKey, readItems, readLogs, studyDay,
    items: () => storage.keys().filter(syncedKey).flatMap(readItems),
    logs: () => storage.keys().filter(logKey).sort().flatMap(readLogs),
    prepareLogs: logs => writeLogs(logs,true),
    subscribe: fn => storage.subscribe(fn),
    protectPruning: fn => storage.protectPruning?.(fn),
    apply(items, logs) { storage.silence(() => {
      try {
        writeItems(items);
        if (logs) writeLogs(logs);
      } finally { resetStoreCache(); }
    }); },
    replace(items, logs) { storage.silence(() => {
      for (const key of storage.keys().filter(k => syncedKey(k) || logKey(k) || k === 'kb_revkeys' || k === 'kb_srs_undo'))
        must(storage.remove(key));
      writeItems(items);
      writeLogs(logs);
      must(storage.set('kb_sm2_version', 1));
      must(storage.set('kb_srs_meta', { v: 1, synced: true }));
      resetStoreCache();
    }); },
  };
}
