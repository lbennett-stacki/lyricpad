import { accessSync, constants, existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";

export type Provider = "codex" | "anthropic";
export type Effort = "low" | "medium" | "high";
export type Role = "lyrics" | "fast" | "research" | "ideas";

export type ModelOption = {
  id: string;
  provider: Provider;
  model: string;
  label: string;
  effort: Effort;
};

/**
 * Codex models run on the ChatGPT subscription the local Codex CLI is signed in with; there is
 * no OpenAI API key path. The 6.2 models need Codex CLI 0.172 or later, which this app pins.
 * The ids are the ones the Plus catalog listed on 2026-11-29. In a side-by-side that day,
 * GPT-6.2 Astra at medium wrote the strongest five options in 7–9 s (medium was no slower than
 * low), and GPT-6.2 Sol at low wrote a better quick line than Luna for about 1 s more.
 */
export const MODEL_OPTIONS: ModelOption[] = [
  { id: "codex:gpt-6.2-astra", provider: "codex", model: "gpt-6.2-astra", label: "GPT-6.2 Astra · ChatGPT", effort: "medium" },
  { id: "codex:gpt-6.2-sol", provider: "codex", model: "gpt-6.2-sol", label: "GPT-6.2 Sol · ChatGPT", effort: "low" },
  { id: "codex:gpt-6.1-sol", provider: "codex", model: "gpt-6.1-sol", label: "GPT-6.1 Sol · ChatGPT", effort: "low" },
  { id: "codex:gpt-6-luna", provider: "codex", model: "gpt-6-luna", label: "GPT-6 Luna · ChatGPT", effort: "low" },
  { id: "anthropic:claude-opus-5-5", provider: "anthropic", model: "claude-opus-5-5", label: "Claude Opus 5.5 · API", effort: "medium" },
  { id: "anthropic:claude-sonnet-5-5", provider: "anthropic", model: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 · API", effort: "low" },
  { id: "anthropic:claude-haiku-5-5", provider: "anthropic", model: "claude-haiku-5-5", label: "Claude Haiku 5.5 · API", effort: "low" },
];

/** First available entry wins. Lyrics run on ChatGPT; research (artist lookups) uses Claude when a key is set. */
const PREFERENCE: Record<Role, string[]> = {
  lyrics: ["codex:gpt-6.2-astra", "anthropic:claude-opus-5-5"],
  fast: ["codex:gpt-6.2-sol", "anthropic:claude-haiku-5-5"],
  research: ["anthropic:claude-opus-5-5", "codex:gpt-6.2-astra"],
  // Track ideas: Sol pitched as well as Astra on 2026-11-29 in 25 s instead of 42 s.
  ideas: ["codex:gpt-6.2-sol", "anthropic:claude-sonnet-5-5"],
};

const ROLE_ENV: Record<Role, string> = {
  lyrics: "LYRICPAD_LYRICS_MODEL",
  fast: "LYRICPAD_FAST_MODEL",
  research: "LYRICPAD_RESEARCH_MODEL",
  ideas: "LYRICPAD_IDEAS_MODEL",
};

function isExecutable(path: string): boolean {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

/** CODEX_BIN if set, else the CLI pinned in this app's dependencies, else whatever `codex` is on PATH. */
export function codexBinary(): string | null {
  const candidates = process.env.CODEX_BIN
    ? [process.env.CODEX_BIN]
    : [
        join(process.cwd(), "node_modules", ".bin", "codex"),
        ...(process.env.PATH ?? "").split(delimiter).filter(Boolean).map((dir) => join(dir, "codex")),
      ];
  return candidates.find(isExecutable) ?? null;
}

function codexSignedIn(): boolean {
  const home = process.env.CODEX_HOME ?? join(homedir(), ".codex");
  return existsSync(join(home, "auth.json"));
}

export function providerAvailable(provider: Provider): boolean {
  switch (provider) {
    case "codex":
      return codexBinary() !== null && codexSignedIn();
    case "anthropic":
      return Boolean(process.env.ANTHROPIC_API_KEY);
  }
}

export function availableOptions(): (ModelOption & { available: boolean })[] {
  return MODEL_OPTIONS.map((o) => ({ ...o, available: providerAvailable(o.provider) }));
}

export class ModelUnavailableError extends Error {}

/** The requested option when it is usable, else the role's env override, else the first available preference. */
export function resolveModel(role: Role, requested?: string): ModelOption {
  const usable = (id: string | undefined) => {
    const o = MODEL_OPTIONS.find((m) => m.id === id);
    return o && providerAvailable(o.provider) ? o : undefined;
  };
  const picked =
    usable(requested) ??
    usable(process.env[ROLE_ENV[role]]) ??
    PREFERENCE[role].map(usable).find(Boolean);
  if (!picked) {
    throw new ModelUnavailableError(
      "No model is available. Sign in to Codex with your ChatGPT account (pnpm --filter @lyrics/notepad exec codex login), or set ANTHROPIC_API_KEY in apps/notepad/.env.local.",
    );
  }
  return picked;
}

export function defaultModels(): Record<Role, string | null> {
  const pick = (role: Role) => {
    try {
      return resolveModel(role).id;
    } catch {
      return null;
    }
  };
  return { lyrics: pick("lyrics"), fast: pick("fast"), research: pick("research"), ideas: pick("ideas") };
}
