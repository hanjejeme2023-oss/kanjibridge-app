// D77/D84/D85: pure SM-2 replay for sync. Rows belong to one resolved card key;
// callers resolve kb_revkeys indices and remove tombstones before calling.
import { createScheduler, newCard } from './sm2.js';

export function replaySm2(key, rows, options = {}) {
  const { answerCard } = createScheduler(options);
  let card = newCard(0);
  for (const row of [...rows].sort((a, b) => a[0] - b[0])) {
    if (row.length !== 8 || row[2] < 1 || row[2] > 4) throw new Error('invalid SM-2 revlog row');
    card = answerCard(card, key, row[2], row[0]).card;
  }
  return card;
}
