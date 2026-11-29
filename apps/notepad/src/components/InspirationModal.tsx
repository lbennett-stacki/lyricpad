"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { StyleSource } from "~/lib/lyrics/types";

interface InspirationModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Builds the style card for the brief. Resolves to an error message, or null on success. */
  onSave: (brief: string) => Promise<string | null>;
  brief: string;
  styleCard: string;
  sources: StyleSource[];
  isLoading: boolean;
}

export function InspirationModal({ isOpen, onClose, onSave, brief, styleCard, sources, isLoading }: InspirationModalProps) {
  const [draft, setDraft] = useState(brief);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(brief);
      setError(null);
      textareaRef.current?.focus();
    }
  }, [isOpen, brief]);

  const handleSave = useCallback(async () => {
    const message = await onSave(draft);
    if (message) setError(message);
    else onClose();
  }, [draft, onSave, onClose]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !isLoading) {
        e.preventDefault();
        void handleSave();
      }
    },
    [onClose, handleSave, isLoading],
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={handleKeyDown}
    >
      <div className="mx-4 w-full max-w-lg rounded-lg border border-foreground/[0.08] bg-background p-6 shadow-lg">
        <h2 className="text-lg font-medium">Inspiration</h2>
        <p className="mt-1 text-sm text-foreground/70">
          Name an artist or describe a sound, e.g. “late-night Bryson Tiller, more rapping than singing”. It becomes a
          style card the co-writer reads. No lyrics from other songs are kept or sent with suggestions.
        </p>

        <textarea
          id="inspiration-brief"
          ref={textareaRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Who or what should this sound like?"
          className="mt-4 block w-full resize-none rounded-md border border-foreground/[0.08] bg-background px-3 py-2 text-sm placeholder:text-foreground/50 focus:border-foreground/20 focus:outline-none focus:ring-1 focus:ring-foreground/20"
          rows={3}
        />

        {styleCard && (
          <div className="mt-4">
            <div className="text-xs uppercase tracking-wide text-foreground/50">Current style card</div>
            <pre className="mt-1 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md bg-foreground/[0.04] p-3 font-sans text-xs text-foreground/80">
              {styleCard}
            </pre>
            {sources.length > 0 && (
              <p className="mt-1 text-[11px] text-foreground/50">
                Studied: {sources.map((s) => `“${s.title}” (${s.artist})`).join(", ")}
              </p>
            )}
          </div>
        )}

        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}

        <div className="mt-4 flex justify-end gap-2">
          <button onClick={onClose} className="rounded-md px-3 py-1.5 text-sm text-foreground/70 hover:bg-foreground/5">
            Cancel
          </button>
          <button
            onClick={() => void handleSave()}
            disabled={isLoading}
            className="rounded-md bg-foreground px-3 py-1.5 text-sm text-background hover:bg-foreground/90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? "Building style card…" : draft.trim() ? "Save and build style card" : "Clear inspiration"}
          </button>
        </div>
        <div className="mt-2 text-xs text-foreground/50">Cmd/Ctrl+Enter to save, Escape to cancel</div>
      </div>
    </div>
  );
}
