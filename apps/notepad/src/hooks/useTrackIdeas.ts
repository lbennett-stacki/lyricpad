import { useCallback, useRef, useState } from "react";
import type { IdeasRequest, IdeasResponse, TrackIdea } from "../lib/lyrics/ideas";

/** Batches of pitched track ideas to cycle through. Titles already shown are never pitched again this session. */
export function useTrackIdeas() {
  const [ideas, setIdeas] = useState<TrackIdea[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seenRef = useRef<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  /** Fetches a fresh batch and appends it, jumping to its first idea. */
  const pitch = useCallback(async (req: Omit<IdeasRequest, "seen">) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...req, seen: seenRef.current }),
        signal: controller.signal,
      });
      const data = (await res.json().catch(() => null)) as (IdeasResponse & { error?: string }) | null;
      if (!res.ok || !data) {
        setError(data?.error ?? `Ideas failed (${res.status}).`);
        return;
      }
      if (!data.ideas.length) {
        setError("No usable ideas came back. Try again.");
        return;
      }
      seenRef.current = [...seenRef.current, ...data.ideas.map((i) => i.title)];
      setIdeas((prev) => {
        setIndex(prev.length);
        return [...prev, ...data.ideas];
      });
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setError("Could not reach the server.");
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  }, []);

  const cycle = useCallback(
    (step: 1 | -1) => setIndex((i) => (ideas.length ? (i + step + ideas.length) % ideas.length : 0)),
    [ideas.length],
  );

  return { ideas, current: ideas[index] ?? null, index, loading, error, pitch, cycle };
}
