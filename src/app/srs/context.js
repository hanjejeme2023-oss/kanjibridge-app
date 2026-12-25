// What the SRS modules need from the app (word data, custom words, voices). Set once by the app; tests set fixtures.
export const ctx = {
  // New-card order per language: word ids of the card deck (§5.4), computed once at start.
  order: { zh: [], vi: [] },
  // Does the word have a reading in `lang` (pinyin for zh, vi for vi)? (§5.5 target filter)
  has: () => false,
  // Does the word have its own ":card" example sentence in `lang`? Words without one are introduced last (D89);
  // an example added later (D124) does not count.
  hasExample: () => true,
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

// The order in which new cards are introduced (D89): fullOrder with the words that have no ":card" example moved behind all
// others. Both groups keep their order, and it depends only on the word data and the custom words, so devices agree.
// Other users of fullOrder (deck sizes, Sound pairs) keep the unchanged order.
export function newCardOrder(lang) {
  const withExample = [], without = [];
  for (const id of fullOrder(lang)) (ctx.hasExample(id, lang) ? withExample : without).push(id);
  return without.length ? withExample.concat(without) : withExample;
}
