// Each openTab() is a fresh module graph (its own memory), sharing one localStorage: what two browser tabs are.
import { vi } from 'vitest';
import { fakeServer } from '../sync/helpers.js';
export { fakeServer };
export const wid = i => `w${String(i).padStart(4, '0')}`;
export const ids = Array.from({ length: 40 }, (_, i) => wid(i + 1));
export async function openTab({ now, backend = null, wordIds = ids, online = () => true } = {}) {
  vi.resetModules();
  const { S } = await import('../../../src/app/storage.js');
  S.watchEpoch(() => {});
  const { upgrade } = await import('../../../src/app/srs/upgrade.js');
  if (!upgrade()) throw new Error('upgrade');
  const store = await import('../../../src/app/srs/store.js');
  store.setWordFilter(id => wordIds.includes(id));
  const ctx = await import('../../../src/app/srs/context.js');
  ctx.configure({ order: { zh: wordIds, vi: wordIds }, has: id => wordIds.includes(id) });
  const { todayQueue } = await import('../../../src/app/srs/queue.js');
  const undo = await import('../../../src/app/srs/undo.js');
  const today = await import('../../../src/app/srs/today.js');
  const { runMigration } = await import('../../../src/app/srs/migrate.js');
  runMigration(new Date(now()));
  const tab = { S, store, todayQueue, undo, today,
    render: () => { const item = todayQueue('vi', { now: now() })[0]; if (item?.kind === 'new') today.introduce('vi', item.wordId, now()); return item; },
    grade: (key, rating) => undo.gradeWithHistory(key, rating, { now: new Date(now()), duration: 3 }) };
  if (backend) {
    const { createEngine } = await import('../../../src/sync/engine.js');
    const { createLocal } = await import('../../../src/sync/local.js');
    const { deck } = await import('../../../src/app/srs/config.js');
    tab.local = createLocal(S, now);
    // The 2 s push timer is driven by hand (syncNow) so the order is exact.
    tab.engine = createEngine({ backend, local: tab.local, options: deck, now, online,
      timers: { setTimeout: (fn, ms) => ms ? null : setTimeout(fn, 0), clearTimeout() {} } });
    await tab.engine.start();
  }
  return tab;
}
