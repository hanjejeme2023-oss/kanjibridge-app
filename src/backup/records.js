// Backup v1 preserves exact raw values, including the opaque D87 archive.
import { S } from '../app/storage.js';
import { resetStoreCache, isCardArray, readCardArray, parseKey } from '../app/srs/store.js';
import packageInfo from '../../package.json' with { type: 'json' };
const appVersion = packageInfo.version;

export const FORMAT = 'kanjibridge-backup';
export const VERSION = 1;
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
async function checksum(body) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical(body)));
  return 'sha256:' + [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2,'0')).join('');
}
export async function createBackup(values = records(), now = new Date()) {
  const body = { format:FORMAT, version:VERSION, appVersion, createdAt:now.toISOString(), values };
  return { ...body, checksum:await checksum(body) };
}
export function filename(at = new Date()) {
  const pad = n => String(n).padStart(2,'0');
  return `kanjibridge-backup-${at.getFullYear()}${pad(at.getMonth()+1)}${pad(at.getDate())}-${pad(at.getHours())}${pad(at.getMinutes())}.json`;
}
export function validateValues(values) {
  if (!object(values) || Object.entries(values).some(([k,v]) => !backupKey(k) || typeof v !== 'string')) throw new BackupError('invalid');
  const parsed = {};
  for (const [k,v] of Object.entries(values)) {
    // The archive is opaque: malformed original FSRS data is preserved verbatim.
    if (k === 'kb_archive_fsrs') continue;
    try { parsed[k] = JSON.parse(v); } catch { throw new BackupError('invalid'); }
  }
  if (parsed.kb_sm2_version !== 1 || parsed.kb_fsrs_archive_version !== 1) throw new BackupError('version');
  for (const lang of ['zh','vi']) {
    const cards = parsed[`kb_fsrs_${lang}`];
    if (cards !== undefined && (!object(cards) || Object.entries(cards).some(([id,v]) =>
      !parseKey(`${id.slice(0,id.lastIndexOf(':'))}:${lang}:${id.slice(id.lastIndexOf(':')+1)}`) || (!isCardArray(v) || readCardArray(v) !== v)))) throw new BackupError('invalid');
  }
  const keys = parsed.kb_revkeys ?? [];
  if (!Array.isArray(keys) || keys.some(k => !parseKey(k))) throw new BackupError('invalid');
  for (const [k,v] of Object.entries(parsed).filter(([k]) => k.startsWith('kb_revlog_'))) {
    if (!Array.isArray(v) || v.some(r => !Array.isArray(r) || r.length !== 8 || !r.every(Number.isSafeInteger) ||
      !parseKey(keys[r[1]]) || r[2] < 0 || r[2] > 4 || r[7] < 0 || r[7] > 2 ||
      !Number.isFinite(new Date(r[0]).getTime()) || new Date(r[0]).toISOString().slice(0,7) !== k.slice(10))) throw new BackupError('invalid');
  }
  for (const k of ['kb_srs_known','kb_custom','kb_unknown','kb_read']) if (parsed[k] !== undefined &&
    (!Array.isArray(parsed[k]) || parsed[k].some(v => typeof v !== 'string'))) throw new BackupError('invalid');
  for (const k of ['kb_srs_cfg','kb_srs_day','kb_srs_ui','kb_srs_meta','kb_rules','kb_ruletest','kb_glyphquiz','kb_ffcard','kb_glyph','kb_srs','kb_newtoday'])
    if (parsed[k] !== undefined && !object(parsed[k])) throw new BackupError('invalid');
  for (const k of ['kb_mute','kb_auto','kb_ex_open']) if (parsed[k] !== undefined && typeof parsed[k] !== 'boolean') throw new BackupError('invalid');
  if (parsed.kb_target !== undefined && !['vi','zh','both'].includes(parsed.kb_target)) throw new BackupError('invalid');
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
// No subscription fires before the entire verified transaction commits.
export function replaceRecords(values, extra = [], storage = S) {
  const before = storage.snapshot();
  const entries = Object.keys(before).filter(k => backupKey(k) || k === 'kb_srs_undo').map(k => [k,null]);
  // Unique keys are essential for exact rollback in S.transact.
  const writes = new Map([...extra.filter(([k])=>k===RECOVERY_KEY), ...entries,
    ...Object.entries(values), ...extra.filter(([k])=>k!==RECOVERY_KEY)]);
  if (!storage.transact([...writes])) throw new BackupError('storage');
  resetStoreCache();
}
// A temporary codec store; never reads browser data or emits local changes.
export function rawStore(values = {}) {
  const raw = new Map(Object.entries(values));
  return {
    snapshot:() => Object.fromEntries(raw), keys:() => [...raw.keys()],
    get:(k,d) => raw.has(k) ? JSON.parse(raw.get(k)) : d,
    set(k,v) { raw.set(k,JSON.stringify(v));return true; },
    remove(k) { raw.delete(k);return true; }, silence:fn => fn(),
    subscribe:() => () => {},
  };
}
