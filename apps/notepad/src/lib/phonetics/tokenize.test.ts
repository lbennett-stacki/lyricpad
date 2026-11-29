import { describe, expect, it } from "vitest";
import { isSectionLabel, lyricTokens, tokenize } from "./tokenize";

const texts = (line: string) => tokenize(line).map((t) => t.text);

describe("tokenize", () => {
  it("keeps internal and elided apostrophes and strips punctuation", () => {
    expect(texts(`"Y'all know, I'ma ride 'cause we ain't goin' home!"`)).toEqual([
      "Y'all",
      "know",
      "I'ma",
      "ride",
      "'cause",
      "we",
      "ain't",
      "goin'",
      "home",
    ]);
  });

  it("drops quote marks that aren't elisions", () => {
    expect(texts("she said 'hello' twice")).toEqual(["she", "said", "hello", "twice"]);
  });

  it("keeps number-ish tokens whole", () => {
    expect(texts("24/7, $500 on 808s and 2,000 9mm")).toEqual([
      "24/7",
      "$500",
      "on",
      "808s",
      "and",
      "2,000",
      "9mm",
    ]);
  });

  it("reports offsets into the original line", () => {
    const line = "  'cause, (yeah!)";
    for (const t of tokenize(line)) {
      expect(line.slice(t.start, t.end)).toBe(t.text);
    }
    expect(texts(line)).toEqual(["'cause", "yeah"]);
  });

  it("treats ad-libs as words, but lyricTokens drops trailing ones", () => {
    expect(texts("run it up (run it up)")).toEqual(["run", "it", "up", "run", "it", "up"]);
    expect(lyricTokens("run it up (run it) (yeah)").map((t) => t.text)).toEqual([
      "run",
      "it",
      "up",
    ]);
    expect(lyricTokens("(yeah)").map((t) => t.text)).toEqual(["yeah"]);
  });

  it("recognizes section labels and gives them no tokens", () => {
    expect(isSectionLabel("[Verse 1]")).toBe(true);
    expect(isSectionLabel("  [Hook] ")).toBe(true);
    expect(isSectionLabel("[Hook] yeah")).toBe(false);
    expect(tokenize("[Verse 1]")).toEqual([]);
  });
});
