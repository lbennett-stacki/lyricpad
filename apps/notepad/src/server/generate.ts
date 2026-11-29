import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { codexBinary, type ModelOption } from "./models";

export type JsonSchema = Record<string, unknown>;

export type GenerateRequest = {
  system: string;
  user: string;
  schema: JsonSchema;
  signal?: AbortSignal;
};

export class GenerationError extends Error {}

/** Asks the model for JSON matching `schema` and returns the parsed object. */
export async function generateJson<T>(option: ModelOption, req: GenerateRequest): Promise<T> {
  const raw = await GENERATORS[option.provider](option, req);
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new GenerationError(`${option.label} returned text that is not JSON.`);
  }
}

const GENERATORS: Record<ModelOption["provider"], (o: ModelOption, r: GenerateRequest) => Promise<string>> = {
  codex: generateWithCodex,
  openai: generateWithOpenAI,
  anthropic: generateWithAnthropic,
};

/**
 * Runs one non-interactive Codex turn on the ChatGPT subscription the local CLI is signed in to.
 * The lyric prompt replaces Codex's coding instructions, and the user's own config, rules, hooks,
 * plugins and AGENTS.md are kept out, so the model sees only this request.
 */
async function generateWithCodex(option: ModelOption, req: GenerateRequest): Promise<string> {
  const bin = codexBinary();
  if (!bin) throw new GenerationError("The codex CLI is not on PATH.");

  const dir = await mkdtemp(join(tmpdir(), "lyricpad-codex-"));
  try {
    const instructions = join(dir, "instructions.md");
    const schema = join(dir, "schema.json");
    const out = join(dir, "last.json");
    await writeFile(instructions, req.system);
    await writeFile(schema, JSON.stringify(req.schema));

    const args = [
      "exec",
      "--skip-git-repo-check",
      "--ephemeral",
      "--ignore-user-config",
      "--ignore-rules",
      "--sandbox", "read-only",
      "--model", option.model,
      "-c", `model_reasoning_effort=${option.effort}`,
      "-c", "project_doc_max_bytes=0",
      "-c", `model_instructions_file=${instructions}`,
      "-c", "web_search=disabled",
      // The prompt can carry third-party text (Genius excerpts), so the turn gets no way to run
      // commands or read files: with these off, Codex's exec tool fails closed.
      ...CODEX_DISABLED_FEATURES.flatMap((f) => ["--disable", f]),
      "--output-schema", schema,
      "--output-last-message", out,
      "--cd", dir,
      "-",
    ];

    const stderr = await new Promise<string>((resolve, reject) => {
      const child = spawn(bin, args, { stdio: ["pipe", "ignore", "pipe"] });
      let err = "";
      child.stderr.on("data", (d: Buffer) => (err += d.toString()));
      const abort = () => child.kill("SIGTERM");
      req.signal?.addEventListener("abort", abort, { once: true });
      child.on("error", reject);
      // codex may exit before reading stdin (bad flag, expired login); the close handler reports that.
      child.stdin.on("error", () => undefined);
      child.on("close", (code) => {
        req.signal?.removeEventListener("abort", abort);
        if (req.signal?.aborted) reject(new DOMException("Aborted", "AbortError"));
        else if (code === 0) resolve(err);
        else reject(new GenerationError(codexError(err) ?? `codex exited with code ${code}.`));
      });
      child.stdin.end(req.user);
    });

    try {
      return await readFile(out, "utf8");
    } catch {
      throw new GenerationError(codexError(stderr) ?? "codex finished without a reply.");
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const CODEX_DISABLED_FEATURES = [
  "hooks",
  "apps",
  "plugins",
  "skill_search",
  "shell_tool",
  "unified_exec",
  "code_mode_host",
  "browser_use",
  "browser_use_external",
  "computer_use",
  "image_generation",
  "view_image",
];

/** The most useful error line codex printed, e.g. an unsupported model or an expired login. */
function codexError(stderr: string): string | null {
  const lines = stderr.split("\n").filter((l) => /error/i.test(l));
  const api = lines.map((l) => /"message":"([^"]+)"/.exec(l)?.[1]).find(Boolean);
  return api ?? lines.at(-1)?.trim() ?? null;
}

async function generateWithOpenAI(option: ModelOption, req: GenerateRequest): Promise<string> {
  const client = new OpenAI();
  const response = await client.responses.create(
    {
      model: option.model,
      instructions: req.system,
      input: req.user,
      reasoning: { effort: option.effort },
      store: false,
      text: { format: { type: "json_schema", name: "lyricpad", schema: req.schema, strict: true } },
    },
    { signal: req.signal },
  );
  return response.output_text;
}

async function generateWithAnthropic(option: ModelOption, req: GenerateRequest): Promise<string> {
  const client = new Anthropic();
  const params = {
    model: option.model,
    max_tokens: 16000,
    system: req.system,
    messages: [{ role: "user" as const, content: req.user }],
    output_config: {
      effort: option.effort,
      format: { type: "json_schema" as const, schema: req.schema },
    },
  };
  // Opus and Sonnet get server-side refusal fallbacks; Haiku has none.
  const response =
    option.model === "claude-haiku-5-5"
      ? await client.messages.create(params, { signal: req.signal })
      : await client.beta.messages.create(
          { ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" },
          { signal: req.signal },
        );
  if (response.stop_reason === "refusal") {
    throw new GenerationError(`${option.label} declined this request.`);
  }
  const blocks: { type: string; text?: string }[] = response.content;
  return blocks.map((b) => (b.type === "text" ? (b.text ?? "") : "")).join("");
}
