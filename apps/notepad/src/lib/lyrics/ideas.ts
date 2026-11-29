import { GENRE_AVOID, STOCK_IMAGERY } from "./prompt";
import { GENRES, type Genre } from "./types";

/** A starting point for a new track: what it is about and how it should sound. Never lyrics. */
export type TrackIdea = {
  title: string;
  /** One or two sentences: who is talking, to whom, and what just happened. */
  premise: string;
  /** Concrete, photographable things the song can use. */
  details: string[];
  /** The sound in words, including reference artists. */
  sound: string;
  bpm: number | null;
};

export type IdeasRequest = {
  genre: Genre;
  /** Whatever the writer already typed as a brief; ideas lean that way when it is set. */
  steer: string;
  /** Titles already shown this session, so a new batch does not repeat them. */
  seen: string[];
  /** A sample of the writer's own lines, so subjects and register fit them. */
  voiceLines: string[];
};

export type IdeasResponse = { ideas: TrackIdea[]; model: string };

export const IDEAS_COUNT = 6;

const GENRE_NOTES: Record<Genre, string> = {
  rap: "rap: situations with stakes, places and money and people named; tempo usually 70–100 or 130–160 bpm",
  rnb: "R&B: one person talking to one other person, late at night, including the unflattering part; tempo usually 60–95 bpm",
  pop: "pop: one clear idea that can become a title hook; tempo usually 95–125 bpm",
  open: "any genre: follow the writer's lines and steer",
};

export function ideasSystemPrompt(genre: Genre): string {
  return `You pitch starting points for new songs to a songwriter. Each idea is a situation they could write from, not lyrics.

Genre: ${GENRE_NOTES[genre]}.

Each idea has:
- title: two to four words, plain, something a person would say. No colons, no "ode", no "anthem".
- premise: one or two sentences. Who is talking, to whom, and what just happened. A specific moment, not a theme.
- details: four concrete things the song can use, each something you could photograph or hear (an object, a place, a time, an amount, a message). No abstract nouns.
- sound: one sentence on delivery and production, naming one or two real reference artists.
- bpm: a tempo that fits, or null.

Make the ideas different from each other in situation, mood and setting. Avoid these: ${[...STOCK_IMAGERY, ...GENRE_AVOID[genre]].join(", ")}, and premises about "finding yourself", "rising up" or "the journey". Never write lyric lines, quotes from songs or rhymes.

Return JSON matching the schema with exactly ${IDEAS_COUNT} ideas.`;
}

export function ideasUserPrompt(req: IdeasRequest): string {
  const parts: string[] = [];
  if (req.steer.trim()) parts.push(`<steer>\n${req.steer.trim()}\n</steer>`);
  if (req.voiceLines.length) {
    parts.push(`<writer_lines note="their own lines, for subject matter and register; do not reuse">\n${req.voiceLines.join("\n")}\n</writer_lines>`);
  }
  if (req.seen.length) parts.push(`<already_pitched>\n${req.seen.join("\n")}\n</already_pitched>`);
  parts.push(`Pitch ${IDEAS_COUNT} new ideas${req.seen.length ? " that are not close to the ones already pitched" : ""}.`);
  return parts.join("\n\n");
}

export const IDEAS_SCHEMA = {
  type: "object",
  properties: {
    ideas: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          premise: { type: "string" },
          details: { type: "array", items: { type: "string" } },
          sound: { type: "string" },
          bpm: { type: ["integer", "null"] },
        },
        required: ["title", "premise", "details", "sound", "bpm"],
        additionalProperties: false,
      },
    },
  },
  required: ["ideas"],
  additionalProperties: false,
} as const;

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Keeps well-formed ideas from model output, drops repeats of titles already seen. */
export function parseIdeas(raw: unknown, seen: string[]): TrackIdea[] {
  const list = (raw as { ideas?: unknown })?.ideas;
  if (!Array.isArray(list)) return [];
  const taken = new Set(seen.map((t) => t.toLowerCase()));
  const out: TrackIdea[] = [];
  for (const item of list) {
    const i = (item ?? {}) as Record<string, unknown>;
    const idea: TrackIdea = {
      title: text(i.title, 60),
      premise: text(i.premise, 400),
      details: (Array.isArray(i.details) ? i.details : []).map((d) => text(d, 120)).filter(Boolean).slice(0, 6),
      sound: text(i.sound, 300),
      bpm: typeof i.bpm === "number" && Number.isInteger(i.bpm) && i.bpm >= 40 && i.bpm <= 220 ? i.bpm : null,
    };
    const key = idea.title.toLowerCase();
    if (!idea.title || !idea.premise || taken.has(key)) continue;
    taken.add(key);
    out.push(idea);
  }
  return out;
}

/** The inspiration brief an idea turns into: premise, details and sound, in the writer's brief box. */
export function briefFromIdea(idea: TrackIdea): string {
  return [
    `"${idea.title}": ${idea.premise}`,
    idea.details.length ? `Details to use: ${idea.details.join("; ")}.` : "",
    idea.sound,
  ]
    .filter(Boolean)
    .join("\n");
}

export function parseIdeasRequest(body: unknown): IdeasRequest {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const strings = (v: unknown, n: number, max: number) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(-n).map((s) => s.slice(0, max)) : [];
  return {
    genre: GENRES.includes(b.genre as Genre) ? (b.genre as Genre) : "open",
    steer: text(b.steer, 1000),
    seen: strings(b.seen, 60, 60),
    voiceLines: strings(b.voiceLines, 20, 200),
  };
}
