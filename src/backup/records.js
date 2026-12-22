// Backup v1 preserves exact raw values, including the opaque D87 archive.
import { S } from '../app/storage.js';
import { resetStoreCache, isCardArray, readCardArray, parseKey } from '../app/srs/store.js';
import packageInfo from '../../package.json' with { type: 'json' };
const appVersion = packageInfo.version;

export const FORMAT = 'kanjibridge-backup';
export const VERSION = 1;
// Written only by the unreleased first version of PR #10; still never exported.
export const RECOVERY_KEY = 'kb_backup_recovery';
export const BACKUP_KEYS = new Set([
  'kb_fsrs_zh','kb_fsrs_vi','kb_revkeys','kb_srs_known','kb_srs_day','kb_srs_cfg',
  'kb_srs_ui','kb_srs_meta','kb_sm2_version','kb_archive_fsrs','kb_fsrs_archive_version',
  'kb_custom','kb_unknown','kb_read','kb_rules','kb_ruletest','kb_glyphquiz','kb_ffcard',
  'kb_glyph','kb_srs','kb_newtoday','kb_target','kb_mute','kb_auto','kb_ex_open','kb_pairs_dir','kb_lang',
]);
export const backupKey = key => BACKUP_KEYS.has(key) || /^kb_revlog_\d{4}-(0[1-9]|1[0-2])$/.test(key);
export class BackupError extends Error {
  constructor(code) { super(code); this.code = code; }
}
const object = x => !!x && typeof x === 'object' && !Array.isArray(x);
export function records(storage = S) {
  return Object.fromEntries(Object.entries(storage.snapshot()).filter(([key]) => backupKey(key)));
}
// Canonical object order; raw storage strings are deliberately not parsed/re-serialized.
export function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (object(value)) return '{' + Object.keys(value).sort().map(k => JSON.stringify(k)+':'+canonical(value[k])).join(',') + '}';
  return JSON.stringify(value);
}
export async function digest(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return 'sha256:' + [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2,'0')).join('');
}
const checksum = body => digest(canonical(body));
// Counts for the confirmation and safety-copy list; unreadable data is not an error here.
export function summarize(values) {
  const parse = text => { try { return JSON.parse(text); } catch { return null; } };
  let cards = 0, reviews = 0;
  for (const [key, text] of Object.entries(values)) {
    if (key === 'kb_fsrs_zh' || key === 'kb_fsrs_vi') { const v = parse(text); if (object(v)) cards += Object.keys(v).length; }
    else if (key.startsWith('kb_revlog_')) { const v = parse(text); if (Array.isArray(v)) reviews += v.length; }
  }
  return { cards, reviews };
}
export async function createBackup(values = records(), now = new Date()) {
  const body = { format:FORMAT, version:VERSION, appVersion, createdAt:now.toISOString(), values };
  return { ...body, checksum:await checksum(body) };
}
export function filename(at = new Date()) {
  const pad = n => String(n).padStart(2,'0');
  return `kanjibridge-backup-${at.getFullYear()}${pad(at.getMonth()+1)}${pad(at.getDate())}-${pad(at.getHours())}${pad(at.getMinutes())}.json`;
}
// D100: an unreadable card or review row is counted and kept byte for byte; it never
// rejects the file. `lenient` (safety copies made by this app) also tolerates any
// other damaged value, because the device it was copied from was already using it.
export function validateValues(values, { lenient = false } = {}) {
  if (!object(values) || Object.entries(values).some(([k,v]) => !backupKey(k) || typeof v !== 'string')) throw new BackupError('invalid');
  const unreadable = { cards:0, reviews:0, other:0 };
  const reject = () => { if (!lenient) throw new BackupError('invalid'); unreadable.other++; };
  const parsed = {};
  for (const [k,v] of Object.entries(values)) {
    // The archive is opaque: malformed original FSRS data is preserved verbatim.
    if (k === 'kb_archive_fsrs') continue;
    try { parsed[k] = JSON.parse(v); } catch {
      if (/^kb_fsrs_(zh|vi)$/.test(k)) unreadable.cards++;
      else if (k.startsWith('kb_revlog_')) unreadable.reviews++;
      else reject();
    }
  }
  if (parsed.kb_sm2_version !== 1 || parsed.kb_fsrs_archive_version !== 1) throw new BackupError('version');
  for (const lang of ['zh','vi']) {
    const cards = parsed[`kb_fsrs_${lang}`];
    if (cards === undefined) continue;
    if (!object(cards)) unreadable.cards++;
    else unreadable.cards += Object.entries(cards).filter(([id,v]) =>
      !parseKey(`${id.slice(0,id.lastIndexOf(':'))}:${lang}:${id.slice(id.lastIndexOf(':')+1)}`) || !readCardArray(v)).length;
  }
  let keys = parsed.kb_revkeys ?? [];
  if (!Array.isArray(keys)) { unreadable.other++; keys = []; }
  for (const [k,v] of Object.entries(parsed).filter(([k]) => k.startsWith('kb_revlog_'))) {
    if (!Array.isArray(v)) { unreadable.reviews++; continue; }
    unreadable.reviews += v.filter(r => !Array.isArray(r) || r.length !== 8 || !r.every(Number.isSafeInteger) ||
      !parseKey(keys[r[1]]) || r[2] < 0 || r[2] > 4 || r[7] < 0 || r[7] > 2 ||
      !Number.isFinite(new Date(r[0]).getTime()) || new Date(r[0]).toISOString().slice(0,7) !== k.slice(10)).length;
  }
  for (const k of ['kb_srs_known','kb_custom','kb_unknown','kb_read']) if (parsed[k] !== undefined &&
    (!Array.isArray(parsed[k]) || parsed[k].some(v => typeof v !== 'string'))) reject();
  for (const k of ['kb_srs_cfg','kb_srs_day','kb_srs_ui','kb_srs_meta','kb_rules','kb_ruletest','kb_glyphquiz','kb_ffcard','kb_glyph','kb_srs','kb_newtoday'])
    if (parsed[k] !== undefined && !object(parsed[k])) reject();
  for (const k of ['kb_mute','kb_auto','kb_ex_open']) if (parsed[k] !== undefined && typeof parsed[k] !== 'boolean') reject();
  if (parsed.kb_target !== undefined && !['vi','zh','both'].includes(parsed.kb_target)) reject();
  return unreadable;
}
export async function readBackup(text) {
  let file;
  try { file = JSON.parse(text); } catch { throw new BackupError('invalid'); }
  if (!object(file) || file.format !== FORMAT) throw new BackupError('invalid');
  if (file.version !== VERSION) throw new BackupError('version');
  const { checksum:sum, ...body } = file;
  if (Object.keys(body).sort().join(',') !== 'appVersion,createdAt,format,values,version' ||
    typeof file.appVersion !== 'string' || typeof file.createdAt !== 'string' || !Number.isFinite(Date.parse(file.createdAt))) throw new BackupError('invalid');
  if (typeof sum !== 'string' || sum !== await checksum(body)) throw new BackupError('checksum');
  validateValues(file.values);
  return file.values;
}
// Removals first, then writes from the most shrinking to the most growing, so a
// replacement never needs more quota on the way than at the end.
export function planRecords(values, extra = [], storage = S) {
  const before = storage.snapshot();
  const entries = Object.keys(before).filter(k => backupKey(k) || k === 'kb_srs_undo').map(k => [k,null]);
  // Unique keys are essential for exact rollback in S.transact.
  const writes = new Map([...entries, ...Object.entries(values), ...extra]);
  const growth = ([k,v]) => v === null ? -Infinity : v.length - (before[k]?.length ?? -k.length);
  return [...writes].sort((a,b) => growth(a) === growth(b) ? 0 : growth(a) < growth(b) ? -1 : 1);
}
// No subscription fires before the entire verified transaction commits.
export function replaceRecords(values, extra = [], storage = S) {
  if (!storage.transact(planRecords(values, extra, storage))) throw new BackupError('storage');
  resetStoreCache();
}
// The device may have pruned old review months, or never received some reviews.
// Add them to a copy without rewriting any existing raw value that needs no change.
export function completeRecords(values, logs) {
  if (!logs.length) return values;
  const out = { ...values };
  const read = key => { try { const v = JSON.parse(out[key]); return Array.isArray(v) ? v : []; } catch { return []; } };
  const keys = read('kb_revkeys'), indices = new Map(keys.map((k,i) => [k,i])), months = new Map();
  for (const log of logs) {
    const key = `kb_revlog_${log.reviewed_at.slice(0,7)}`;
    if (!months.has(key)) { const rows = read(key); months.set(key, { rows, taken:new Set(rows.map(r => r?.[0])) }); }
    if (!indices.has(log.card_key)) indices.set(log.card_key, keys.push(log.card_key) - 1);
    const month = months.get(key), row = log.payload.slice();
    row[1] = indices.get(log.card_key);
    while (month.taken.has(row[0])) row[0]++;
    month.taken.add(row[0]); month.rows.push(row);
  }
  out.kb_revkeys = JSON.stringify(keys);
  for (const [key, { rows }] of months) out[key] = JSON.stringify(rows.sort((a,b) => a?.[0] - b?.[0]));
  return out;
}
// A temporary codec store; never reads browser data or emits local changes.
export function rawStore(values = {}) {
  const raw = new Map(Object.entries(values));
  return {
    snapshot:() => Object.fromEntries(raw), keys:() => [...raw.keys()],
    get:(k,d) => { try { return raw.has(k) ? JSON.parse(raw.get(k)) : d; } catch { return d; } },
    set(k,v) { raw.set(k,JSON.stringify(v));return true; },
    remove(k) { raw.delete(k);return true; }, silence:fn => fn(),
    subscribe:() => () => {},
  };
}
