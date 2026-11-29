import { accessSync, constants, existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";

export type Provider = "codex" | "openai" | "anthropic";
export type Effort = "low" | "medium" | "high";
export type Role = "lyrics" | "fast" | "research";

export type ModelOption = {
  id: string;
  provider: Provider;
  model: string;
  label: string;
  effort: Effort;
};

/**
 * Codex models run on the ChatGPT subscription the local `codex` CLI is signed in with.
 * The ids are the ones that account's catalog accepted on 2026-11-29. Sol and Astra run at low
 * effort: medium gave no better lines in a side-by-side on 2026-11-29 and was slower.
 */
export const MODEL_OPTIONS: ModelOption[] = [
  { id: "codex:gpt-6.1-sol", provider: "codex", model: "gpt-6.1-sol", label: "GPT-6.1 Sol · ChatGPT", effort: "low" },
  { id: "codex:gpt-6-astra", provider: "codex", model: "gpt-6-astra", label: "GPT-6 Astra · ChatGPT", effort: "low" },
  { id: "codex:gpt-6-luna", provider: "codex", model: "gpt-6-luna", label: "GPT-6 Luna · ChatGPT", effort: "low" },
  { id: "openai:gpt-6.2-sol", provider: "openai", model: "gpt-6.2-sol", label: "GPT-6.2 Sol · API", effort: "medium" },
  { id: "openai:gpt-6.2-astra", provider: "openai", model: "gpt-6.2-astra", label: "GPT-6.2 Astra · API", effort: "medium" },
  { id: "openai:gpt-6-luna", provider: "openai", model: "gpt-6-luna", label: "GPT-6 Luna · API", effort: "low" },
  { id: "anthropic:claude-opus-5-5", provider: "anthropic", model: "claude-opus-5-5", label: "Claude Opus 5.5 · API", effort: "medium" },
  { id: "anthropic:claude-sonnet-5-5", provider: "anthropic", model: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 · API", effort: "low" },
  { id: "anthropic:claude-haiku-5-5", provider: "anthropic", model: "claude-haiku-5-5", label: "Claude Haiku 5.5 · API", effort: "low" },
];

/** First available entry wins. Lyrics lean on OpenAI models; research (artist lookups) leans on Claude. */
const PREFERENCE: Record<Role, string[]> = {
  lyrics: ["codex:gpt-6.1-sol", "openai:gpt-6.2-sol", "anthropic:claude-opus-5-5"],
  fast: ["codex:gpt-6-luna", "openai:gpt-6-luna", "anthropic:claude-haiku-5-5"],
  research: ["anthropic:claude-opus-5-5", "codex:gpt-6.1-sol", "openai:gpt-6.2-sol"],
};

const ROLE_ENV: Record<Role, string> = {
  lyrics: "LYRICPAD_LYRICS_MODEL",
  fast: "LYRICPAD_FAST_MODEL",
  research: "LYRICPAD_RESEARCH_MODEL",
};

function isExecutable(path: string): boolean {
  try {
    accessSync(path, constants.X_OK);
    return statSync(path).isFile();
  } catch {
    return false;
  }
}

export function codexBinary(): string | null {
  const candidates = process.env.CODEX_BIN
    ? [process.env.CODEX_BIN]
    : (process.env.PATH ?? "").split(delimiter).filter(Boolean).map((dir) => join(dir, "codex"));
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
    case "openai":
      return Boolean(process.env.OPENAI_API_KEY);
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
      "No model is available. Sign in to the Codex CLI with your ChatGPT account (codex login), or set OPENAI_API_KEY or ANTHROPIC_API_KEY in apps/notepad/.env.local.",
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
  return { lyrics: pick("lyrics"), fast: pick("fast"), research: pick("research") };
}
