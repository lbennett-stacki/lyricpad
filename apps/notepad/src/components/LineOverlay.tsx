"use client";

import { useEffect, useMemo, useState } from "react";
import { analyzeLines, type PronDict } from "../lib/phonetics";
import { FAMILY_TEXT, familyIndex } from "./rhymeColors";

interface LineOverlayProps {
  content: string;
  dict: PronDict | undefined;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
}

type Placement = { top: number; height: number };

/** Right-margin gutter: syllable count, rhyme-scheme letter and multisyllabic rhyme length per line. */
export function LineOverlay({ content, dict, textareaRef }: LineOverlayProps) {
  const lines = useMemo(() => content.split("\n"), [content]);
  const analysis = useMemo(() => analyzeLines(lines, dict), [lines, dict]);
  const [placements, setPlacements] = useState<Placement[]>([]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const measure = () => {
      const style = window.getComputedStyle(textarea);
      const probe = document.createElement("div");
      Object.assign(probe.style, {
        position: "absolute",
        visibility: "hidden",
        whiteSpace: "pre-wrap",
        wordWrap: "break-word",
        font: style.font,
        letterSpacing: style.letterSpacing,
        width: `${textarea.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)}px`,
      });
      document.body.appendChild(probe);
      probe.textContent = "M\nM";
      const lineHeight = probe.offsetHeight / 2;
      let top = 0;
      const next = lines.map((line) => {
        probe.textContent = line || " ";
        const h = probe.offsetHeight;
        const visualLines = Math.max(1, Math.round(h / lineHeight));
        const placement = { top: top + (visualLines - 1) * lineHeight, height: lineHeight };
        top += h;
        return placement;
      });
      document.body.removeChild(probe);
      setPlacements(next);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [lines, textareaRef]);

  const letterIndex = (letter: string) => letter.charCodeAt(0) - 65;

  return (
    <div className="pointer-events-none absolute inset-0 z-10" aria-hidden>
      {analysis.map((a, i) => {
        const p = placements[i];
        if (!p || a.isLabel || a.syllables === 0) return null;
        return (
          <div
            key={i}
            className="absolute -right-2 flex items-center gap-1 sm:-right-16"
            style={{ top: p.top, height: p.height }}
          >
            {a.scheme && (
              <span className={`text-[11px] font-semibold ${FAMILY_TEXT[familyIndex(letterIndex(a.scheme))]}`}>
                {a.scheme}
                {a.multi >= 2 && <span className="font-normal opacity-70">×{a.multi}</span>}
              </span>
            )}
            <span className="rounded bg-background/80 px-1.5 py-0.5 text-xs tabular-nums text-foreground/40">
              {a.syllables}
            </span>
          </div>
        );
      })}
    </div>
  );
}
