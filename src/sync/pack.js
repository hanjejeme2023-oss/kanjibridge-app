// D101: stored form of the sync metadata. Each synced review is one short tuple
// instead of a ~300-character object, and values that can be derived are not repeated.
// The in-memory shape is unchanged. Small histories keep the previous plain form.
import { equal, headsIndex } from './merge.js';

export const PACK_ABOVE = 1000;
const logKeyOf = at => `kb_revlog_${at.slice(0,7)}`;
const iso = ms => Number.isFinite(new Date(ms).getTime()) ? new Date(ms).toISOString() : null;
const short = id => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id) ? id.replaceAll('-', '') : id;
const long = id => /^[0-9a-f]{32}$/.test(id) ? id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5') : id;
const without = (object, ...keys) => Object.fromEntries(Object.entries(object).filter(([k]) => !keys.includes(k)));

export function pack(state) {
  const entries = Object.entries(state.logs);
  if (entries.length <= PACK_ABOVE) return state;
  const cards = [], cardIndex = new Map(), outbox = {};
  const logs = entries.map(([id, log]) => {
    if (!cardIndex.has(log.card_key)) cardIndex.set(log.card_key, cards.push(log.card_key) - 1);
    const at = Date.parse(log.reviewed_at) === log.payload[0] ? 0 : log.reviewed_at;
    let local = 0;
    if (log.local) {
      const { key, row } = log.local;
      if (key !== logKeyOf(log.reviewed_at) || row.length !== log.payload.length ||
        row.some((v,i) => i > 1 && v !== log.payload[i])) local = log.local;
      else local = row[0] === log.payload[0] && row[1] === log.payload[1] ? 1 : [row[0], row[1]];
    }
    // updated_at is not kept for reviews: they are immutable and a tombstone wins regardless of clocks.
    const flags = (log.deleted ? 1 : 0) | (log.pruned ? 2 : 0) | (log.pendingLocal ? 4 : 0);
    const seq = state.outbox[`l:${id}`]?.seq ?? 0;
    const tuple = [short(id), cardIndex.get(log.card_key), log.payload, local, flags, seq, at];
    while (tuple.length > 3 && !tuple.at(-1)) tuple.pop();
    return tuple;
  });
  for (const [slot, entry] of Object.entries(state.outbox)) {
    if (slot.startsWith('l:') && Object.hasOwn(state.logs, slot.slice(2))) continue;
    const item = slot.startsWith('i:') ? state.items[slot.slice(2)] : null;
    outbox[slot] = item && equal(entry.row, item) ? { seq: entry.seq } : entry;
  }
  const heads = headsIndex(state.logs), items = {};
  for (const [key, row] of Object.entries(state.items)) {
    const next = without(row, 'user_id');
    if (row.kind === 'card' && row.heads && equal(row.heads, heads.get(row.item_id) ?? [])) next.heads = 1;
    items[key] = next;
  }
  const observed = {};
  for (const [key, seen] of Object.entries(state.observed)) observed[key] =
    state.items[key] && seen.value === JSON.stringify(state.items[key].value) ? { source: seen.source } : seen;
  return { ...state, v: 2, cards, logs, outbox, items, observed };
}

export function unpack(stored) {
  if (stored?.v !== 2) return stored;
  try {
    const logs = {}, queued = [];
    for (const [id, card, payload, local = 0, flags = 0, seq = 0, at = 0] of stored.logs) {
      const reviewed_at = at || iso(payload[0]), log_id = long(id);
      const log = { log_id, card_key: stored.cards[card], reviewed_at, payload, updated_at: null, deleted: !!(flags & 1) };
      if (local === 1) log.local = { key: logKeyOf(reviewed_at), row: payload.slice() };
      else if (Array.isArray(local)) { const row = payload.slice(); [row[0], row[1]] = local; log.local = { key: logKeyOf(reviewed_at), row }; }
      else log.local = local || null;
      if (flags & 2) log.pruned = true;
      if (flags & 4) log.pendingLocal = true;
      logs[log_id] = log;
      if (seq) queued.push([`l:${log_id}`, { seq, row: structuredClone(log) }]);
    }
    const heads = headsIndex(logs), items = {};
    for (const [key, row] of Object.entries(stored.items))
      items[key] = row.heads === 1 ? { ...row, heads: heads.get(row.item_id) ?? [] } : row;
    for (const [slot, entry] of Object.entries(stored.outbox))
      queued.push([slot, entry.row ? entry : { seq: entry.seq, row: structuredClone(items[slot.slice(2)]) }]);
    const observed = {};
    for (const [key, seen] of Object.entries(stored.observed ?? {}))
      observed[key] = 'value' in seen ? seen : { source: seen.source, value: JSON.stringify(items[key].value) };
    const { cards, ...rest } = stored;
    return { ...rest, v: 1, logs, items, observed, outbox: Object.fromEntries(queued.sort((a,b) => a[1].seq - b[1].seq)) };
  } catch { return null; }
}
