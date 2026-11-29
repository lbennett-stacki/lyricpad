"use client";

import { useMemo } from "react";
import { internalRhymes, type PronDict } from "../lib/phonetics";
import { EDITOR_TEXT, FAMILY_BG, familyIndex } from "./rhymeColors";

interface RhymeHighlightsProps {
  content: string;
  dict: PronDict | undefined;
}

/**
 * A copy of the pad text, drawn behind the transparent textarea, where words that rhyme
 * with a nearby word get a background in their family's color. The text itself is invisible.
 */
export function RhymeHighlights({ content, dict }: RhymeHighlightsProps) {
  const rendered = useMemo(() => {
    const lines = content.split("\n");
    const spans = dict ? internalRhymes(lines, dict) : [];
    const byLine = new Map<number, typeof spans>();
    for (const s of spans) byLine.set(s.line, [...(byLine.get(s.line) ?? []), s]);

    return lines.map((line, i) => {
      const marks = (byLine.get(i) ?? []).sort((a, b) => a.start - b.start);
      const parts: React.ReactNode[] = [];
      let at = 0;
      for (const m of marks) {
        if (m.start < at) continue;
        parts.push(line.slice(at, m.start));
        parts.push(
          <mark key={m.start} className={`rounded-sm text-transparent ${FAMILY_BG[familyIndex(m.family)]}`}>
            {line.slice(m.start, m.end)}
          </mark>,
        );
        at = m.end;
      }
      parts.push(line.slice(at));
      return (
        <span key={i}>
          {parts}
          {i < lines.length - 1 ? "\n" : ""}
        </span>
      );
    });
  }, [content, dict]);

  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 text-transparent ${EDITOR_TEXT}`}>
      {rendered}
    </div>
  );
}
