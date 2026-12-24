// D117: a word that Japanese does not have can still be reached through the sound of each character.
// Pure. `onOf` maps a character to its Japanese on readings (';' separated, from the imported data).
export function soundParts(word, syllables, onOf) {
  if (word.ja) return null; // Japanese has the word (also as a rare one): no card of this kind
  const chars = [...word.j];
  if (chars.length !== syllables.length) return null;
  const parts = chars.map((char, i) => ({ char, on: (onOf.get(char) || '').split(';').filter(Boolean).slice(0, 2).join(' / '), sound: syllables[i] }));
  return parts.every((part) => part.on) ? parts : null;
}
