export const GENRES = ["rap", "rnb", "pop", "open"] as const;
export type Genre = (typeof GENRES)[number];

export const GENRE_LABELS: Record<Genre, string> = {
  rap: "Rap",
  rnb: "R&B",
  pop: "Pop",
  open: "Any genre",
};

export const SECTION_KINDS = [
  "verse",
  "prehook",
  "hook",
  "bridge",
  "intro",
  "outro",
] as const;
export type SectionKind = (typeof SECTION_KINDS)[number];

export const STRATEGIES = [
  "natural",
  "internal",
  "image",
  "flip",
  "breath",
] as const;
export type Strategy = (typeof STRATEGIES)[number];

export const STRATEGY_LABELS: Record<Strategy, string> = {
  natural: "natural",
  internal: "internal rhyme",
  image: "concrete image",
  flip: "flip",
  breath: "breath line",
};

/** "fast" = one ghost line on Enter; "full" = five candidates on Cmd/Ctrl+I. */
export type SuggestMode = "fast" | "full";

export type SuggestRequest = {
  mode: SuggestMode;
  /** Pad text before the caret. Ends with the unfinished current line, or "" / "\n" for a fresh line. */
  before: string;
  /** Pad text after the caret. */
  after: string;
  genre: Genre;
  section: SectionKind;
  targetSyllables: number | null;
  rhymeTarget: string | null;
  bpm: number | null;
  brief: string;
  styleCard: string;
  /** Lines from the writer's other pads, used as the voice reference. */
  voiceLines: string[];
  /** Lines the writer turned down this session. */
  rejected: string[];
  /** Model option id from /api/models; server default when omitted. */
  model?: string;
};

export type Candidate = { text: string; strategy: Strategy };

export type SuggestResponse = { candidates: Candidate[]; model: string };

export type StyleSource = { title: string; artist: string };

export type ModelsResponse = {
  options: { id: string; label: string; available: boolean }[];
  defaults: { lyrics: string | null; fast: string | null; research: string | null; ideas: string | null };
};

export type InspirationResponse = {
  styleCard: string;
  artists: string[];
  sources: StyleSource[];
  model: string;
};
