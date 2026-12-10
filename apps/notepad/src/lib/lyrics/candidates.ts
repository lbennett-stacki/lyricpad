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

const STOP = new Set(
  "the and but for you your you're yours i'm i've i'll i'd she her he him his they them their we our was were are not ain't don't didn't can't won't that this with what when then than just still like into from out off all got get gon gonna wanna had has have been on in at to of it it's me my mine so up no oh yeah baby".split(" "),
);

/** Content words, crudely singularised, for telling two candidates apart. */
export function contentWords(text: string): Set<string> {
  return new Set(
    words(text)
      .filter((w) => w.length > 2 && !STOP.has(w))
      .map((w) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w)),
  );
}

/** Score lost per content word a candidate shares with one already picked. */
const SHARED_WORD_PENALTY = 2;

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
      score += kind ? 2 : -2; // perfect and slant count the same: the prompt prefers slant
    }
    scored.push({ c: { text, strategy }, score, order });
  });

  // Greedy pick: each round takes the best candidate after a penalty for words it shares with
  // those already taken, so five options are five ideas. Words from the pad don't count.
  const shared = contentWords(input.writerText);
  const pool = scored.map((s) => ({ ...s, words: [...contentWords(s.c.text)].filter((w) => !shared.has(w)) }));
  const taken = new Set<string>();
  const picked: Candidate[] = [];
  while (picked.length < input.limit && pool.length) {
    const adjusted = (s: (typeof pool)[number]) =>
      s.score - SHARED_WORD_PENALTY * s.words.filter((w) => taken.has(w)).length;
    pool.sort((a, b) => adjusted(b) - adjusted(a) || a.order - b.order);
    const best = pool.shift()!;
    best.words.forEach((w) => taken.add(w));
    picked.push(best.c);
  }
  return picked;
}
