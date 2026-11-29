import { DEFAULT_PAD_SETTINGS, type PadSettings, type SavedPad } from "~/types";
import { GENRES } from "~/lib/lyrics/types";
import { isLabelLine } from "~/lib/lyrics/context";

export type PadState = {
  content: string;
  brief: string;
  styleCard: string;
  styleSources: NonNullable<SavedPad["styleSources"]>;
  settings: PadSettings;
};

/**
 * Reads a stored pad, including the two older formats: a bare string, and pads whose
 * `inspiration` held "brief\n\nenhancement + pasted song lyrics" with no style card.
 */
export function parseStoredPad(raw: string): PadState {
  let pad: Partial<SavedPad>;
  try {
    const parsed = JSON.parse(raw) as unknown;
    pad = parsed && typeof parsed === "object" ? (parsed as Partial<SavedPad>) : { content: String(parsed) };
  } catch {
    pad = { content: raw };
  }

  const legacy = pad.styleCard === undefined && Boolean(pad.inspiration);
  const settings = { ...DEFAULT_PAD_SETTINGS, ...pad.settings };
  if (!GENRES.includes(settings.genre)) settings.genre = DEFAULT_PAD_SETTINGS.genre;

  return {
    content: typeof pad.content === "string" ? pad.content : "",
    brief: legacy ? (pad.inspiration ?? "").split("\n\n")[0] : (pad.inspiration ?? ""),
    styleCard: pad.styleCard ?? "",
    styleSources: pad.styleSources ?? [],
    settings,
  };
}

/**
 * Up to `max` of the writer's own lines from their other pads, newest pads first,
 * preferring pads in the same genre. They are the model's voice reference.
 */
export function collectVoiceLines(
  pads: { id: string; updatedAt: string; content: string; genre: string }[],
  currentId: string,
  genre: string,
  max = 40,
): string[] {
  const others = pads
    .filter((p) => p.id !== currentId)
    .sort((a, b) => Number(b.genre === genre) - Number(a.genre === genre) || b.updatedAt.localeCompare(a.updatedAt));
  const out: string[] = [];
  for (const pad of others) {
    for (const line of pad.content.split("\n")) {
      const t = line.trim();
      if (t && !isLabelLine(t)) out.push(t);
      if (out.length >= max) return out;
    }
  }
  return out;
}
