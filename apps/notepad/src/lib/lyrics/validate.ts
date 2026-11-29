import { GENRES, SECTION_KINDS, type SuggestRequest } from "./types";

const MAX_TEXT = 20_000;

function str(v: unknown, max = MAX_TEXT): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}

function strList(v: unknown, maxItems: number): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, maxItems).map((s) => s.slice(0, 300)) : [];
}

function positiveInt(v: unknown, max: number): number | null {
  return typeof v === "number" && Number.isInteger(v) && v > 0 && v <= max ? v : null;
}

function oneOf<T extends string>(v: unknown, options: readonly T[], fallback: T): T {
  return options.includes(v as T) ? (v as T) : fallback;
}

/** Parses an untrusted /api/suggest body. Unknown or malformed fields fall back to safe defaults. */
export function parseSuggestRequest(body: unknown): SuggestRequest {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  return {
    mode: b.mode === "full" ? "full" : "fast",
    before: str(b.before),
    after: str(b.after),
    genre: oneOf(b.genre, GENRES, "open"),
    section: oneOf(b.section, SECTION_KINDS, "verse"),
    targetSyllables: positiveInt(b.targetSyllables, 40),
    rhymeTarget: str(b.rhymeTarget, 40).trim() || null,
    bpm: positiveInt(b.bpm, 300),
    brief: str(b.brief, 2000),
    styleCard: str(b.styleCard, 3000),
    voiceLines: strList(b.voiceLines, 40),
    rejected: strList(b.rejected, 15),
    model: typeof b.model === "string" ? b.model : undefined,
  };
}
