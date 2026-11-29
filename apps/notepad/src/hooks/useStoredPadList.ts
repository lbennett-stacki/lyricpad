import { useCallback, useEffect, useState } from "react";
import type { SavedPad } from "../types";
import { PAD_PREFIX, CURRENT_PAD_KEY, readAllPads } from "../lib/storage";

export function useStoredPadList() {
  const [pads, setPads] = useState<SavedPad[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshPads = useCallback(() => {
    try {
      setPads(readAllPads());
      setError(null);
    } catch {
      setError("Unable to read from localStorage.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshPads();
  }, [refreshPads]);

  const deletePad = useCallback((id: string) => {
    window.localStorage.removeItem(PAD_PREFIX + id);
    setPads((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const openPad = useCallback((padId: string) => {
    window.localStorage.setItem(CURRENT_PAD_KEY, padId);
  }, []);

  return { pads, loading, error, refreshPads, deletePad, openPad };
}
