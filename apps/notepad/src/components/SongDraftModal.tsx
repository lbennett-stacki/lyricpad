"use client";

import { useEffect, useMemo, useState } from "react";
import { flagDraft, missingLines } from "~/lib/lyrics/song";
import type { Genre } from "~/lib/lyrics/types";

interface SongDraftModalProps {
  isOpen: boolean;
  onClose: () => void;
  draft: string;
  loading: boolean;
  error: string | null;
  genre: Genre;
  /** The pad as it is now; its lines must survive into the draft. */
  existing: string;
  voiceLines: string[];
  hasInspiration: boolean;
  /** Writes a new draft. `note` is the writer's direction for it. */
  onWrite: (note: string) => void;
  onUse: (text: string) => void;
}

/** Shows a whole-song draft with the lines worth a second look marked, before it replaces the pad. */
export function SongDraftModal({
  isOpen,
  onClose,
  draft,
  loading,
  error,
  genre,
  existing,
  voiceLines,
  hasInspiration,
  onWrite,
  onUse,
}: SongDraftModalProps) {
  const [note, setNote] = useState("");
  useEffect(() => {
    if (isOpen) setNote("");
  }, [isOpen]);

  const flags = useMemo(
    () => new Map(flagDraft(draft, genre, existing, voiceLines).map((f) => [f.line, f.reason])),
    [draft, genre, existing, voiceLines],
  );
  const dropped = useMemo(() => (draft ? missingLines(existing, draft) : []), [draft, existing]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="mx-4 flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-lg border border-foreground/[0.08] bg-background p-6 shadow-lg">
        <h2 className="text-lg font-medium">Write the whole song</h2>
        <p className="mt-1 text-sm text-foreground/70">
          A full draft in your genre, from your inspiration and style card, in the voice of your other pads.
          {existing.trim() ? " Every line already in the pad is kept word for word." : ""}
          {hasInspiration ? "" : " Tip: start from an idea in Inspiration first for a more specific song."}
        </p>

        <div className="mt-3 flex gap-2">
          <input
            id="song-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !loading && onWrite(note)}
            placeholder="Direction for this draft (optional), e.g. shorter hook, pettier verse 2"
            className="min-w-0 flex-1 rounded-md border border-foreground/[0.08] bg-background px-3 py-1.5 text-sm placeholder:text-foreground/50 focus:outline-none focus:ring-1 focus:ring-foreground/20"
          />
          <button
            onClick={() => onWrite(note)}
            disabled={loading}
            className="rounded-md border border-foreground/[0.08] px-3 py-1.5 text-sm hover:bg-foreground/5 disabled:opacity-50"
          >
            {loading ? "Writing…" : draft ? "Write another" : "Write draft"}
          </button>
        </div>

        <div className="mt-3 min-h-40 flex-1 overflow-y-auto rounded-md bg-foreground/[0.04] p-3 text-sm leading-relaxed">
          {loading && !draft ? (
            <p className="animate-pulse text-foreground/60">Writing the song (about a minute)…</p>
          ) : draft ? (
            draft.split("\n").map((line, i) => {
              const reason = flags.get(i);
              return (
                <div key={i} className={line.startsWith("[") ? "mt-2 font-medium text-foreground/60" : ""}>
                  <span className={reason ? "rounded bg-amber-400/25 px-0.5" : ""}>{line || " "}</span>
                  {reason && <span className="ml-2 text-[11px] text-amber-600 dark:text-amber-400">{reason}</span>}
                </div>
              );
            })
          ) : (
            <p className="text-foreground/60">Press Write draft. It takes about a minute on GPT-6.2 Astra.</p>
          )}
          {loading && draft && <p className="mt-2 animate-pulse text-xs text-foreground/60">Writing another…</p>}
        </div>

        {flags.size > 0 && (
          <p className="mt-2 text-xs text-foreground/60">
            {flags.size} highlighted {flags.size === 1 ? "line reads" : "lines read"} as stock or copied; rewrite them
            after you accept.
          </p>
        )}
        {dropped.length > 0 && (
          <p className="mt-2 text-xs text-red-500">
            This draft changed {dropped.length} of your lines: {dropped.slice(0, 3).map((l) => `“${l.trim()}”`).join(", ")}
            {dropped.length > 3 ? "…" : ""}. Write another, or fix them after you accept.
          </p>
        )}
        {error && <p className="mt-2 text-sm text-red-500">{error}</p>}

        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-md px-3 py-1.5 text-sm text-foreground/70 hover:bg-foreground/5">
            Close
          </button>
          <button
            onClick={() => onUse(draft)}
            disabled={!draft || loading}
            className="rounded-md bg-foreground px-3 py-1.5 text-sm text-background hover:bg-foreground/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Replace pad with this draft
          </button>
        </div>
        <p className="mt-2 text-right text-xs text-foreground/50">You can undo the replace from the status bar.</p>
      </div>
    </div>
  );
}
