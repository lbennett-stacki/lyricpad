import type { SectionKind } from "./types";

const LABEL = /^\s*\[([^\]]*)\]\s*$/;

export function isLabelLine(line: string): boolean {
  return LABEL.test(line);
}

export function sectionKindFromLabel(label: string): SectionKind {
  const l = label.toLowerCase();
  if (/pre[- ]?(hook|chorus)/.test(l)) return "prehook";
  if (/hook|chorus|refrain/.test(l)) return "hook";
  if (/bridge/.test(l)) return "bridge";
  if (/intro/.test(l)) return "intro";
  if (/outro/.test(l)) return "outro";
  return "verse";
}

export type CaretContext = {
  section: SectionKind;
  /** The unfinished text on the caret's line ("" on a fresh line). */
  partial: string;
  /** Finished, non-empty lyric lines of the caret's section, before the caret line. */
  sectionLines: string[];
};

export function caretContext(before: string): CaretContext {
  const lines = before.split("\n");
  const partial = lines.pop() ?? "";
  const sectionLines: string[] = [];
  let section: SectionKind = "verse";
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = LABEL.exec(lines[i]);
    if (m) {
      section = sectionKindFromLabel(m[1]);
      break;
    }
    if (lines[i].trim()) sectionLines.unshift(lines[i]);
  }
  return { section, partial, sectionLines };
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

/** Median syllable count of the last four finished lines in the section. */
export function autoTargetSyllables(
  ctx: CaretContext,
  countSyllables: (line: string) => number,
): number | null {
  const recent = ctx.sectionLines.slice(-4).map(countSyllables).filter((n) => n > 0);
  return recent.length ? median(recent) : null;
}

export function lastWord(line: string): string | null {
  const words = line
    .replace(/\([^)]*\)\s*$/, "") // trailing ad-lib
    .match(/[A-Za-z0-9'$]+/g);
  return words?.length ? words[words.length - 1].replace(/^'+|'+$/g, "") : null;
}

/**
 * Couplet rhyme: the second line of each pair rhymes with the first.
 * With an odd number of finished lines in the section, the caret line closes a couplet.
 */
export function autoRhymeTarget(ctx: CaretContext): string | null {
  if (ctx.sectionLines.length % 2 === 0) return null;
  return lastWord(ctx.sectionLines[ctx.sectionLines.length - 1]);
}

export type Targets = {
  section: SectionKind;
  targetSyllables: number | null;
  rhymeTarget: string | null;
};

export function resolveTargets(
  before: string,
  countSyllables: (line: string) => number,
  locks: { lockSyllables: number | null; pinnedRhyme: string | null },
): Targets {
  const ctx = caretContext(before);
  return {
    section: ctx.section,
    targetSyllables: locks.lockSyllables ?? autoTargetSyllables(ctx, countSyllables),
    rhymeTarget: locks.pinnedRhyme?.trim() || autoRhymeTarget(ctx),
  };
}
