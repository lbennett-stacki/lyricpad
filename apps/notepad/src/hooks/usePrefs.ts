import { useCallback, useEffect, useState } from "react";
import { PREFS_KEY } from "../lib/storage";
import type { ModelsResponse } from "../lib/lyrics/types";

export type Prefs = {
  /** Fetch a ghost line every time Enter starts a new line. */
  suggestOnEnter: boolean;
  /** Model option ids; empty means the server default. */
  lyricsModel: string;
  fastModel: string;
};

const DEFAULT_PREFS: Prefs = { suggestOnEnter: true, lyricsModel: "", fastModel: "" };

/** Writer preferences that apply to every pad, plus the model list from the server. */
export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [models, setModels] = useState<ModelsResponse | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PREFS_KEY);
      if (raw) setPrefs({ ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<Prefs>) });
    } catch {
      // keep defaults
    }
    fetch("/api/models")
      .then((r) => (r.ok ? (r.json() as Promise<ModelsResponse>) : null))
      .then(setModels)
      .catch(() => setModels(null));
  }, []);

  const updatePrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // not persisted; still applies this session
      }
      return next;
    });
  }, []);

  return { prefs, updatePrefs, models };
}
