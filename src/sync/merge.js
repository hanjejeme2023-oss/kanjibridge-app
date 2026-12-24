import { replayCard } from '../srs/replay.js';
import { toArray } from '../app/srs/store.js';

export const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
export const itemKey = r => JSON.stringify([r.kind, r.item_id]);
export const firstAction = ({ local, remote, switched }) => switched || (local && remote) ? 'choose'
  : local ? 'local' : remote ? 'server' : 'empty';
export const union = (a = [], b = []) => [...new Set([...a, ...b])].sort();
export function mergeLog(a, b) {
  if (!a) return b;
  // Payload is immutable on the backend. A tombstone wins irrespective of clocks.
  return { ...a, deleted: a.deleted || b.deleted,
    updated_at: [a.updated_at, b.updated_at].filter(Boolean).sort().at(-1) };
}
export function mergeDaily(a, b) {
  if (!a || a.day !== b.day) return b;
  const out = { ...b };
  for (const lang of ['zh', 'vi']) {
    const x = a[lang] ?? {}, y = b[lang] ?? {};
    // Union introduced IDs and take maxima; never grant additional places by summing extras.
    out[lang] = { ...y, new: union(x.new, y.new), extra: Math.max(x.extra || 0, y.extra || 0),
      base: Math.max(x.base || 0, y.base || 0) };
  }
  const x = a.ff ?? {}, y = b.ff ?? {};
  out.ff = { ...y, batches: Math.max(x.batches || 0, y.batches || 0),
    items: union(x.items, y.items), new: union(x.new, y.new) };
  return out;
}
export const logHeads = (logs, key) => Object.values(logs).filter(r => r.card_key === key && !r.deleted)
  .map(r => r.log_id).sort();
// logHeads for every card in one pass; needed once histories reach tens of thousands.
export function headsIndex(logs) {
  const out = new Map();
  for (const log of Object.values(logs)) if (!log.deleted) {
    if (!out.has(log.card_key)) out.set(log.card_key, []);
    out.get(log.card_key).push(log.log_id);
  }
  for (const ids of out.values()) ids.sort();
  return out;
}
export function rebuildCardResult(key, logs, options, born = false, listening = true) {
  const reviews = Object.values(logs).filter(r => r.card_key === key).map(r => ({
    id: r.log_id, at: Date.parse(r.reviewed_at), rating: r.payload[2], deleted: r.deleted,
  }));
  const { card, birthAt } = replayCard(key, reviews, options);
  return { value: card ? toArray(card, born || (birthAt !== null && listening)) : null, birthAt };
}
export const cursorAfter = (cursor, rows) => rows.reduce((last, r) => !last || r.updated_at > last ? r.updated_at : last, cursor);

export const rebuildCard = (...args) => rebuildCardResult(...args).value;
