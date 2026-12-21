// D87: archive FSRS-era test progress, verify it, then start empty with SM-2.
// kb_sm2_version=1 identifies the SM-2 format, despite the historical key names.
import { S } from '../storage.js';
import { KEYS, LANGS, resetStoreCache } from './store.js';

export const ARCHIVE_KEY = 'kb_archive_fsrs';
export const ARCHIVE_VERSION_KEY = 'kb_fsrs_archive_version';
const LEGACY_KEY = 'kb_legacyFsrs';
const STUDY_KEYS = new Set([
  ...LANGS.map(KEYS.cards), KEYS.revkeys, KEYS.known, KEYS.day, KEYS.ui, KEYS.meta, KEYS.undo,
  LEGACY_KEY, 'kb_srs', 'kb_newtoday', 'kb_custom', 'kb_ffcard', 'kb_rules', 'kb_ruletest',
  'kb_glyph', 'kb_glyphquiz', 'kb_read', 'kb_unknown',
]);
const studyKey = key => STUDY_KEYS.has(key) || key.startsWith(KEYS.revlogPrefix);
const parse = text => { try { return JSON.parse(text); } catch { return null; } };
const populated = value => value && typeof value === 'object' && Object.keys(value).length > 0;
let ready = true;
export function assertStudyReady() {
  if (!ready) throw new Error('study storage update required');
}

export function upgrade() {
  ready = false;
  try {
    const snapshot = S.snapshot([ARCHIVE_KEY]);
    if (parse(snapshot[ARCHIVE_VERSION_KEY]) === 1) return (ready = true);
    const sm2 = parse(snapshot[KEYS.version]) === 1;
    const legacy = snapshot[LEGACY_KEY] !== undefined;
    // The format version, not "fsrs" in a key name, decides which live data
    // belongs to FSRS. Unversioned cards/logs are the original FSRS format.
    const fsrs = !sm2 && (legacy ||
      LANGS.some(lang => populated(parse(snapshot[KEYS.cards(lang)]))) ||
      Object.keys(snapshot).some(key => key.startsWith(KEYS.revlogPrefix) && populated(parse(snapshot[key]))) ||
      [KEYS.revkeys, KEYS.meta, KEYS.day, KEYS.known, KEYS.undo].some(key => populated(parse(snapshot[key])))
    );
    const values = Object.fromEntries(Object.entries(snapshot).filter(([key]) =>
      fsrs ? studyKey(key) : legacy && key === LEGACY_KEY));
    const entries = [];
    if (Object.keys(values).length) {
      // Never read an archive in normal app operation, exports or replay.
      // Do not overwrite an existing archive if completion was interrupted.
      if (snapshot[ARCHIVE_KEY] !== undefined) return false;
      entries.push([ARCHIVE_KEY, JSON.stringify({
        format: 'kanjibridge-fsrs-archive', version: 1,
        createdAt: new Date().toISOString(), values,
      })]);
      entries.push(...Object.keys(values).map(key => [key, null]));
    }
    if (!sm2) entries.push([KEYS.version, '1']);
    entries.push([ARCHIVE_VERSION_KEY, '1']);
    const ok = S.transact(entries);
    resetStoreCache();
    return (ready = ok);
  } catch { return false; }
}
