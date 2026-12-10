import { describe, expect, it } from "vitest";
import { autoRhymeTarget, caretContext, lastWord, resolveTargets, sectionKindFromLabel } from "./context";
import { cleanCandidate, contentWords, filterCandidates, overlapsReference, stockHits } from "./candidates";
import { buildSystemPrompt, buildUserPrompt, pickMoves, POOL_SIZE } from "./prompt";
import { cleanGeniusLyrics, stripQuotedLines } from "./style";
import { parseSuggestRequest } from "./validate";
import type { SuggestRequest } from "./types";

const words = (line: string) => line.split(/\s+/).filter(Boolean).length;

describe("caret context", () => {
  it("finds the section from the nearest label above the caret", () => {
    const before = "[Verse 1]\none\ntwo\n[Hook]\nsay my name\n";
    const ctx = caretContext(before);
    expect(ctx.section).toBe("hook");
    expect(ctx.sectionLines).toEqual(["say my name"]);
    expect(ctx.partial).toBe("");
  });

  it("maps label names to section kinds", () => {
    expect(sectionKindFromLabel("Pre-Chorus")).toBe("prehook");
    expect(sectionKindFromLabel("Chorus x2")).toBe("hook");
    expect(sectionKindFromLabel("Verse 2: Guest")).toBe("verse");
    expect(sectionKindFromLabel("Bridge")).toBe("bridge");
  });

  it("rhymes the second line of each couplet with the first", () => {
    expect(autoRhymeTarget(caretContext("[Verse]\nI been on the late bus\n"))).toBe("bus");
    expect(autoRhymeTarget(caretContext("[Verse]\none bus\ntwo fuss\n"))).toBeNull();
  });

  it("ignores a trailing ad-lib when finding the end word", () => {
    expect(lastWord("pull up to the light (yeah)")).toBe("light");
  });

  it("uses locks over the automatic targets", () => {
    const t = resolveTargets("[Verse]\na b c\n", words, { lockSyllables: 11, pinnedRhyme: "night" });
    expect(t).toEqual({ section: "verse", targetSyllables: 11, rhymeTarget: "night" });
  });

  it("takes the median syllable count of the last four lines", () => {
    const before = "a\na b\na b c\na b c d\na b c d e f g h\n";
    expect(resolveTargets(before, words, { lockSyllables: null, pinnedRhyme: null }).targetSyllables).toBe(4);
  });
});

describe("candidate cleanup", () => {
  it("keeps only the new words of a partial line, without regex surprises", () => {
    expect(cleanCandidate("(oh I been waiting all night", "(oh I been")).toBe("waiting all night");
    expect(cleanCandidate('"Late bus again"\nsecond line', "")).toBe("Late bus again");
  });

  it("drops lines that copy a reference or repeat the writer", () => {
    const out = filterCandidates({
      raw: [
        { text: "we was counting every dollar in the back", strategy: "natural" },
        { text: "I been on the late bus", strategy: "image" },
        { text: "fresh line about the corner store", strategy: "flip" },
      ],
      partial: "",
      genre: "rap",
      targetSyllables: null,
      rhymeTarget: null,
      writerText: "I been on the late bus",
      references: ["and we was counting every dollar in the back room"],
      rejected: [],
      limit: 5,
    });
    expect(out.map((c) => c.text)).toEqual(["fresh line about the corner store"]);
  });

  it("ranks stock imagery below concrete lines, unless the writer used it", () => {
    const raw = [
      { text: "neon echoes in the city lights", strategy: "natural" },
      { text: "two-fifteen and the Sprinter still running", strategy: "image" },
    ];
    const base = { raw, partial: "", genre: "rap" as const, targetSyllables: null, rhymeTarget: null, references: [], rejected: [], limit: 2 };
    expect(filterCandidates({ ...base, writerText: "" })[0].strategy).toBe("image");
    expect(stockHits("neon echoes", "rap", "my neon sign")).toEqual(["echoes"]);
  });

  it("prefers candidates that land the rhyme and the syllable target", () => {
    const out = filterCandidates(
      {
        raw: [
          { text: "and nobody called me back", strategy: "natural" },
          { text: "still waiting on the bus that never stops for us", strategy: "internal" },
        ],
        partial: "",
        genre: "rap",
        targetSyllables: 10,
        rhymeTarget: "fuss",
        writerText: "",
        references: [],
        rejected: [],
        limit: 2,
      },
      { countSyllables: words, rhymeKind: (a, b) => (a.endsWith("us") && b.endsWith("uss") ? "perfect" : null) },
    );
    expect(out[0].strategy).toBe("internal");
  });

  it("never re-offers a rejected line", () => {
    const out = filterCandidates({
      raw: [{ text: "Late bus again!", strategy: "natural" }],
      partial: "",
      genre: "rap",
      targetSyllables: null,
      rhymeTarget: null,
      writerText: "",
      references: [],
      rejected: ["late bus again"],
      limit: 1,
    });
    expect(out).toEqual([]);
  });

  it("keeps five different ideas, not five lines about the same thing", () => {
    const out = filterCandidates({
      raw: [
        { text: "your spare key still on my ring", strategy: "natural" },
        { text: "left the key under the mat for you", strategy: "image" },
        { text: "I want you gone and I want you here", strategy: "plain" },
      ],
      partial: "",
      genre: "rnb",
      targetSyllables: null,
      rhymeTarget: null,
      writerText: "",
      references: [],
      rejected: [],
      limit: 2,
    });
    expect(out.map((c) => c.strategy)).toEqual(["natural", "plain"]);
  });

  it("lets candidates share words the pad already uses", () => {
    const out = filterCandidates({
      raw: [
        { text: "ring it one more time", strategy: "natural" },
        { text: "let it ring till Monday", strategy: "time" },
      ],
      partial: "",
      genre: "rnb",
      targetSyllables: null,
      rhymeTarget: null,
      writerText: "Said I'd let it ring",
      references: [],
      rejected: [],
      limit: 2,
    });
    expect(out.map((c) => c.strategy)).toEqual(["natural", "time"]);
    expect(contentWords("Keys, phones and the keys")).toEqual(new Set(["key", "phone"]));
  });

  it("detects five-word overlaps only", () => {
    expect(overlapsReference("one two three four", ["one two three four five"])).toBe(false);
    expect(overlapsReference("x one two three four five", ["one two three four five y"])).toBe(true);
  });
});

