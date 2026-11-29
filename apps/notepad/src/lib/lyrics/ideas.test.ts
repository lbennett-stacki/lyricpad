import { describe, expect, it } from "vitest";
import { briefFromIdea, ideasSystemPrompt, ideasUserPrompt, parseIdeas, parseIdeasRequest } from "./ideas";

describe("track ideas", () => {
  it("keeps well-formed ideas, clamps bpm, and drops titles already pitched", () => {
    const raw = {
      ideas: [
        { title: "Spare Key", premise: "He still has her key.", details: ["key ring", "", "3:12 voice note"], sound: "Low, half-sung.", bpm: 70 },
        { title: "spare key", premise: "Duplicate title.", details: [], sound: "", bpm: 70 },
        { title: "Old Title", premise: "Seen before.", details: [], sound: "", bpm: 90 },
        { title: "", premise: "No title.", details: [], sound: "", bpm: 90 },
        { title: "Night Bus", premise: "Last bus home.", details: ["bus pass"], sound: "Sparse.", bpm: 999 },
      ],
    };
    const ideas = parseIdeas(raw, ["Old Title"]);
    expect(ideas.map((i) => i.title)).toEqual(["Spare Key", "Night Bus"]);
    expect(ideas[0].details).toEqual(["key ring", "3:12 voice note"]);
    expect(ideas[1].bpm).toBeNull();
    expect(parseIdeas({ nope: true }, [])).toEqual([]);
  });

  it("turns an idea into a brief the style card can use", () => {
    const brief = briefFromIdea({
      title: "Spare Key",
      premise: "He still has her key.",
      details: ["key ring", "3:12 voice note"],
      sound: "Low, half-sung, like Brent Faiyaz.",
      bpm: 70,
    });
    expect(brief).toBe('"Spare Key": He still has her key.\nDetails to use: key ring; 3:12 voice note.\nLow, half-sung, like Brent Faiyaz.');
  });

  it("sends the steer, the writer's lines and the titles to avoid", () => {
    const user = ideasUserPrompt({ genre: "rnb", steer: "more petty", seen: ["Spare Key"], voiceLines: ["my own line"] });
    expect(user).toContain("<steer>\nmore petty\n</steer>");
    expect(user).toContain("my own line");
    expect(user).toContain("<already_pitched>\nSpare Key\n</already_pitched>");
    expect(ideasSystemPrompt("rnb")).toContain("R&B");
    expect(ideasSystemPrompt("rnb")).toContain("boundaries");
  });

  it("parses untrusted requests safely", () => {
    expect(parseIdeasRequest({ genre: "metal", seen: [1, "a"], steer: 5 })).toEqual({
      genre: "open",
      steer: "",
      seen: ["a"],
      voiceLines: [],
    });
  });
});
