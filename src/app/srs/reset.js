// Reset of the SRS records (docs/STAGE3_SPEC.md §9). The footer's Reset calls this with app v2's own resets.
import { S } from '../storage.js';
import { KEYS, LANGS, resetStoreCache } from './store.js';
import { resetListening } from './config.js';
import { resetDay } from './today.js';
import { clearEstimateCache } from './estimate.js';

export function resetSrs(now) {
  const remove = [
    ...LANGS.map(KEYS.cards), KEYS.revkeys, KEYS.known, KEYS.ui, KEYS.meta, KEYS.undo, KEYS.legacyFsrs,
    ...S.keys().filter((key) => key.startsWith(KEYS.revlogPrefix)),
  ];
  for (const key of remove) S.remove(key);
  resetDay(now);
  resetListening(); // D43: listening back to On; newPerDay and deck options stay
  resetStoreCache();
  clearEstimateCache();
}
