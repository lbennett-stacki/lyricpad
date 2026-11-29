import type { SavedPad } from "~/types";
import { parseStoredPad } from "./pads";

export const PAD_PREFIX = "lyrics-notepad-pad:";
export const CURRENT_PAD_KEY = "lyrics-notepad-current-pad-id";
export const PREFS_KEY = "lyrics-notepad-prefs";

export function generatePadId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

/** Every pad in localStorage, newest first, in the current format. */
export function readAllPads(): SavedPad[] {
  const pads: SavedPad[] = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (!key?.startsWith(PAD_PREFIX)) continue;
    const raw = window.localStorage.getItem(key);
    if (raw === null) continue;
    const id = key.slice(PAD_PREFIX.length);
    const state = parseStoredPad(raw);
    let dates = { createdAt: "", updatedAt: "" };
    try {
      const parsed = JSON.parse(raw) as Partial<SavedPad>;
      dates = { createdAt: parsed.createdAt ?? "", updatedAt: parsed.updatedAt ?? "" };
    } catch {
      // bare-string pads have no dates
    }
    pads.push({
      id,
      ...dates,
      content: state.content,
      inspiration: state.brief,
      styleCard: state.styleCard,
      styleSources: state.styleSources,
      settings: state.settings,
    });
  }
  return pads.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
