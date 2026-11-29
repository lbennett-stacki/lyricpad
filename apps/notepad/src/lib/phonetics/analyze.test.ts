import { dictionary } from "cmu-pronouncing-dictionary";
import { describe, expect, it } from "vitest";
import { analyzeLines, internalRhymes } from "./analyze";

const SONG = [
  "[Verse]",
  "I been on the late bus",
  "watch the city wake up",
  "[Hook]",
  "say my name",
  "feel the same",
];

describe("analyzeLines", () => {
  it("assigns end-rhyme letters per section, grouping slant with perfect", () => {
    const result = analyzeLines(SONG, dictionary);
    expect(result.map((l) => l.scheme)).toEqual([null, "A", "A", null, "A", "A"]);
    expect(result.map((l) => l.endWord)).toEqual([null, "bus", "up", null, "name", "same"]);
    expect(result.map((l) => l.multi)).toEqual([0, 0, 2, 0, 0, 1]);
  });

  it("gives labels and empty lines no syllables or scheme", () => {
    const [label, empty, line] = analyzeLines(["[Hook]", "   ", "night"], dictionary);
    expect(label).toEqual({
      isLabel: true,
      syllables: 0,
      stress: "",
      endWord: null,
      scheme: null,
      multi: 0,
    });
    expect(empty.scheme).toBeNull();
    expect(empty.syllables).toBe(0);
    expect(line.scheme).toBe("A");
  });

  it("gives non-rhyming lines new letters and ignores trailing ad-libs", () => {
    const result = analyzeLines(
      ["ride tonight (skrrt)", "hold it down", "under the light", "in the town (yeah)"],
      dictionary,
    );
    expect(result.map((l) => l.scheme)).toEqual(["A", "B", "A", "B"]);
    expect(result[0].endWord).toBe("tonight");
  });

  it("returns syllables only without a dictionary", () => {
    const result = analyzeLines(SONG);
    expect(result.map((l) => l.scheme)).toEqual([null, null, null, null, null, null]);
    expect(result.map((l) => l.multi)).toEqual([0, 0, 0, 0, 0, 0]);
    expect(result[4].syllables).toBe(3);
  });
});

describe("internalRhymes", () => {
  it("finds rhyming words within two lines and numbers families by first appearance", () => {
    const lines = ["late night, bright light", "they fight for the mic"];
    const spans = internalRhymes(lines, dictionary);
    const words = spans.map((s) => [lines[s.line].slice(s.start, s.end), s.family]);
    expect(words).toEqual([
      ["late", 0],
      ["night", 1],
      ["bright", 1],
      ["light", 1],
      ["they", 0],
      ["fight", 1],
      ["mic", 1],
    ]);
  });

  it("skips stopwords, short words, distant lines and other sections", () => {
    const lines = ["night", "x", "x", "light", "[Hook]", "fight"];
    expect(internalRhymes(lines, dictionary)).toEqual([]);
    expect(internalRhymes(["the me so", "be we"], dictionary)).toEqual([]);
  });

  it("is empty without a dictionary", () => {
    expect(internalRhymes(["night light"], undefined)).toEqual([]);
  });
});
