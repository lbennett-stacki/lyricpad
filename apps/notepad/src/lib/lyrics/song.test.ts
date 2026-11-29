import { describe, expect, it } from "vitest";
import { flagDraft, missingLines, parseSongRequest, songSystemPrompt, songText, songUserPrompt } from "./song";

describe("whole-song drafts", () => {
  it("turns model sections into labelled pad text", () => {
    const text = songText({
      sections: [
        { label: "[Verse 1]", lines: ["  first   line ", "", "second line"] },
        { label: "Hook", lines: ["keep the key", "[Hook]"] },
        { label: "Empty", lines: [] },
      ],
    });
    expect(text).toBe("[Verse 1]\nfirst line\nsecond line\n\n[Hook]\nkeep the key");
    expect(songText({ nope: 1 })).toBe("");
  });

  it("finds the writer's lines a draft dropped or changed, ignoring labels and punctuation", () => {
    const existing = "[Verse 1]\nIt's 3:12, you sent a voice note\nYou still got my spare key";
    const kept = "[Verse 1]\nits 312 you sent a voice note\nYou still got my spare key!\nnew line";
    expect(missingLines(existing, kept)).toEqual([]);
    expect(missingLines(existing, "[Verse 1]\nYou still got my spare key")).toEqual(["It's 3:12, you sent a voice note"]);
  });

  it("flags stock imagery and lines copied from other pads", () => {
    const draft = "[Hook]\nneon on the dashboard\ncorner store light flicker like it know me\nfresh line";
    const flags = flagDraft(draft, "rnb", "", ["corner store light flicker like it know me"]);
    expect(flags).toEqual([
      { line: 1, reason: "stock: neon" },
      { line: 2, reason: "copied from another pad" },
    ]);
    expect(flagDraft("my neon sign", "rnb", "I kept the neon sign", [])).toEqual([]);
  });

  it("sends structure, existing lines, the previous draft and the note", () => {
    const user = songUserPrompt(
      parseSongRequest({ genre: "rnb", bpm: 70, brief: "Spare Key", existing: "line one", note: "shorter hook", previous: "old draft" }),
    );
    expect(user).toContain("Pre-Hook (4 lines)");
    expect(user).toContain("<tempo>70 bpm</tempo>");
    expect(user).toContain("<existing>\nline one\n</existing>");
    expect(user).toContain("old draft");
    expect(user).toContain("<note>\nshorter hook\n</note>");
    expect(user).toContain("Finish this song.");
    expect(songSystemPrompt("rnb")).toContain("whole R&B song");
    expect(songSystemPrompt("rnb")).toContain("word for word");
  });
});
