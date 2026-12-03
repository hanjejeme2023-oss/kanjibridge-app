// What the SRS modules need from the app (word data, custom words, voices). Set once by the app; tests set fixtures.
export const ctx = {
  // New-card order per language: word ids of the card deck (§5.4), computed once at start.
  order: { zh: [], vi: [] },
  // Does the word have a reading in `lang` (pinyin for zh, vi for vi)? (§5.5 target filter)
  has: () => false,
  // Word ids added from Reading (kb_custom), in the order added.
  custom: () => [],
  // Is there a speech voice for `lang` (pickVoice)? (§5.5 "No voice")
  hasVoice: () => true,
};

export function configure(values) { Object.assign(ctx, values); }

// The full new-card order of `lang`: the deck, then custom words that are not in it (§5.4, app v2).
export function fullOrder(lang) {
  const base = ctx.order[lang] || [];
  const seen = new Set(base);
  const extra = [];
  for (const id of ctx.custom()) if (!seen.has(id) && ctx.has(id, lang)) { seen.add(id); extra.push(id); }
  return extra.length ? base.concat(extra) : base;
}
