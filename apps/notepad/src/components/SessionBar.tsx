"use client";

import { GENRES, GENRE_LABELS, type Genre, type ModelsResponse } from "~/lib/lyrics/types";
import type { PadSettings } from "~/types";
import type { Prefs } from "~/hooks/usePrefs";

interface SessionBarProps {
  settings: PadSettings;
  onSettings: (patch: Partial<PadSettings>) => void;
  prefs: Prefs;
  onPrefs: (patch: Partial<Prefs>) => void;
  models: ModelsResponse | null;
}

const field =
  "rounded-full border border-foreground/[0.08] bg-background/70 px-2.5 py-1 text-xs text-foreground/80 focus:outline-none focus:ring-1 focus:ring-foreground/20";

function numberOrNull(value: string, max: number): number | null {
  const n = Number.parseInt(value, 10);
  return Number.isInteger(n) && n > 0 && n <= max ? n : null;
}

function ModelSelect({
  id,
  label,
  value,
  fallback,
  models,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  fallback: string | null;
  models: ModelsResponse | null;
  onChange: (v: string) => void;
}) {
  const defaultLabel = models?.options.find((o) => o.id === fallback)?.label ?? "none available";
  return (
    <label className="flex items-center gap-1 text-xs text-foreground/60" htmlFor={id}>
      {label}
      <select id={id} className={field} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Default ({defaultLabel})</option>
        {models?.options.map((o) => (
          <option key={o.id} value={o.id} disabled={!o.available}>
            {o.label}
            {o.available ? "" : " (no key)"}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Per-pad song settings and per-writer model choices. */
export function SessionBar({ settings, onSettings, prefs, onPrefs, models }: SessionBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        id="genre"
        aria-label="Genre"
        className={field}
        value={settings.genre}
        onChange={(e) => onSettings({ genre: e.target.value as Genre })}
      >
        {GENRES.map((g) => (
          <option key={g} value={g}>
            {GENRE_LABELS[g]}
          </option>
        ))}
      </select>
      <input
        id="bpm"
        aria-label="Tempo in BPM"
        className={`${field} w-20`}
        inputMode="numeric"
        placeholder="BPM"
        value={settings.bpm ?? ""}
        onChange={(e) => onSettings({ bpm: numberOrNull(e.target.value, 300) })}
      />
      <input
        id="lock-syllables"
        aria-label="Syllables per line (blank for auto)"
        title="Syllables per line. Blank: match recent lines."
        className={`${field} w-24`}
        inputMode="numeric"
        placeholder="Syl: auto"
        value={settings.lockSyllables ?? ""}
        onChange={(e) => onSettings({ lockSyllables: numberOrNull(e.target.value, 40) })}
      />
      <input
        id="pinned-rhyme"
        aria-label="Word to rhyme with (blank for auto)"
        title="Word to rhyme with. Blank: rhyme in couplets."
        className={`${field} w-28`}
        placeholder="Rhyme: auto"
        value={settings.pinnedRhyme ?? ""}
        onChange={(e) => onSettings({ pinnedRhyme: e.target.value.trim() ? e.target.value : null })}
      />
      <ModelSelect
        id="lyrics-model"
        label="Options"
        value={prefs.lyricsModel}
        fallback={models?.defaults.lyrics ?? null}
        models={models}
        onChange={(v) => onPrefs({ lyricsModel: v })}
      />
      <ModelSelect
        id="fast-model"
        label="Quick"
        value={prefs.fastModel}
        fallback={models?.defaults.fast ?? null}
        models={models}
        onChange={(v) => onPrefs({ fastModel: v })}
      />
      <label className="flex items-center gap-1 text-xs text-foreground/60" htmlFor="suggest-on-enter">
        <input
          id="suggest-on-enter"
          type="checkbox"
          checked={prefs.suggestOnEnter}
          onChange={(e) => onPrefs({ suggestOnEnter: e.target.checked })}
        />
        Suggest on Enter
      </label>
    </div>
  );
}
