"use client";

import { useEffect, useMemo, useState } from "react";
import { findRhymes, loadCommonWords, type PronDict } from "../lib/phonetics";

interface RhymeFinderProps {
  word: string | null;
  dict: PronDict | undefined;
  onPick: (word: string) => void;
  onClose: () => void;
}

/** Perfect and slant rhymes for the word at the caret, common words first. */
export function RhymeFinder({ word, dict, onPick, onClose }: RhymeFinderProps) {
  const [common, setCommon] = useState<ReadonlyMap<string, number>>();
  useEffect(() => {
    loadCommonWords().then(setCommon, () => undefined);
  }, []);

  const rhymes = useMemo(
    () => (word && dict && common ? findRhymes(word.toLowerCase(), dict, { limit: 30, common }) : null),
    [word, dict, common],
  );

  return (
    <aside className="fixed bottom-16 left-4 z-20 w-[min(22rem,calc(100vw-2rem))] rounded-lg border border-foreground/[0.08] bg-background/95 p-3 text-xs shadow-lg backdrop-blur">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-medium">{word ? <>Rhymes for “{word}”</> : "Put the caret on a word"}</span>
        <button onClick={onClose} className="rounded px-1.5 text-foreground/60 hover:bg-foreground/5" aria-label="Close rhymes">
          Esc
        </button>
      </div>
      {(!dict || !common) && <p className="text-foreground/60">Loading the pronouncing dictionary…</p>}
      {rhymes && (
        <div className="flex max-h-60 flex-col gap-2 overflow-y-auto">
          {(["perfect", "slant"] as const).map((kind) => (
            <div key={kind}>
              <div className="mb-1 uppercase tracking-wide text-foreground/50">{kind}</div>
              {rhymes[kind].length ? (
                <div className="flex flex-wrap gap-1">
                  {rhymes[kind].map((w) => (
                    <button
                      key={w}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onPick(w)}
                      className="rounded-full border border-foreground/[0.08] px-2 py-0.5 hover:bg-foreground/5"
                    >
                      {w}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-foreground/50">None found.</p>
              )}
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
