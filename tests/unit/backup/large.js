// 20,000 reviews over 10 months and 2,000 cards, with a browser-sized localStorage quota.
export function largeHistory(reviews = 20000, cards = 2000) {
  const keys = Array.from({ length: cards }, (_, i) => `w${String(i).padStart(4,'0')}:vi:r`), values = {
    kb_revkeys: keys, kb_fsrs_vi: Object.fromEntries(keys.map(k => [`${k.slice(0,5)}:r`, [29000000, 30, 2500, 2, 10, 0, 0, 28000000]])),
  };
  for (let i = 0; i < reviews; i++) {
    const at = Date.UTC(2026, i % 10, 1) + i * 1000;
    (values[`kb_revlog_2026-${String(i % 10 + 1).padStart(2,'0')}`] ??= []).push([at, i % cards, 3, 4321, 30, 12, 2500, 1]);
  }
  return values;
}
