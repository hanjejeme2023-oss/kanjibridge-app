// D96: safety copies and the import journal live in IndexedDB, not localStorage.
// Nothing here is synced or exported. Every write is read back and verified.
import { canonical, digest, summarize, BackupError } from './records.js';

export const COPY_LIMIT = 10;
export const DB_NAME = 'kanjibridge-safety';
export const SIGNED_OUT = 'signed-out';
const fail = () => new BackupError('safety');

// backend: async get(store,id), getAll(store), put(store,record), delete(store,id)
export function createVault(backend, { uuid = () => crypto.randomUUID(), now = Date.now } = {}) {
  const guard = fn => async (...args) => {
    try { return await fn(...args); } catch (error) { throw error instanceof BackupError ? error : fail(); }
  };
  const newestFirst = rows => rows.sort((a, b) => b.seq - a.seq);
  // Copies from the preview builds have no owner: they are never shown to an account.
  const ownerOf = row => row.owner ?? SIGNED_OUT;
  const meta = row => ({ id: row.id, at: row.at, reason: row.reason, owner: ownerOf(row), ...row.summary });
  // `owner` undefined means every copy (tests and tools only; the app always passes one).
  const rowsOf = async owner => newestFirst((await backend.getAll('copies')).filter(r => owner === undefined || ownerOf(r) === owner));
  const owned = async (id, owner) => {
    const row = await backend.get('copies', id);
    if (!row || (owner !== undefined && ownerOf(row) !== owner)) throw fail();
    return row;
  };
  return {
    // Adding never removes anything: retention is `prune`, after the whole operation succeeded.
    // `tag` marks retries of one pending replacement: only the latest of them is kept.
    add: guard(async ({ reason, values, tag = null, owner = SIGNED_OUT }) => {
      const hash = await digest(canonical(values));
      const all = newestFirst(await backend.getAll('copies')), mine = all.filter(r => ownerOf(r) === owner);
      let record = mine[0]?.digest === hash && mine[0].reason === reason ? mine[0] : null;
      if (!record) {
        record = { id: uuid(), seq: (all[0]?.seq ?? 0) + 1, at: new Date(now()).toISOString(),
          owner, reason, tag, digest: hash, summary: summarize(values), values };
        await backend.put('copies', record);
      }
      const saved = await backend.get('copies', record.id);
      if (!saved || await digest(canonical(saved.values)) !== hash) throw fail();
      return meta(record);
    }),
    // One owner's retention. The newest copy, the one with the most reviews and
    // `keep` (the copy being restored) are never removed.
    prune: guard(async (owner, { keep = [] } = {}) => {
      let rows = await rowsOf(owner);
      if (!rows.length) return;
      const most = rows.reduce((best, r) => r.summary.reviews > best.summary.reviews ? r : best);
      const kept = new Set([rows[0].id, most.id, ...keep]);
      const drop = async row => { await backend.delete('copies', row.id); rows = rows.filter(r => r !== row); };
      // An older retry of the same replacement goes when a newer one holds at least as much.
      for (const row of [...rows]) if (row.tag && !kept.has(row.id) && rows.some(r => r.seq > row.seq && r.tag === row.tag &&
        r.summary.cards >= row.summary.cards && r.summary.reviews >= row.summary.reviews)) await drop(row);
      for (const row of [...rows].reverse()) {
        if (rows.length <= COPY_LIMIT) break;
        if (!kept.has(row.id)) await drop(row);
      }
    }),
    list: guard(async owner => (await rowsOf(owner)).map(meta)),
    get: guard(async (id, owner) => {
      const row = await owned(id, owner);
      if (await digest(canonical(row.values)) !== row.digest) throw fail();
      return { ...meta(row), values: row.values };
    }),
    remove: guard(async (id, owner) => { await owned(id, owner); await backend.delete('copies', id); }),
    putJournal: guard(async journal => {
      const hash = await digest(canonical(journal));
      await backend.put('journal', { id: 'current', journal, digest: hash });
      const saved = await backend.get('journal', 'current');
      if (!saved || await digest(canonical(saved.journal)) !== hash) throw fail();
    }),
    getJournal: guard(async () => {
      const row = await backend.get('journal', 'current');
      return row && await digest(canonical(row.journal)) === row.digest ? row.journal : null;
    }),
    clearJournal: guard(async () => backend.delete('journal', 'current')),
  };
}

export function memoryBackend(stores = { copies: new Map(), journal: new Map() }) {
  return {
    stores,
    async get(store, id) { return structuredClone(stores[store].get(id)); },
    async getAll(store) { return structuredClone([...stores[store].values()]); },
    async put(store, record) { stores[store].set(record.id, structuredClone(record)); },
    async delete(store, id) { stores[store].delete(id); },
    clone() { return memoryBackend({ copies: structuredClone(stores.copies), journal: structuredClone(stores.journal) }); },
  };
}
export const createMemoryVault = (backend = memoryBackend(), options) => ({ ...createVault(backend, options), backend });

export function indexedDbBackend(factory = globalThis.indexedDB, timeout = 20000) {
  const open = () => new Promise((resolve, reject) => {
    const request = factory.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      for (const name of ['copies', 'journal']) request.result.createObjectStore(name, { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('blocked'));
  });
  async function run(store, mode, action) {
    let timer;
    const work = (async () => {
      const db = await open();
      try {
        return await new Promise((resolve, reject) => {
          // Strict durability: resolve only once the browser reports the data as flushed.
          const tx = db.transaction(store, mode, { durability: 'strict' });
          const request = action(tx.objectStore(store));
          tx.oncomplete = () => resolve(request.result);
          tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('aborted'));
        });
      } finally { db.close(); }
    })();
    try {
      // Never leave the dialog waiting forever if the browser's database hangs.
      return await Promise.race([work, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), timeout); })]);
    } finally { clearTimeout(timer); }
  }
  return {
    get: (store, id) => run(store, 'readonly', s => s.get(id)),
    getAll: store => run(store, 'readonly', s => s.getAll()),
    put: (store, record) => run(store, 'readwrite', s => s.put(record)),
    delete: (store, id) => run(store, 'readwrite', s => s.delete(id)),
  };
}
export const createIndexedDbVault = () => createVault(indexedDbBackend());
