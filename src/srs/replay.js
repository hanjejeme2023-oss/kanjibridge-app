// D77/D84/D86: shared by migration and sync; ordering never depends on a device index.
import { createScheduler, BIRTH_INTERVAL } from './sm2.js';

export function replayCard(key, reviews, options = {}) {
  const { answerCard } = createScheduler(options);
  let card, birthAt = null;
  const entries = new Map();
  const ordered = reviews.filter(r => !r.deleted && r.rating >= 1 && r.rating <= 4)
    .slice().sort((a, b) => a.at - b.at || String(a.id).localeCompare(String(b.id), 'en'));
  for (const review of ordered) {
    const result = answerCard(card, key, review.rating, review.at);
    card = result.card;
    entries.set(review.id, result.entry);
    if (key.endsWith(':r') && card.ivl >= BIRTH_INTERVAL && birthAt === null) birthAt = review.at;
  }
  return { card: card ?? null, entries, birthAt };
}
