import { useCallback, useRef, useState } from "react";
import type { SongRequest, SongResponse } from "../lib/lyrics/song";

/** One whole-song draft at a time. Regenerating sends the current draft back so the next one differs. */
export function useSongDraft() {
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const write = useCallback(async (req: Omit<SongRequest, "previous"> & { model?: string }, previous = "") => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/song", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...req, previous } satisfies SongRequest & { model?: string }),
        signal: controller.signal,
      });
      const data = (await res.json().catch(() => null)) as (SongResponse & { error?: string }) | null;
      if (!res.ok || !data) setError(data?.error ?? `Song draft failed (${res.status}).`);
      else setDraft(data.text);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setError("Could not reach the server.");
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setLoading(false);
      }
    }
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
  }, []);

  const clear = useCallback(() => {
    cancel();
    setDraft("");
    setError(null);
  }, [cancel]);

  return { draft, loading, error, write, cancel, clear };
}
