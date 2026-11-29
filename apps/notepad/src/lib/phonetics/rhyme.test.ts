import { dictionary } from "cmu-pronouncing-dictionary";
import { describe, expect, it } from "vitest";
import { multiRhymeLength, rhymeKind, rhymeTail, vowelTail } from "./rhyme";

describe("tails", () => {
  it("start at the last primary-stressed vowel", () => {
    expect(rhymeTail(["M", "AH1", "N", "IY0"])).toEqual(["AH", "N", "IY"]);
    expect(vowelTail(["M", "AH1", "N", "IY0"])).toEqual(["AH", "IY"]);
    expect(rhymeTail(["M", "IH1", "L", "AH0", "M", "IY2", "T", "ER0"])).toEqual([
      "IH",
      "L",
      "AH",
      "M",
      "IY",
      "T",
      "ER",
    ]);
  });

  it("fall back to secondary stress, then any vowel", () => {
    expect(rhymeTail(["Y", "AO2", "L"])).toEqual(["AO", "L"]);
    expect(rhymeTail(["AH0", "M"])).toEqual(["AH", "M"]);
    expect(rhymeTail(["HH", "M"])).toEqual([]);
  });
});

describe("rhymeKind", () => {
  it.each([
    ["night", "light"],
    ["love", "above"],
    ["money", "honey"],
  ])("%s / %s is perfect", (a, b) => {
    expect(rhymeKind(a, b, dictionary)).toBe("perfect");
  });

  it.each([
    ["cold", "home"], // OW L D / OW M
    ["bus", "up"],
    ["time", "line"],
    ["city", "busy"],
  ])("%s / %s is slant (same vowels, different ending)", (a, b) => {
    expect(rhymeKind(a, b, dictionary)).toBe("slant");
  });

  it("is null for the same word, non-rhymes, and no dictionary", () => {
    expect(rhymeKind("night", "Night", dictionary)).toBeNull();
    expect(rhymeKind("night", "day", dictionary)).toBeNull();
    expect(rhymeKind("night", "light", undefined)).toBeNull();
  });

  it("uses overrides and numbers", () => {
    expect(rhymeKind("shawty", "forty", dictionary)).toBe("perfect");
    expect(rhymeKind("24/7", "heaven", dictionary)).toBe("perfect");
  });
});

describe("multiRhymeLength", () => {
  it("chains vowel matches across word boundaries", () => {
    expect(multiRhymeLength("we in the parking lot", "you gotta harder stop", dictionary)).toBeGreaterThanOrEqual(2);
    expect(multiRhymeLength("I been on the late bus", "watch the city wake up", dictionary)).toBe(2);
    expect(multiRhymeLength("got the money", "sweet like honey", dictionary)).toBe(2);
  });

  it("ignores trailing ad-libs", () => {
    expect(multiRhymeLength("got the money (yeah)", "sweet like honey (uh, what)", dictionary)).toBe(2);
  });

  it("is 0 for lines that don't rhyme or without a dictionary", () => {
    expect(multiRhymeLength("say my name", "hold me close", dictionary)).toBe(0);
    expect(multiRhymeLength("money", "honey", undefined)).toBe(0);
  });
});
