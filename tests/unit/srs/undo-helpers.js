// Shared by the undo tests (docs/STAGE3_1_SPEC.md §9.1).

// Every stored key except the history itself and `kb_revkeys` (§3.1, §4.2 row 4). An empty list or object counts as
// absent: the spec names `kb_ffcard` = {} and `kb_srs_known` = [] as the two harmless differences.
export function snapshot(storage) {
  const out = {};
  for (const [key, value] of storage.map) {
    if (key === 'kb_srs_undo' || key === 'kb_revkeys') continue;
    if (value === '[]' || value === '{}') continue;
    out[key] = value;
  }
  return out;
}

// One short helper so a test reads like the spec: a time inside the study day of 2026-12-02 (America/New_York).
export const stepsOf = (storage) => storage.json('kb_srs_undo')?.steps ?? [];
