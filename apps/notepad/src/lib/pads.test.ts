import { describe, expect, it } from "vitest";
import { collectVoiceLines, parseStoredPad } from "./pads";

describe("parseStoredPad", () => {
  it("reads a bare-string pad", () => {
    expect(parseStoredPad("just lyrics").content).toBe("just lyrics");
  });

  it("splits an old inspiration blob back to the brief and drops the pasted lyrics", () => {
    const old = JSON.stringify({
      content: "x",
      inspiration: "Bryson Tiller\n\nEnhanced description\n\n### Lyrics from \"Song\"\nlyric",
    });
    const pad = parseStoredPad(old);
    expect(pad.brief).toBe("Bryson Tiller");
    expect(pad.styleCard).toBe("");
    expect(pad.settings.genre).toBe("rap");
  });

  it("keeps a current pad as stored", () => {
    const pad = parseStoredPad(
      JSON.stringify({ content: "x", inspiration: "brief\n\nmore brief", styleCard: "card", settings: { genre: "rnb", bpm: 70 } }),
    );
    expect(pad).toMatchObject({ brief: "brief\n\nmore brief", styleCard: "card", settings: { genre: "rnb", bpm: 70, lockSyllables: null } });
  });
});

describe("collectVoiceLines", () => {
  const pads = [
    { id: "cur", updatedAt: "2026-11-29", content: "current pad line", genre: "rap" },
    { id: "a", updatedAt: "2026-11-01", content: "[Hook]\nold rap line\n\nanother rap line", genre: "rap" },
    { id: "b", updatedAt: "2026-11-20", content: "newer rnb line", genre: "rnb" },
  ];

  it("excludes the current pad and labels, and prefers the same genre", () => {
    expect(collectVoiceLines(pads, "cur", "rap")).toEqual(["old rap line", "another rap line", "newer rnb line"]);
  });

  it("stops at the limit", () => {
    expect(collectVoiceLines(pads, "cur", "rnb", 2)).toEqual(["newer rnb line", "old rap line"]);
  });
});
