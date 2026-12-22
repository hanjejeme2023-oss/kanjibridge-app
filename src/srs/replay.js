// D77/D84/D85/D87: pure SM-2 replay; no FSRS conversion or storage access.
import { createScheduler, BIRTH_INTERVAL, newCard } from './sm2.js';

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

// Compatibility for main's public row API. Equal-ms rows retain their input order;
// sync supplies UUIDs to replayCard for its cross-device tie break.
export function replaySm2(key, rows, options = {}) {
  const reviews = rows.map((row, index) => {
    if (row.length !== 8 || row[2] < 1 || row[2] > 4) throw new Error('invalid SM-2 revlog row');
    return { id:String(index).padStart(16,'0'), at:row[0], rating:row[2] };
  });
  return replayCard(key,reviews,options).card ?? newCard(0);
}
