// D121: listening cards, open answers and reviews that arrive before their card.
import { afterEach, describe, expect, it } from 'vitest';
import { world, DAY, MIN } from './sim.js';
process.env.TZ = 'Asia/Tokyo';

let w; afterEach(() => w?.close());
const R = 'w01:vi:r', L = 'w01:vi:l', PHONE = 0, MAC = 1;
// Reveal and rate `key`; it must be the card the app itself would offer today.
function study(d, key, rating) {
  const item = d.render().vi.find(i => i.key === key);
  expect(item, `${key} is offered today`).toBeTruthy();
  if (item.kind === 'new') d.today.introduce('vi', 'w01', w.t);
  const at = w.t; w.tick(5000);
  return d.api.gradeWithHistory(key, rating, { now: new Date(at), clickedAt: new Date(w.t), duration: 3 });
}
const sync = d => d.engine.syncNow();

describe('a listening card without reviews', () => {
  it('stays when the same word was reviewed on two devices before they synced', async () => {
    w = world(); await w.open(); const [phone, mac] = w.devices;
    study(mac, R, 4); await sync(mac); await sync(phone);   // Easy: 4 days
    w.tick(4 * DAY);
    phone.on = false; study(phone, R, 3); await sync(phone);  // phone offline, over 7 days: listening card is born
    w.tick(DAY);
    study(mac, R, 3); await sync(mac);                        // Mac next day: born there too, due one day later
    expect(phone.store.getCard(L)).toBeTruthy(); expect(mac.store.getCard(L)).toBeTruthy();
    phone.on = true; await w.settle();
    for (const d of [phone, mac]) {
      expect(d.store.getCard(R)[8]).toBe(1);                  // the reading card says: listening card exists
      expect(d.store.getCard(L), `listening card on device ${d.i}`).toBeTruthy();
    }
  });
  it('stays when its first grade is undone and the sync is cut between reviews and cards', async () => {
    w = world(); await w.open(); const [phone, mac] = w.devices;
    study(mac, R, 4); w.tick(4 * DAY); study(mac, R, 3); w.tick(DAY);
    await sync(mac); await sync(phone);
    study(mac, L, 1); await sync(mac); await sync(phone);
    expect(mac.api.undo(w.t).key).toBe(L);
    // reviews go out, then the connection drops before the cards do
    const push = w.server.batches.length;
    mac.hooks = [];
    Object.defineProperty(mac, 'on', { configurable: true, get: () => w.server.batches.length === push, set() {} });
    await sync(mac);
    delete mac.on; mac.on = false;
    await sync(phone);
    await w.settle();
    for (const d of [phone, mac]) expect(d.store.getCard(L), `listening card on device ${d.i}`).toBeTruthy();
  });
});

it('an answer left open while the other device grades the card keeps card state = replay of its reviews', async () => {
  w = world(); await w.open(); const [phone, mac] = w.devices;
  study(mac, R, 4); w.tick(4 * DAY); await sync(mac); await sync(phone);
  const opened = w.t; w.tick(5 * MIN);                      // Mac: the answer side is open
  study(phone, R, 1); await sync(phone);                    // phone: Again
  w.tick(MIN); await sync(mac);                             // Mac gets focus; D88 keeps the open card
  mac.api.gradeWithHistory(R, 3, { now: new Date(opened), clickedAt: new Date(w.t), duration: 60 });
  await w.settle();
  const logs = Object.fromEntries(mac.engine && w.server.rows().logs.map(l => [l.log_id, l]));
  expect(mac.store.getCard(R)).toEqual(phone.store.getCard(R));
  expect(mac.store.getCard(R)).toEqual(mac.merge.rebuildCard(R, logs, mac.cfg.deck(), !!mac.store.getCard(R)[8]));
});

it('a review that arrived before its card is not ignored by the next grade', async () => {
  w = world(); await w.open(); const [phone, mac] = w.devices;
  study(phone, R, 4);                                       // phone: new word, Easy
  phone.calls = 0; phone.hooks = [{ at: 15, do: 'fail' }];                  // review sent; connection drops before the card is sent
  await sync(phone); phone.hooks = null;
  expect(w.server.rows().logs).toHaveLength(1); expect(w.server.rows().items.filter(r => r.kind === 'card')).toHaveLength(0);
  await sync(mac);                                          // Mac: has the review, not the card
  await sync(phone);                                        // phone finishes its sync
  w.tick(MIN); if (mac.render().vi.some(i => i.key === R)) study(mac, R, 3);                     // Mac still offers the word as new; graded Good
  await mac.engine.syncNow({ urgent: true });               // tab closed at once: push without pull
  await w.settle();
  const logs = Object.fromEntries(w.server.rows().logs.map(l => [l.log_id, l]));
  for (const d of [phone, mac]) expect(d.store.getCard(R)).toEqual(d.merge.rebuildCard(R, logs, d.cfg.deck()));
});
