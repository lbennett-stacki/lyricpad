import { isVowelPhone, splitPhones, stripStress } from "./phones";
import { normalizeWord, wordPhones } from "./pronounce";
import { rhymeFamilyKey, rhymeTail } from "./rhyme";
import type { PronDict } from "./types";

export interface RhymeResults {
  perfect: string[];
  slant: string[];
}

export interface FindRhymesOptions {
  /** Maximum results per list. Default 40. */
  limit?: number;
  /**
   * Word -> commonness tier (lower is more common). When given, only these words
   * are returned, most common first. Without it, surnames and rare spellings crowd the lists.
   */
  common?: ReadonlyMap<string, number>;
}

interface IndexedWord {
  word: string;
  syllables: number;
  coda: string;
}

export interface RhymeIndex {
  byTail: Map<string, IndexedWord[]>;
  byVowels: Map<string, IndexedWord[]>;
}

const NASALS = new Set(["M", "N", "NG"]);
const STOPS = new Set(["P", "B", "T", "D", "K", "G"]);

/** Final consonant grouped so nasals match nasals and stops match stops. */
function codaClass(phones: readonly string[]): string {
  const last = phones[phones.length - 1];
  if (last === undefined || isVowelPhone(last)) return "open";
  const bare = stripStress(last);
  if (NASALS.has(bare)) return "nasal";
  if (STOPS.has(bare)) return "stop";
  return bare;
}

function countVowels(phones: readonly string[]): number {
  return phones.filter(isVowelPhone).length;
}

function push(map: Map<string, IndexedWord[]>, key: string, entry: IndexedWord) {
  const list = map.get(key);
  if (list) list.push(entry);
  else map.set(key, [entry]);
}

const indexes = new WeakMap<PronDict, RhymeIndex>();

/** Reverse index for `dict`, built on first use and cached per dictionary object. */
export function rhymeIndex(dict: PronDict): RhymeIndex {
  const cached = indexes.get(dict);
  if (cached) return cached;
  const index: RhymeIndex = { byTail: new Map(), byVowels: new Map() };
  for (const word of Object.keys(dict)) {
    if (!/^[a-z']+$/.test(word)) continue;
    const phones = splitPhones(dict[word]);
    const vowelKey = rhymeFamilyKey(phones);
    if (!vowelKey) continue;
    const entry = {
      word,
      syllables: countVowels(phones),
      coda: codaClass(phones),
    };
    push(index.byTail, rhymeTail(phones).join(" "), entry);
    push(index.byVowels, vowelKey, entry);
  }
  indexes.set(dict, index);
  return index;
}

/**
 * Dictionary words that rhyme with `word`. Perfect rhymes sort by closeness
 * in syllable count, then alphabetically; slant rhymes (same vowels, different
 * ending) put a matching final consonant class first (nasal with nasal, stop
 * with stop).
 */
export function findRhymes(
  word: string,
  dict: PronDict,
  opts: FindRhymesOptions = {},
): RhymeResults {
  const limit = opts.limit ?? 40;
  const phones = wordPhones(word, dict);
  const vowelKey = phones && rhymeFamilyKey(phones);
  if (!phones || !vowelKey) return { perfect: [], slant: [] };

  const self = normalizeWord(word);
  const syllables = countVowels(phones);
  const coda = codaClass(phones);
  const tail = rhymeTail(phones).join(" ");
  const index = rhymeIndex(dict);
  const distance = (e: IndexedWord) => Math.abs(e.syllables - syllables);
  const alphabetical = (a: IndexedWord, b: IndexedWord) =>
    a.word < b.word ? -1 : a.word > b.word ? 1 : 0;
  const common = opts.common;
  const known = (e: IndexedWord) => !common || common.has(e.word);
  const tier = (e: IndexedWord) => common?.get(e.word) ?? 0;

  const perfectEntries = (index.byTail.get(tail) ?? [])
    .filter((e) => e.word !== self && known(e))
    .sort((a, b) => tier(a) - tier(b) || distance(a) - distance(b) || alphabetical(a, b));

  const perfectWords = new Set(perfectEntries.map((e) => e.word));
  const slantEntries = (index.byVowels.get(vowelKey) ?? [])
    .filter((e) => e.word !== self && !perfectWords.has(e.word) && known(e))
    .sort(
      (a, b) =>
        Number(b.coda === coda) - Number(a.coda === coda) ||
        tier(a) - tier(b) ||
        distance(a) - distance(b) ||
        alphabetical(a, b),
    );

  return {
    perfect: perfectEntries.slice(0, limit).map((e) => e.word),
    slant: slantEntries.slice(0, limit).map((e) => e.word),
  };
}
