import type { Genre, StyleSource } from "~/lib/lyrics/types";

export type PadSettings = {
  genre: Genre;
  bpm: number | null;
  /** Fixed syllable target; null means use the median of recent lines. */
  lockSyllables: number | null;
  /** Fixed word to rhyme with; null means rhyme couplets automatically. */
  pinnedRhyme: string | null;
};

export const DEFAULT_PAD_SETTINGS: PadSettings = {
  genre: "rap",
  bpm: null,
  lockSyllables: null,
  pinnedRhyme: null,
};

export type SavedPad = {
  id: string;
  createdAt: string;
  updatedAt: string;
  content: string;
  /** The writer's inspiration brief, as typed. */
  inspiration?: string;
  /** Style description generated from the brief. Never contains lyrics. */
  styleCard?: string;
  styleSources?: StyleSource[];
  settings?: PadSettings;
};

export type SaveState = "idle" | "saving" | "saved";
