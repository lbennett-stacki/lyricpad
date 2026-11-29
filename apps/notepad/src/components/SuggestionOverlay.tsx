"use client";

import { useEffect, useState } from "react";
import { STRATEGY_LABELS, type Candidate, type SuggestMode } from "~/lib/lyrics/types";

interface SuggestionOverlayProps {
  content: string;
  candidate: Candidate | null;
  index: number;
  total: number;
  loading: SuggestMode | null;
  error: string | null;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
}

/** Where the caret sits, measured with a hidden copy of the textarea's text. */
function caretPosition(textarea: HTMLTextAreaElement) {
  const before = textarea.value.slice(0, textarea.selectionStart);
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
  const marker = document.createElement("span");
  marker.textContent = "​";
  probe.textContent = before;
  probe.appendChild(marker);
  const top = marker.offsetTop + parseFloat(style.paddingTop) - textarea.scrollTop;
  const left = marker.offsetLeft;
  document.body.removeChild(probe);
  return { top, left, partial: (before.split("\n").pop() ?? "").length > 0 };
}

export function SuggestionOverlay({
  content,
  candidate,
  index,
  total,
  loading,
  error,
  textareaRef,
}: SuggestionOverlayProps) {
  const [pos, setPos] = useState({ top: 0, left: 0, partial: false });

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const update = () => setPos(caretPosition(textarea));
    update();
    const events = ["scroll", "input", "click", "keyup"] as const;
    events.forEach((e) => textarea.addEventListener(e, update));
    window.addEventListener("resize", update);
    return () => {
      events.forEach((e) => textarea.removeEventListener(e, update));
      window.removeEventListener("resize", update);
    };
  }, [textareaRef, content, candidate]);

  if (!candidate && !loading && !error) return null;

  const before = textareaRef.current?.value.slice(0, textareaRef.current.selectionStart) ?? "";
  const needsSpace = pos.partial && candidate && !/\s$/.test(before) && !/^[,.!?;:)'’]/.test(candidate.text);

  return (
    <div className="pointer-events-none absolute inset-0 z-[5]">
      <div
        className="absolute whitespace-pre-wrap break-words"
        style={{ top: pos.top, left: pos.partial ? pos.left : 0, right: 0, textIndent: 0 }}
      >
        {loading ? (
          <span className="animate-pulse text-foreground/40">
            {loading === "full" ? "Writing five options…" : "Thinking…"}
          </span>
        ) : error ? (
          <span className="text-xs text-red-500/80">{error}</span>
        ) : (
          candidate && (
            <span className="text-foreground/40">
              {needsSpace ? " " : ""}
              {candidate.text}
              <span className="ml-2 whitespace-nowrap rounded bg-foreground/10 px-2 py-0.5 text-xs">
                {total > 1 ? `${index + 1}/${total} · ${STRATEGY_LABELS[candidate.strategy]} · Alt+]` : "Tab"}
              </span>
            </span>
          )
        )}
      </div>
    </div>
  );
}
