import { isLabelLine } from "./context";
import { overlapsReference } from "./candidates";

export type ReferenceExcerpt = { title: string; artist: string; lines: string[] };

/**
 * Genius pages sometimes prepend contributor counts, translations and the "About" blurb
 * to the lyrics. Keep only what follows that header block.
 */
export function cleanGeniusLyrics(raw: string): string[] {
  let lines = raw.split("\n").map((l) => l.trim());
  const firstLabel = lines.findIndex(isLabelLine);
  const lyricsHeader = lines.findIndex((l) => /lyrics$/i.test(l) && l.length < 160);
  if (firstLabel > 0 && firstLabel < 40) lines = lines.slice(firstLabel);
  else if (lyricsHeader >= 0 && lyricsHeader < 10) lines = lines.slice(lyricsHeader + 1);
  return lines.filter(
    (l) =>
      l &&
      !isLabelLine(l) &&
      !/contributors?|translations|read more|embed$|you might also like/i.test(l),
  );
}

export const ARTISTS_SCHEMA = {
  type: "object",
  properties: { artists: { type: "array", items: { type: "string" } } },
  required: ["artists"],
  additionalProperties: false,
} as const;

export const ARTISTS_SYSTEM = `You read a songwriter's inspiration brief and list the real recording artists it names or clearly points to, at most three, spelled the way they are credited. Return an empty list when it names none.`;

export const STYLE_SCHEMA = {
  type: "object",
  properties: { card: { type: "string" } },
  required: ["card"],
  additionalProperties: false,
} as const;

export const STYLE_SYSTEM = `You write style cards for a songwriter. A style card describes how an artist's lyrics work so a co-writer can match the feel without copying anything.

Write these labelled lines, each one or two short sentences, concrete and specific to this artist:
Voice: who is speaking and how (persona, attitude, who they talk to)
Subjects: what the songs keep coming back to
Vocabulary: register, slang and regional terms, profanity level
Rhyme: density, multisyllabic and internal rhyme habits, where rhymes land
Flow: line and bar length, pacing, pauses, repetition
Signatures: ad-libs, recurring devices, hook habits
Avoid: what would sound wrong for this artist

Never quote, paraphrase or reconstruct any lyric, title or famous line. Reference excerpts, when given, are for analysis only. Keep the card under 170 words. If the brief names no artist, describe the sound the brief asks for instead.`;

export function styleUserPrompt(brief: string, excerpts: ReferenceExcerpt[]): string {
  const refs = excerpts
    .map((e) => `<excerpt song="${e.title}" artist="${e.artist}">\n${e.lines.join("\n")}\n</excerpt>`)
    .join("\n");
  return `<brief>\n${brief}\n</brief>${refs ? `\n\n<references note="analysis only, never quote">\n${refs}\n</references>` : ""}\n\nWrite the style card.`;
}

/** Drops any card line that shares a five-word run with the reference lyrics. */
export function stripQuotedLines(card: string, excerpts: ReferenceExcerpt[]): string {
  const refs = excerpts.map((e) => e.lines.join("\n"));
  return card
    .split("\n")
    .filter((l) => !overlapsReference(l, refs))
    .join("\n")
    .trim();
}
