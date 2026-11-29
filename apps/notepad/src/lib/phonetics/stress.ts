import { heuristicSyllables } from "./heuristic";
import { isVowelPhone } from "./phones";
import { normalizeWord, pronounce } from "./pronounce";
import { tokenize } from "./tokenize";
import type { PronDict } from "./types";

/** One-syllable words that are unstressed in running speech. */
export const FUNCTION_WORDS: ReadonlySet<string> = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "be",
  "but",
  "by",
  "for",
  "from",
  "he",
  "her",
  "his",
  "i",
  "if",
  "in",
  "is",
  "it",
  "its",
  "me",
  "my",
  "nor",
  "of",
  "on",
  "or",
  "our",
  "she",
  "so",
  "than",
  "that",
  "the",
  "them",
  "they",
  "to",
  "was",
  "we",
  "with",
  "you",
  "your",
]);

/** Stress digits (0/1) for one token's syllables, or null when it can't be pronounced. */
export function wordStress(token: string, dict?: PronDict): string | null {
  const words = pronounce(token, dict);
  if (!words) return null;
  const digits = words
    .flat()
    .filter(isVowelPhone)
    .map((p) => (p.endsWith("0") ? "0" : "1"))
    .join("");
  if (digits.length === 1 && FUNCTION_WORDS.has(normalizeWord(token))) {
    return "0";
  }
  return digits || "0";
}

/** Line stress pattern like "0101"; `?` per estimated syllable of unknown words. */
export function lineStress(line: string, dict?: PronDict): string {
  return tokenize(line)
    .map(
      ({ text }) =>
        wordStress(text, dict) ?? "?".repeat(heuristicSyllables(text)),
    )
    .join("");
}
