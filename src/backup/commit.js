// D98: a whole-record replacement is journaled. After a crash or reload at any
// point, the next start finishes it (or puts the old records back) before the
// app reads anything or sync pushes anything.
import { S, EPOCH_KEY } from '../app/storage.js';
import { resetStoreCache } from '../app/srs/store.js';
import { planRecords, records, canonical, BackupError } from './records.js';

export const MARKER_KEY = 'kb_import_journal';
const locked = fn => globalThis.navigator?.locks ? navigator.locks.request('kb-records', fn) : fn();
const mark = (storage, id) => storage.transact([[MARKER_KEY, id === null ? null : JSON.stringify(id)]]);
export const interrupted = (storage = S) => storage.get(MARKER_KEY, null) !== null;

// `expected` is the record snapshot the safety copy was made from.
export function commitRecords(values, extra, { storage = S, vault, expected, uuid = () => crypto.randomUUID() }) {
  return locked(async () => {
    const id = uuid(), all = [...extra, [EPOCH_KEY, JSON.stringify(id)]];
    const snapshot = storage.snapshot();
    const after = planRecords(values, all, storage);
    // The epoch goes first: other open tabs must stop writing before any record moves.
    after.sort((a,b) => Number(b[0] === EPOCH_KEY) - Number(a[0] === EPOCH_KEY));
    const before = after.map(([key]) => [key, snapshot[key] ?? null]);
    await vault.putJournal({ id, before, after });
    // Nothing may have changed while the journal was being written.
    if (expected && canonical(records(storage)) !== canonical(expected)) {
      await vault.clearJournal(); throw new BackupError('busy');
    }
    if (!mark(storage, id)) { await vault.clearJournal(); throw new BackupError('storage'); }
    if (!storage.transact(after)) {
      const now = storage.snapshot();
      if (before.every(([key, value]) => (now[key] ?? null) === value) && mark(storage, null)) await vault.clearJournal().catch(() => {});
      // Rollback was incomplete. The learner is told nothing changed, so the next
      // start must restore the old records (a crash, which never gets here, finishes the import).
      else await vault.putJournal({ id, before, after:before }).catch(() => {});
      resetStoreCache();
      throw new BackupError('storage');
    }
    resetStoreCache();
    // The new state is complete from here on; leftover bookkeeping is repaired at the next start.
    if (mark(storage, null)) await vault.clearJournal().catch(() => {});
  });
}

// Returns 'none', 'completed', 'rolled-back' or 'blocked' (never push while blocked).
export function recoverRecords({ storage = S, vault }) {
  return locked(async () => {
    const id = storage.get(MARKER_KEY, null);
    if (id === null) return 'none';
    let journal = null;
    try { journal = await vault.getJournal(); } catch { return 'blocked'; }
    if (journal?.id !== id) return 'blocked';
    const result = storage.transact(journal.after) ? 'completed' : storage.transact(journal.before) ? 'rolled-back' : 'blocked';
    resetStoreCache();
    if (result !== 'blocked' && mark(storage, null)) await vault.clearJournal().catch(() => {});
    return result;
  });
}
