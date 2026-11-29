import type { PronDict } from "./types";

let pending: Promise<PronDict> | null = null;

/** Lazily loads the 4.7 MB CMU dictionary once; a failed load can be retried. */
export function loadDictionary(): Promise<PronDict> {
  pending ??= import("cmu-pronouncing-dictionary").then(
    (mod) => mod.dictionary,
    (error: unknown) => {
      pending = null;
      throw error;
    },
  );
  return pending;
}

let commonPending: Promise<ReadonlyMap<string, number>> | null = null;

/**
 * About 38k common English words (SCOWL sizes 10, 20 and 35) mapped to their size tier,
 * so the rhyme finder can drop surnames and rare spellings and list familiar words first.
 */
export function loadCommonWords(): Promise<ReadonlyMap<string, number>> {
  commonPending ??= Promise.all([
    import("wordlist-english/english-words-10.json"),
    import("wordlist-english/english-words-20.json"),
    import("wordlist-english/english-words-35.json"),
  ]).then(
    (tiers) => {
      const map = new Map<string, number>();
      tiers.forEach((mod, tier) => {
        for (const w of mod.default as string[]) if (!map.has(w.toLowerCase())) map.set(w.toLowerCase(), tier);
      });
      return map;
    },
    (error: unknown) => {
      commonPending = null;
      throw error;
    },
  );
  return commonPending;
}
