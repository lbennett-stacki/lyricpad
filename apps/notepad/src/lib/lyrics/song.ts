import { stockHits } from "./candidates";
import { isLabelLine } from "./context";
import { craftGuide } from "./prompt";
import { GENRES, type Genre } from "./types";

/** Default song shapes: section label and roughly how many lines it gets. */
export const STRUCTURES: Record<Genre, { label: string; lines: number }[]> = {
  rap: [
    { label: "Intro", lines: 2 },
    { label: "Verse 1", lines: 16 },
    { label: "Hook", lines: 8 },
    { label: "Verse 2", lines: 16 },
    { label: "Hook", lines: 8 },
    { label: "Outro", lines: 2 },
  ],
  rnb: [
    { label: "Verse 1", lines: 8 },
    { label: "Pre-Hook", lines: 4 },
    { label: "Hook", lines: 8 },
    { label: "Verse 2", lines: 8 },
    { label: "Pre-Hook", lines: 4 },
    { label: "Hook", lines: 8 },
    { label: "Bridge", lines: 4 },
    { label: "Hook", lines: 8 },
  ],
  pop: [
    { label: "Verse 1", lines: 8 },
    { label: "Pre-Chorus", lines: 4 },
    { label: "Chorus", lines: 8 },
    { label: "Verse 2", lines: 8 },
    { label: "Pre-Chorus", lines: 4 },
    { label: "Chorus", lines: 8 },
    { label: "Bridge", lines: 4 },
    { label: "Chorus", lines: 8 },
  ],
  open: [
    { label: "Verse 1", lines: 8 },
    { label: "Chorus", lines: 6 },
    { label: "Verse 2", lines: 8 },
    { label: "Chorus", lines: 6 },
    { label: "Bridge", lines: 4 },
    { label: "Chorus", lines: 6 },
  ],
};

export type SongRequest = {
  genre: Genre;
  bpm: number | null;
  brief: string;
  styleCard: string;
  /** What is already in the pad. Every line the writer wrote must survive into the draft. */
  existing: string;
  voiceLines: string[];
  /** Free-text direction for this draft, e.g. "shorter hook, angrier second verse". */
  note: string;
  /** The previous draft, when regenerating, so the new one goes somewhere else. */
  previous: string;
};

export type SongResponse = { text: string; model: string };

const SONG_KIND: Record<Genre, string> = { rap: "rap song", rnb: "R&B song", pop: "pop song", open: "song" };

export function songSystemPrompt(genre: Genre): string {
  return `You are drafting a whole ${SONG_KIND[genre]} for a songwriter, in their voice, not yours. They will rewrite it, so give them specific, usable lines.

How to read the request
- <structure> lists the sections and roughly how many lines each gets.
- <style> holds the brief (premise, details, sound) and a description of the reference sound. Use it for the story and feel; never quote other songs.
- <voice> holds the writer's own lines from other songs. Match their diction, slang, spelling, profanity and line length. Never reuse their lines.
- <existing> is what the writer already wrote for this song. <previous_draft> is a draft they passed on. <note> is their direction for this draft.

${craftGuide(genre)}

Writing a whole song
- Follow the structure in <structure> unless the existing lines already set up a different one; keep the labels.
- Every line already in <existing> stays word for word, in its section and order. Write around it and finish it.
- The hook is short and repeatable, and every hook section repeats it with at most small changes. Verses do not restate the hook; verse 2 moves the story on, with new details.
- Build the song from the premise and details in <style>. Use each concrete detail at most once.
- Vary line lengths, put rhymes inside lines as well as at the ends, and use slant and multisyllabic rhyme.

Output
Return JSON matching the schema: the sections in order, each with its label (no brackets) and its lines. Lines are lyric text only, no commentary.`;
}

