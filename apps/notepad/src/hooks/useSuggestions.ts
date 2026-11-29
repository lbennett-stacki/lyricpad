import { useCallback, useEffect, useRef, useState } from "react";
import type { Candidate, SuggestMode, SuggestRequest, SuggestResponse } from "../lib/lyrics/types";

const MAX_REJECTED = 15;

/**
 * Candidate lines for the caret: fetch, cycle, dismiss, regenerate.
 * Dismissed and regenerated-away lines are sent back as "rejected" so the model avoids them.
 */
export function useSuggestions(padId: string) {
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState<SuggestMode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const rejectedRef = useRef<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const reject = useCallback((lines: string[]) => {
    rejectedRef.current = [...rejectedRef.current, ...lines].slice(-MAX_REJECTED);
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(null);
  }, []);

  const clear = useCallback(() => {
    cancel();
    setCandidates([]);
    setIndex(0);
    setError(null);
  }, [cancel]);

  useEffect(() => {
    rejectedRef.current = [];
    clear();
  }, [padId, clear]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const request = useCallback(
    async (req: Omit<SuggestRequest, "rejected">) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(req.mode);
      setError(null);
      setCandidates([]);
      setIndex(0);
      try {
        const res = await fetch("/api/suggest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...req, rejected: rejectedRef.current } satisfies SuggestRequest),
          signal: controller.signal,
        });
        const data = (await res.json().catch(() => null)) as (SuggestResponse & { error?: string }) | null;
        if (!res.ok || !data) {
          setError(data?.error ?? `Suggestion failed (${res.status}).`);
          return;
        }
        if (!data.candidates.length) setError("No usable lines came back. Press Cmd/Ctrl+I to try again.");
        setCandidates(data.candidates);
        setModel(data.model);
      } catch (e) {
        if (!(e instanceof DOMException && e.name === "AbortError")) {
          setError("Could not reach the suggestion server.");
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setLoading(null);
        }
      }
    },
    [],
  );

  const cycle = useCallback(
    (step: 1 | -1) => setIndex((i) => (candidates.length ? (i + step + candidates.length) % candidates.length : 0)),
    [candidates.length],
  );

  const dismiss = useCallback(() => {
    if (candidates[index]) reject([candidates[index].text]);
    clear();
  }, [candidates, index, reject, clear]);

  /** Rejects everything on screen; the caller then requests a fresh batch. */
  const rejectAll = useCallback(() => reject(candidates.map((c) => c.text)), [candidates, reject]);

  return {
    candidates,
    current: candidates[index] ?? null,
    index,
    loading,
    error,
    model,
    request,
    cycle,
    dismiss,
    rejectAll,
    clear,
  };
}
