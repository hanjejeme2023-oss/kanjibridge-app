// D91: the part of a Japanese example translation that corresponds to the target word.
// An entry is {key, span, occurrence} or {key, none: <reason>} (D92); positions are computed here.
export const NONE_REASONS = ['particle', 'classifier', 'affix', 'dropped', 'merged', 'other'];

export const exampleKey = (x) => `${x.wordId}:${x.lang}:${x.use}`;

// Returns [before, span, after], or null when there is nothing valid to highlight (the caller shows plain text).
export function splitJa(translation, entry) {
  const span = entry?.span, occurrence = entry?.occurrence;
  if (typeof span !== 'string' || !span || !Number.isInteger(occurrence) || occurrence < 1) return null;
  let start = -1;
  for (let found = 0; found < occurrence; found++) {
    start = translation.indexOf(span, start + 1);
    if (start < 0) return null;
  }
  return [translation.slice(0, start), span, translation.slice(start + span.length)];
}
