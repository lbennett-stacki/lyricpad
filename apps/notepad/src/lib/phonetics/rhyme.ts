import { isVowelPhone, stripStress } from "./phones";
import { normalizeWord, pronounce, wordPhones } from "./pronounce";
import { FUNCTION_WORDS } from "./stress";
import { lyricTokens } from "./tokenize";
import type { PronDict } from "./types";

export type RhymeKind = "perfect" | "slant";

/** Index of the last primary-stressed vowel, else last secondary, else last vowel; -1 if none. */
function rhymeStart(phones: readonly string[]): number {
  for (const digit of ["1", "2"]) {
    for (let i = phones.length - 1; i >= 0; i--) {
      if (phones[i].endsWith(digit)) return i;
    }
  }
  for (let i = phones.length - 1; i >= 0; i--) {
    if (isVowelPhone(phones[i])) return i;
  }
  return -1;
}

/** Phones from the rhyming vowel to the end, stress stripped ("night" -> AY T). */
export function rhymeTail(phones: readonly string[]): string[] {
  const start = rhymeStart(phones);
  return start < 0 ? [] : phones.slice(start).map(stripStress);
}

/** Vowels only from the rhyming vowel to the end ("money" -> AH IY). */
export function vowelTail(phones: readonly string[]): string[] {
  const start = rhymeStart(phones);
  return start < 0
    ? []
    : phones.slice(start).filter(isVowelPhone).map(stripStress);
}

/** Key shared by every word that perfect- or slant-rhymes; null for vowelless phones. */
export function rhymeFamilyKey(phones: readonly string[]): string | null {
  const vowels = vowelTail(phones);
  return vowels.length > 0 ? vowels.join(" ") : null;
}

/**
 * Perfect: same rhyme tail, different words. Slant: same vowel tail but a
 * different tail (assonance: home/cold, bus/up, time/line). Null otherwise,
 * for the same word, or when the dictionary isn't loaded.
 */
export function rhymeKind(
  a: string,
  b: string,
  dict: PronDict | undefined,
): RhymeKind | null {
  if (!dict || normalizeWord(a) === normalizeWord(b)) return null;
  const pa = wordPhones(a, dict);
  const pb = wordPhones(b, dict);
  if (!pa || !pb) return null;
  const va = vowelTail(pa);
  if (va.length === 0 || va.join(" ") !== vowelTail(pb).join(" ")) return null;
  return rhymeTail(pa).join(" ") === rhymeTail(pb).join(" ")
    ? "perfect"
    : "slant";
}

interface LineVowel {
  vowel: string;
  stressed: boolean;
}

/** Vowels of the line's lyric part after the last unpronounceable word. */
function lineVowels(line: string, dict: PronDict): LineVowel[] {
  const vowels: LineVowel[] = [];
  for (const { text } of lyricTokens(line)) {
    const words = pronounce(text, dict);
    if (!words) {
      vowels.length = 0;
      continue;
    }
    const phones = words.flat().filter(isVowelPhone);
    const functionWord =
      phones.length === 1 && FUNCTION_WORDS.has(normalizeWord(text));
    for (const p of phones) {
      vowels.push({
        vowel: stripStress(p),
        stressed: !functionWord && !p.endsWith("0"),
      });
    }
  }
  return vowels;
}

/**
 * Trailing vowel sounds the two lines share, syllable by syllable from the end
 * and across word boundaries ("money"/"honey" = 2). A pair of differing
 * unstressed vowels is passed over without counting, so "parking lot" /
 * "harder stop" = 2; any other mismatch ends the chain. Trailing ad-libs are
 * ignored, and an unpronounceable word ends the chain.
 */
export function multiRhymeLength(
  lineA: string,
  lineB: string,
  dict: PronDict | undefined,
): number {
  if (!dict) return 0;
  const a = lineVowels(lineA, dict);
  const b = lineVowels(lineB, dict);
  let count = 0;
  for (let i = a.length - 1, j = b.length - 1; i >= 0 && j >= 0; i--, j--) {
    if (a[i].vowel === b[j].vowel) count++;
    else if (a[i].stressed || b[j].stressed) break;
  }
  return count;
}
