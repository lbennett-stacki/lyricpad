import { dictionary } from "cmu-pronouncing-dictionary";
import { describe, expect, it } from "vitest";
import { findRhymes, rhymeIndex } from "./finder";
import { loadCommonWords } from "./load";
import { countWordSyllables } from "./syllables";

describe("findRhymes", () => {
  it("builds the index quickly and looks up fast", () => {
    const buildStart = performance.now();
    rhymeIndex(dictionary);
    const buildMs = performance.now() - buildStart;

    const lookupStart = performance.now();
    // "up" has the largest slant bucket (every word ending in a stressed AH).
    findRhymes("up", dictionary);
    const lookupMs = performance.now() - lookupStart;

    console.info(`rhyme index build ${buildMs.toFixed(0)} ms, lookup ${lookupMs.toFixed(1)} ms`);
    expect(buildMs).toBeLessThan(3000);
    expect(lookupMs).toBeLessThan(200);
  });

  it("lists perfect rhymes without the word itself", () => {
    const { perfect, slant } = findRhymes("night", dictionary);
    expect(perfect).toContain("light");
    expect(perfect).toContain("fight");
    expect(perfect).not.toContain("night");
    expect(perfect).toHaveLength(40);
    expect(slant.length).toBeGreaterThan(0);
    expect(slant).not.toContain("light");
  });

  it("sorts perfect rhymes by syllable closeness, then alphabetically", () => {
    const { perfect } = findRhymes("money", dictionary, { limit: 200 });
    const distances = perfect.map((w) => Math.abs(countWordSyllables(w, dictionary) - 2));
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
    const twoSyllable = perfect.filter((_, i) => distances[i] === 0);
    expect(twoSyllable).toEqual([...twoSyllable].sort());
    expect(twoSyllable).toContain("honey");
  });

  it("only returns a-z and apostrophe entries and honors the limit", () => {
    const { perfect, slant } = findRhymes("time", dictionary, { limit: 5 });
    expect(perfect).toHaveLength(5);
    expect(slant).toHaveLength(5);
    for (const w of [...perfect, ...slant]) expect(w).toMatch(/^[a-z']+$/);
  });

  it("puts slant rhymes with the same kind of final consonant first", () => {
    const { slant } = findRhymes("home", dictionary, { limit: 5 });
    // home ends in a nasal, so nasal endings (OW N, OW NG) lead
    for (const w of slant) expect(dictionary[w]).toMatch(/OW1 (N|NG)$/);
  });

  it("handles slang through overrides and unknown words", () => {
    expect(findRhymes("shawty", dictionary).perfect).toContain("forty");
    expect(findRhymes("zzyzzx", dictionary)).toEqual({ perfect: [], slant: [] });
  });

  it("with common words, drops rare spellings and lists the most common first", async () => {
    const common = await loadCommonWords();
    const { perfect } = findRhymes("know", dictionary, { common, limit: 10 });
    expect(perfect).toContain("blow");
    expect(perfect).not.toContain("beaux");
    expect(perfect).not.toContain("bleau");
    expect(perfect.slice(0, 5).every((w) => common.get(w) === 0)).toBe(true);
  });
});
