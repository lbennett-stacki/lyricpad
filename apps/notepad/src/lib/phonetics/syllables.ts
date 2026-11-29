import { heuristicSyllables } from "./heuristic";
import { isVowelPhone } from "./phones";
import { pronounce } from "./pronounce";
import { tokenize } from "./tokenize";
import type { PronDict } from "./types";

export function countWordSyllables(token: string, dict?: PronDict): number {
  const words = pronounce(token, dict);
  if (!words) return heuristicSyllables(token);
  const vowels = words.flat().filter(isVowelPhone).length;
  // "hmm" (HH M) is still sung as a syllable.
  return Math.max(vowels, 1);
}

/** Total syllables in a line; 0 for section labels. */
export function countLineSyllables(line: string, dict?: PronDict): number {
  return tokenize(line).reduce(
    (total, token) => total + countWordSyllables(token.text, dict),
    0,
  );
}
