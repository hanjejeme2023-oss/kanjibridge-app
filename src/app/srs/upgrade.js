// D87: archive FSRS-era test progress, verify it, then start empty with SM-2.
// kb_sm2_version=1 identifies the SM-2 format, despite the historical key names.
import { S } from '../storage.js';
import { KEYS, LANGS, resetStoreCache } from './store.js';

export const ARCHIVE_KEY = 'kb_archive_fsrs';
export const ARCHIVE_VERSION_KEY = 'kb_fsrs_archive_version';
const LEGACY_KEY = 'kb_legacyFsrs';
const V2_STUDY_KEYS = new Set([
  'kb_srs', 'kb_newtoday', 'kb_custom', 'kb_ffcard', 'kb_rules', 'kb_ruletest',
  'kb_glyph', 'kb_glyphquiz', 'kb_read', 'kb_unknown',
]);
const STUDY_KEYS = new Set([
  ...LANGS.map(KEYS.cards), KEYS.revkeys, KEYS.known, KEYS.day, KEYS.ui, KEYS.meta, KEYS.undo,
  LEGACY_KEY, ...V2_STUDY_KEYS,
]);
const studyKey = key => STUDY_KEYS.has(key) || key.startsWith(KEYS.revlogPrefix);
const parse = text => { try { return JSON.parse(text); } catch { return null; } };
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
    const keys = Object.keys(snapshot);
    // Keep the app-v2 migration only when its source exists without later SRS
    // keys. Otherwise any study key is evidence, even empty or corrupt text.
    const v2Only = snapshot.kb_srs !== undefined &&
      !keys.some(key => studyKey(key) && !V2_STUDY_KEYS.has(key));
    const fsrs = !sm2 && !v2Only && keys.some(studyKey);
    const values = Object.fromEntries(Object.entries(snapshot).filter(([key]) =>
      fsrs ? studyKey(key) : legacy && key === LEGACY_KEY));
    const entries = [];
    if (Object.keys(values).length) {
      // Never read an archive for study or replay. D89 backs up its opaque raw text.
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
