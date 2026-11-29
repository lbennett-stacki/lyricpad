import type { Candidate, Genre, Strategy } from "./types";
import { STRATEGIES } from "./types";
import { GENRE_AVOID, STOCK_IMAGERY } from "./prompt";
import { lastWord } from "./context";

/** Turns raw model text into one clean line. For a partial line, strips any repeat of the existing words. */
export function cleanCandidate(raw: string, partial: string): string {
  let text = (raw.split("\n").find((l) => l.trim()) ?? "")
    .replace(/\[CURSOR\]/g, "")
    .replace(/^\s*[-*•]\s+/, "")
    .trim()
    .replace(/^["“”']+|["“”']+$/g, "")
    .replace(/\s+/g, " ");

  const head = partial.trim();
  if (head && text.toLowerCase().startsWith(head.toLowerCase())) {
    text = text.slice(head.length).trimStart();
  }
  return text;
}

function words(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
}

function shingles(text: string, n: number): Set<string> {
  const w = words(text);
  const out = new Set<string>();
  for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n).join(" "));
  return out;
}

/** True when the candidate shares a run of `n` words with any reference text. */
export function overlapsReference(candidate: string, references: string[], n = 5): boolean {
  const mine = shingles(candidate, n);
  if (!mine.size) return false;
  return references.some((ref) => [...shingles(ref, n)].some((s) => mine.has(s)));
}

/** Stock phrases from the avoid lists that the writer has not used themselves. */
export function stockHits(candidate: string, genre: Genre, writerText: string): string[] {
  const lower = ` ${words(candidate).join(" ")} `;
  const writer = ` ${words(writerText).join(" ")} `;
  return [...STOCK_IMAGERY, ...GENRE_AVOID[genre]].filter(
    (p) => lower.includes(` ${p} `) && !writer.includes(` ${p} `),
  );
}

export type RankTools = {
  countSyllables?: (line: string) => number;
  rhymeKind?: (a: string, b: string) => "perfect" | "slant" | null;
};

export type FilterInput = {
  raw: { text: string; strategy: string }[];
  partial: string;
  genre: Genre;
  targetSyllables: number | null;
  rhymeTarget: string | null;
  /** Everything the writer wrote: the pad and their voice lines. Lines here are never re-offered. */
  writerText: string;
  /** Reference lyrics the model saw. A five-word overlap drops the candidate. */
  references: string[];
  rejected: string[];
  limit: number;
};

const normalize = (t: string) => words(t).join(" ");

export function filterCandidates(input: FilterInput, tools: RankTools = {}): Candidate[] {
  const seen = new Set(input.rejected.map(normalize));
  const writerLines = new Set(input.writerText.split("\n").map(normalize).filter(Boolean));
  const scored: { c: Candidate; score: number; order: number }[] = [];

  input.raw.forEach((r, order) => {
    const text = cleanCandidate(r.text, input.partial);
    const key = normalize(text);
    if (!key || seen.has(key) || writerLines.has(key)) return;
    if (overlapsReference(text, input.references)) return;
    seen.add(key);

    const strategy: Strategy = (STRATEGIES as readonly string[]).includes(r.strategy)
      ? (r.strategy as Strategy)
      : "natural";

    let score = 0;
    score -= 3 * stockHits(text, input.genre, input.writerText).length;

    const fullLine = `${input.partial} ${text}`.trim();
    if (input.targetSyllables && tools.countSyllables) {
      const off = Math.abs(tools.countSyllables(fullLine) - input.targetSyllables);
      score -= Math.max(0, off - 2);
    }
    if (input.rhymeTarget && tools.rhymeKind) {
      const end = lastWord(fullLine);
      const kind = end ? tools.rhymeKind(end, input.rhymeTarget) : null;
      if (kind) score += 2; // perfect and slant count the same: the prompt prefers slant
    }
    scored.push({ c: { text, strategy }, score, order });
  });

  return scored
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, input.limit)
    .map((s) => s.c);
}
