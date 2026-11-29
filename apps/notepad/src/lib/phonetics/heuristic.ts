/** Spelling-based syllable estimate, ported from `~/lib/syllables.ts`. */
export function heuristicSyllables(text: string): number {
  const word = text.toLowerCase().replace(/[^a-z]/g, "");

  if (word.length === 0) return 0;
  if (word.length <= 3) return 1;

  let syllables = 0;
  let previousWasVowel = false;

  for (const char of word) {
    const isVowel = /[aeiouy]/.test(char);
    if (isVowel && !previousWasVowel) syllables++;
    previousWasVowel = isVowel;
  }

  if (word.endsWith("e") && syllables > 1) syllables--;

  if (
    word.endsWith("le") &&
    word.length > 2 &&
    !/[aeiouy]/.test(word[word.length - 3])
  ) {
    syllables++;
  }

  return Math.max(syllables, 1);
}
