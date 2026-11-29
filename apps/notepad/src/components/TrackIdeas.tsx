"use client";

import type { TrackIdea } from "~/lib/lyrics/ideas";

interface TrackIdeasProps {
  current: TrackIdea | null;
  index: number;
  total: number;
  loading: boolean;
  error: string | null;
  onCycle: (step: 1 | -1) => void;
  onMore: () => void;
  onUse: (idea: TrackIdea) => void;
}

const button =
  "rounded-md border border-foreground/[0.08] px-2.5 py-1 text-xs text-foreground/80 hover:bg-foreground/5 disabled:cursor-not-allowed disabled:opacity-40";

/** One pitched track idea at a time, with controls to cycle, pitch more, or start from it. */
export function TrackIdeas({ current, index, total, loading, error, onCycle, onMore, onUse }: TrackIdeasProps) {
  return (
    <section className="mt-4 rounded-md border border-foreground/[0.08] p-3" aria-label="Track ideas">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs uppercase tracking-wide text-foreground/50">
          Starting points{total ? ` · ${index + 1}/${total}` : ""}
        </span>
        <div className="flex gap-1">
          <button className={button} onClick={() => onCycle(-1)} disabled={total < 2} aria-label="Previous idea">
            ←
          </button>
          <button className={button} onClick={() => onCycle(1)} disabled={total < 2} aria-label="Next idea">
            →
          </button>
          <button className={button} onClick={onMore} disabled={loading}>
            {loading ? "Pitching…" : total ? "More" : "Pitch ideas"}
          </button>
        </div>
      </div>

      {current ? (
        <div className="mt-2 flex flex-col gap-1.5 text-sm">
          <div className="font-medium">
            {current.title}
            {current.bpm ? <span className="ml-2 text-xs font-normal text-foreground/50">{current.bpm} bpm</span> : null}
          </div>
          <p className="text-foreground/80">{current.premise}</p>
          {current.details.length > 0 && (
            <ul className="list-disc pl-4 text-xs text-foreground/70">
              {current.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
          <p className="text-xs italic text-foreground/60">{current.sound}</p>
          <div>
            <button
              className="mt-1 rounded-md bg-foreground px-2.5 py-1 text-xs text-background hover:bg-foreground/90"
              onClick={() => onUse(current)}
            >
              Start from this
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-xs text-foreground/60">
          {loading
            ? "Pitching six starting points (about 25 s)…"
            : "Get six situations to write from: a title, what just happened, details to use, and a sound."}
        </p>
      )}
      {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
    </section>
  );
}
