import { dictionary } from "cmu-pronouncing-dictionary";
import { describe, expect, it } from "vitest";
import { pronounce } from "./pronounce";
import { lineStress } from "./stress";
import { countLineSyllables, countWordSyllables } from "./syllables";

const count = (word: string) => countWordSyllables(word, dictionary);

describe("countWordSyllables with the dictionary", () => {
  it.each([
    ["finna", 2],
    ["tryna", 2],
    ["y'all", 1],
    ["'cause", 1],
    ["Benz", 1],
    ["gonna", 2],
    ["ain't", 1],
    ["I'ma", 2],
    ["ion", 2],
    ["homie", 2],
    ["homies", 2],
    ["being", 2],
    ["doing", 2],
    ["quiet", 2],
    ["riot", 2],
    ["idea", 3],
    ["rhythm", 2],
    ["loved", 1],
    ["walked", 1],
    ["sometimes", 2],
    ["lonely", 2],
    ["goin'", 2],
    ["nothin'", 2],
    ["VVS", 3],
    ["AMG", 3],
    ["OG", 2],
    ["TV", 2],
    ["NWA", 5],
  ])("%s has %i", (word, expected) => {
    expect(count(word)).toBe(expected);
  });

  it.each([
    ["fire", [1, 2]],
    ["hour", [1, 2]],
    ["every", [2, 3]],
    ["different", [2, 3]],
  ])("%s has one of %j", (word, allowed) => {
    expect(allowed).toContain(count(word));
  });

  it.each([
    ["24", 3], // twen-ty four
    ["100", 3], // one hun-dred
    ["365", 6], // three hun-dred six-ty five
    ["2026", 5], // twen-ty twen-ty six
    ["24/7", 5], // twen-ty four sev-en
    ["$500", 5], // five hun-dred dol-lars
    ["808s", 3], // eight oh eights
    ["9mm", 5], // nine mil-li-me-ter
    ["2,000", 3], // two thou-sand
    ["1999", 5], // nine-teen nine-ty nine
    ["2005", 4], // two thou-sand five
  ])("number %s has %i", (token, expected) => {
    expect(count(token)).toBe(expected);
  });

  it("spells 808s as eight oh eights", () => {
    expect(pronounce("808s", dictionary)).toEqual([
      ["EY1", "T"],
      ["OW1"],
      ["EY1", "T", "S"],
    ]);
  });
});

describe("countLineSyllables", () => {
  it("sums a line with numbers and slang", () => {
    // 5 + 6 + y'all 1 + ain't 1 + tryna 2 + see 1 + me 1
    expect(countLineSyllables("24/7, 365, y'all ain't tryna see me", dictionary)).toBe(17);
  });

  it("gives section labels 0", () => {
    expect(countLineSyllables("[Verse 1]", dictionary)).toBe(0);
    expect(countLineSyllables("[Hook]")).toBe(0);
  });
});

describe("without the dictionary", () => {
  it("still counts overrides and numbers", () => {
    expect(countWordSyllables("finna")).toBe(2);
    expect(countWordSyllables("tryna")).toBe(2);
    expect(countWordSyllables("24")).toBe(3);
    expect(countWordSyllables("VVS")).toBe(3);
  });

  it("falls back to the spelling heuristic", () => {
    expect(countWordSyllables("table")).toBe(2);
    expect(countWordSyllables("night")).toBe(1);
  });
});

describe("lineStress", () => {
  it("marks stressed syllables and demotes function words", () => {
    // I(0) been(1) on(0) the(0) late(1) bus(1)
    expect(lineStress("I been on the late bus", dictionary)).toBe("010011");
    // money = 10, honey = 10
    expect(lineStress("money honey", dictionary)).toBe("1010");
  });

  it("uses ? for words it can't pronounce", () => {
    expect(lineStress("finna zzyzzx")).toBe("10?");
  });
});
