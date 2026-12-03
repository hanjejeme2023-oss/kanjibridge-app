export const resultValue = (value) => (value === 1 || value === 0 ? value : null);

export function cleanTestResults(value, knownKeys = null) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value)
    .filter(([key, row]) => (!knownKeys || knownKeys.has(key)) && row && typeof row === 'object' && !Array.isArray(row))
    .map(([key, row]) => [key, Object.fromEntries(['zh', 'vi']
      .filter((lang) => resultValue(row[lang]) !== null).map((lang) => [lang, row[lang]]))])
    .filter(([, row]) => Object.keys(row).length));
}

// kb_rules: { "<rule id>": [character, …] }. A value that is not an object counts as absent and a row that is not a list
// is left out, so a damaged key never stops the app (G3-F1). An array stays an array, as in app v2 (parity P4).
export function cleanRuleProgress(value) {
  if (!value || typeof value !== 'object') return {};
  if (Array.isArray(value)) return value;
  return Object.fromEntries(Object.entries(value).filter(([, row]) => Array.isArray(row)));
}

export function cleanFFStats(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value)
    .filter(([, row]) => row && typeof row === 'object' && !Array.isArray(row))
    .map(([key, row]) => [key, {
      miss: Number.isInteger(row.miss) && row.miss >= 0 ? row.miss : 0,
      ok: Number.isInteger(row.ok) && row.ok >= 0 ? row.ok : 0,
    }]));
}
