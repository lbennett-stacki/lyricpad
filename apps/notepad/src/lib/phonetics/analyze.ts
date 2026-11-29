import { normalizeWord, wordPhones } from "./pronounce";
import { multiRhymeLength, rhymeFamilyKey } from "./rhyme";
import { lineStress } from "./stress";
import { countLineSyllables } from "./syllables";
import { isSectionLabel, lyricTokens, tokenize } from "./tokenize";
import type { PronDict } from "./types";

export interface LineAnalysis {
  isLabel: boolean;
  syllables: number;
  stress: string;
  endWord: string | null;
  /** End-rhyme letter (A, B, …), restarting after each section label. */
  scheme: string | null;
  /** Shared trailing vowels with the previous line of the same scheme letter. */
  multi: number;
}

export interface InternalRhyme {
  line: number;
  start: number;
  end: number;
  family: number;
}

function schemeLetter(index: number): string {
  let n = index;
  let letter = "";
  do {
    letter = String.fromCharCode(65 + (n % 26)) + letter;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return letter;
}

export function analyzeLines(
  lines: readonly string[],
  dict?: PronDict,
): LineAnalysis[] {
  let letters = new Map<string, string>();
  let lastLineOfLetter = new Map<string, number>();

  return lines.map((line, i) => {
    if (isSectionLabel(line)) {
      letters = new Map();
      lastLineOfLetter = new Map();
      return {
        isLabel: true,
        syllables: 0,
        stress: "",
        endWord: null,
        scheme: null,
        multi: 0,
      };
    }

    const tokens = lyricTokens(line);
    const endToken = tokens[tokens.length - 1];
    const analysis: LineAnalysis = {
      isLabel: false,
      syllables: countLineSyllables(line, dict),
      stress: lineStress(line, dict),
      endWord: endToken?.text ?? null,
      scheme: null,
      multi: 0,
    };
    if (!dict || !endToken) return analysis;

    const phones = wordPhones(endToken.text, dict);
    const key = (phones && rhymeFamilyKey(phones)) ?? `#line${i}`;
    let letter = letters.get(key);
    if (letter === undefined) {
      letter = schemeLetter(letters.size);
      letters.set(key, letter);
    }
    const previous = lastLineOfLetter.get(letter);
    if (previous !== undefined) {
      analysis.multi = multiRhymeLength(lines[previous], line, dict);
    }
    lastLineOfLetter.set(letter, i);
    analysis.scheme = letter;
    return analysis;
  });
}

const STOPWORDS: ReadonlySet<string> = new Set([
  "the",
  "a",
  "and",
  "to",
  "of",
  "in",
  "on",
  "it",
  "is",
  "i",
  "you",
  "me",
  "my",
  "we",
  "be",
  "so",
  "at",
  "for",
  "but",
  "that",
  "with",
]);

interface Candidate {
  line: number;
  section: number;
  start: number;
  end: number;
  word: string;
  key: string;
}

const RHYME_WINDOW = 2;

/**
 * Word spans that perfect- or slant-rhyme with a different word in the same
 * section at most two lines away (the same line included). Families are
 * numbered from 0 in order of first appearance, shared across sections.
 */
export function internalRhymes(
  lines: readonly string[],
  dict: PronDict | undefined,
): InternalRhyme[] {
  if (!dict) return [];

  const byKey = new Map<string, Candidate[]>();
  const candidates: Candidate[] = [];
  let section = 0;
  lines.forEach((line, lineIndex) => {
    if (isSectionLabel(line)) {
      section++;
      return;
    }
    for (const token of tokenize(line)) {
      const word = normalizeWord(token.text);
      if (word.replace(/[^a-z]/g, "").length <= 2 || STOPWORDS.has(word)) {
        continue;
      }
      const phones = wordPhones(token.text, dict);
      const key = phones && rhymeFamilyKey(phones);
      if (!key) continue;
      const candidate = { line: lineIndex, section, start: token.start, end: token.end, word, key };
      candidates.push(candidate);
      const group = byKey.get(key);
      if (group) group.push(candidate);
      else byKey.set(key, [candidate]);
    }
  });

  const families = new Map<string, number>();
  const spans: InternalRhyme[] = [];
  for (const c of candidates) {
    const rhymes = byKey.get(c.key)!.some(
      (other) =>
        other.section === c.section &&
        other.word !== c.word &&
        Math.abs(other.line - c.line) <= RHYME_WINDOW,
    );
    if (!rhymes) continue;
    let family = families.get(c.key);
    if (family === undefined) {
      family = families.size;
      families.set(c.key, family);
    }
    spans.push({ line: c.line, start: c.start, end: c.end, family });
  }
  return spans;
}
