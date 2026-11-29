import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { DEFAULT_PAD_SETTINGS, type PadSettings, type SavedPad, type SaveState } from "../types";
import { PAD_PREFIX, CURRENT_PAD_KEY, generatePadId } from "../lib/storage";
import { parseStoredPad, type PadState } from "../lib/pads";

const EMPTY: PadState = {
  content: "",
  brief: "",
  styleCard: "",
  styleSources: [],
  settings: DEFAULT_PAD_SETTINGS,
};

/** The first id that has a stored pad: the ?pad= link, then the last-open pad. */
function findStoredPad(ids: (string | null)[]): { id: string; state: PadState } | null {
  const id = ids.find((i): i is string => Boolean(i) && window.localStorage.getItem(PAD_PREFIX + i) !== null);
  return id ? { id, state: parseStoredPad(window.localStorage.getItem(PAD_PREFIX + id) ?? "") } : null;
}

export function useStoredPad() {
  const searchParams = useSearchParams();
  const [pad, setPad] = useState<PadState>(EMPTY);
  const [currentPadId, setCurrentPadId] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("saved");

  const saveTimerRef = useRef<number | null>(null);
  const savedBadgeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const found = findStoredPad([searchParams.get("pad"), window.localStorage.getItem(CURRENT_PAD_KEY)]);
      const id = found?.id ?? generatePadId();
      if (found) setPad(found.state);
      setCurrentPadId(id);
      window.localStorage.setItem(CURRENT_PAD_KEY, id);
    } catch (error) {
      console.error("Could not load the current pad:", error);
      setCurrentPadId(generatePadId());
    }
  }, [searchParams]);

  const persist = useCallback((state: PadState, padId: string) => {
    if (!padId) return;
    try {
      const now = new Date().toISOString();
      let createdAt = now;
      const existing = window.localStorage.getItem(PAD_PREFIX + padId);
      if (existing) {
        try {
          createdAt = (JSON.parse(existing) as SavedPad).createdAt || now;
        } catch {
          // older bare-string pad
        }
      }
      const record: SavedPad = {
        id: padId,
        createdAt,
        updatedAt: now,
        content: state.content,
        inspiration: state.brief,
        styleCard: state.styleCard,
        styleSources: state.styleSources,
        settings: state.settings,
      };
      window.localStorage.setItem(PAD_PREFIX + padId, JSON.stringify(record));
      setSaveState("saved");
      if (savedBadgeTimerRef.current) window.clearTimeout(savedBadgeTimerRef.current);
      savedBadgeTimerRef.current = window.setTimeout(() => setSaveState("idle"), 1500);
    } catch {
      // storage full or blocked; the pad stays in memory
    }
  }, []);

  useEffect(() => {
    if (!currentPadId) return;
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    setSaveState("saving");
    saveTimerRef.current = window.setTimeout(() => persist(pad, currentPadId), 500);
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [pad, currentPadId, persist]);

  const save = useCallback(() => {
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    persist(pad, currentPadId);
  }, [pad, currentPadId, persist]);

  const createNewPad = useCallback(() => {
    save(); // flush the pending autosave so the last edits to this pad are kept
    const newId = generatePadId();
    setCurrentPadId(newId);
    setPad((prev) => ({ ...EMPTY, settings: { ...DEFAULT_PAD_SETTINGS, genre: prev.settings.genre } }));
    window.localStorage.setItem(CURRENT_PAD_KEY, newId);
    return newId;
  }, [save]);

  const setContent = useCallback((content: string) => setPad((p) => ({ ...p, content })), []);
  const padIdRef = useRef(currentPadId);
  useEffect(() => {
    padIdRef.current = currentPadId;
  }, [currentPadId]);

  /**
   * Sets the style of pad `padId`. A style card can arrive after the writer switched pads,
   * so a result for another pad goes straight to that pad's stored record.
   */
  const setStyle = useCallback(
    (padId: string, brief: string, styleCard: string, styleSources: PadState["styleSources"]) => {
      if (padId === padIdRef.current) {
        setPad((p) => ({ ...p, brief, styleCard, styleSources }));
        return;
      }
      try {
        const raw = window.localStorage.getItem(PAD_PREFIX + padId);
        if (raw === null) return;
        const stored = JSON.parse(raw) as SavedPad;
        window.localStorage.setItem(
          PAD_PREFIX + padId,
          JSON.stringify({ ...stored, inspiration: brief, styleCard, styleSources } satisfies SavedPad),
        );
      } catch {
        // the other pad is unreadable; drop the late result
      }
    },
    [],
  );
  const updateSettings = useCallback(
    (patch: Partial<PadSettings>) => setPad((p) => ({ ...p, settings: { ...p.settings, ...patch } })),
    [],
  );

  return {
    ...pad,
    currentPadId,
    saveState,
    save,
    createNewPad,
    setContent,
    setStyle,
    updateSettings,
  };
}