export function songUserPrompt(req: SongRequest): string {
  const structure = STRUCTURES[req.genre].map((s) => `${s.label} (${s.lines} lines)`).join("\n");
  const style = [req.brief.trim() && `Brief: ${req.brief.trim()}`, req.styleCard.trim()].filter(Boolean).join("\n\n");
  const parts = [
    `<structure>\n${structure}\n</structure>`,
    req.bpm ? `<tempo>${req.bpm} bpm</tempo>` : "",
    style ? `<style>\n${style}\n</style>` : "",
    req.voiceLines.length ? `<voice>\n${req.voiceLines.join("\n")}\n</voice>` : "",
    req.existing.trim() ? `<existing>\n${req.existing.trim()}\n</existing>` : "",
    req.previous.trim() ? `<previous_draft note="the writer asked for another; do not reuse its lines">\n${req.previous.trim()}\n</previous_draft>` : "",
    req.note.trim() ? `<note>\n${req.note.trim()}\n</note>` : "",
    req.existing.trim() ? "Finish this song." : "Write the song.",
  ];
  return parts.filter(Boolean).join("\n\n");
}

export const SONG_SCHEMA = {
  type: "object",
  properties: {
    sections: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          lines: { type: "array", items: { type: "string" } },
        },
        required: ["label", "lines"],
        additionalProperties: false,
      },
    },
  },
  required: ["sections"],
  additionalProperties: false,
} as const;

/** Model sections to pad text: "[Label]" lines, blank line between sections. */
export function songText(raw: unknown): string {
  const sections = (raw as { sections?: unknown })?.sections;
  if (!Array.isArray(sections)) return "";
  return sections
    .map((s) => {
      const sec = (s ?? {}) as { label?: unknown; lines?: unknown };
      const label = typeof sec.label === "string" ? sec.label.replace(/^\[|\]$/g, "").trim() : "";
      const lines = (Array.isArray(sec.lines) ? sec.lines : [])
        .filter((l): l is string => typeof l === "string")
        .map((l) => l.replace(/\s+/g, " ").trim())
        .filter((l) => l && !isLabelLine(l));
      return lines.length ? [label ? `[${label}]` : "", ...lines].filter(Boolean).join("\n") : "";
    })
    .filter(Boolean)
    .join("\n\n");
}

const norm = (l: string) => l.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();

/** The writer's own lyric lines (not labels, not blank) that the draft dropped or changed. */
export function missingLines(existing: string, draft: string): string[] {
  const have = new Set(draft.split("\n").map(norm));
  return existing
    .split("\n")
    .filter((l) => l.trim() && !isLabelLine(l))
    .filter((l) => !have.has(norm(l)));
}

export type LineFlag = { line: number; reason: string };

/** Draft lines worth a second look: stock imagery the writer never used, or a copy of their other pads. */
export function flagDraft(draft: string, genre: Genre, writerText: string, voiceLines: string[]): LineFlag[] {
  const voice = new Set(voiceLines.map(norm));
  const flags: LineFlag[] = [];
  draft.split("\n").forEach((line, i) => {
    if (!line.trim() || isLabelLine(line)) return;
    const hits = stockHits(line, genre, writerText);
    if (hits.length) flags.push({ line: i, reason: `stock: ${hits.join(", ")}` });
    else if (voice.has(norm(line))) flags.push({ line: i, reason: "copied from another pad" });
  });
  return flags;
}

export function parseSongRequest(body: unknown): SongRequest {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
  return {
    genre: GENRES.includes(b.genre as Genre) ? (b.genre as Genre) : "open",
    bpm: typeof b.bpm === "number" && Number.isInteger(b.bpm) && b.bpm > 0 && b.bpm <= 300 ? b.bpm : null,
    brief: s(b.brief, 2000),
    styleCard: s(b.styleCard, 3000),
    existing: s(b.existing, 20_000),
    voiceLines: Array.isArray(b.voiceLines)
      ? b.voiceLines.filter((x): x is string => typeof x === "string").slice(0, 40).map((l) => l.slice(0, 300))
      : [],
    note: s(b.note, 500),
    previous: s(b.previous, 20_000),
  };
}