describe("prompt", () => {
  const req: SuggestRequest = {
    mode: "full",
    before: "[Verse]\nI been on the late bus\nwatching",
    after: "\n[Hook]\nsay my name",
    genre: "rnb",
    section: "verse",
    targetSyllables: 9,
    rhymeTarget: "bus",
    bpm: 72,
    brief: "Bryson Tiller",
    styleCard: "Voice: low-key, talking to one person.",
    voiceLines: ["my own old line"],
    rejected: ["a line they hated"],
  };

  it("puts the caret marker between before and after", () => {
    const user = buildUserPrompt(req, 2);
    expect(user).toContain("watching[CURSOR]\n[Hook]");
    expect(user).toContain('rhyme for "bus"');
    expect(user).toContain("the existing part has 2");
    expect(user).toContain("<voice>\nmy own old line\n</voice>");
    expect(user).toContain("<rejected>\na line they hated\n</rejected>");
    expect(user).toContain('unfinished: "watching"');
  });

  it("asks for the opening line on an empty pad and omits empty blocks", () => {
    const user = buildUserPrompt({ ...req, before: "", after: "", voiceLines: [], rejected: [], brief: "", styleCard: "" }, 0);
    expect(user).toContain("Write the opening line.");
    expect(user).not.toContain("<voice>");
    expect(user).not.toContain("<style>");
  });

  it("draws a fresh set of moves, always starting with natural", () => {
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const moves = pickMoves(random);
    expect(moves).toHaveLength(POOL_SIZE);
    expect(moves[0]).toBe("natural");
    expect(new Set(moves).size).toBe(POOL_SIZE);
    expect(pickMoves(random)).not.toEqual(moves);
    expect(buildUserPrompt(req, 2, moves)).toContain(`<moves>\nnatural\n${moves[1]}\n${moves[2]}`);
    expect(buildUserPrompt(req, 2)).not.toContain("<moves>");
  });

  it("carries genre craft and the avoid list in a stable system prompt", () => {
    const sys = buildSystemPrompt("rnb", "full");
    expect(sys).toContain("Written to be sung");
    expect(sys).toContain("boundaries");
    expect(sys).toContain("breath:");
    expect(buildSystemPrompt("rap", "fast")).toContain("exactly one candidate");
    expect(buildSystemPrompt("rap", "full")).toBe(buildSystemPrompt("rap", "full"));
  });
});

describe("style card", () => {
  it("strips the Genius header block", () => {
    const raw = "12 ContributorsTranslationsEnglishSong Lyrics\nThis song is about stuff… Read More\n[Intro]\nline one\nline two\n[Hook]\nhook line";
    expect(cleanGeniusLyrics(raw)).toEqual(["line one", "line two", "hook line"]);
  });

  it("removes card lines that quote the excerpts", () => {
    const card = "Voice: calm and direct\nSignatures: says we was counting every dollar in the back";
    const excerpts = [{ title: "t", artist: "a", lines: ["we was counting every dollar in the back"] }];
    expect(stripQuotedLines(card, excerpts)).toBe("Voice: calm and direct");
  });
});

describe("request parsing", () => {
  it("falls back to safe defaults for junk input", () => {
    const r = parseSuggestRequest({ mode: "x", genre: "metal", targetSyllables: -3, bpm: 9000, voiceLines: [1, "ok"] });
    expect(r).toMatchObject({ mode: "fast", genre: "open", targetSyllables: null, bpm: null, voiceLines: ["ok"] });
    expect(parseSuggestRequest(null).before).toBe("");
  });
});
