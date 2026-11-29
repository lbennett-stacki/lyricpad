import { NextRequest, NextResponse } from "next/server";
import type { InspirationResponse } from "~/lib/lyrics/types";
import {
  ARTISTS_SCHEMA,
  ARTISTS_SYSTEM,
  STYLE_SCHEMA,
  STYLE_SYSTEM,
  stripQuotedLines,
  styleUserPrompt,
} from "~/lib/lyrics/style";
import { generateJson, GenerationError } from "~/server/generate";
import { fetchExcerpts } from "~/server/genius";
import { ModelUnavailableError, resolveModel } from "~/server/models";

/**
 * Turns an inspiration brief into a style card: name the artists, read a few short excerpts
 * of their songs, and describe how their lyrics work. No lyric text is returned or stored.
 */
export const POST = async (req: NextRequest) => {
  const body = (await req.json().catch(() => null)) as { brief?: unknown; model?: unknown } | null;
  const brief = typeof body?.brief === "string" ? body.brief.trim().slice(0, 2000) : "";
  if (!brief) return NextResponse.json({ error: "Write a brief first." }, { status: 400 });

  try {
    const option = resolveModel("research", typeof body?.model === "string" ? body.model : undefined);

    const { artists } = await generateJson<{ artists: string[] }>(option, {
      system: ARTISTS_SYSTEM,
      user: brief,
      schema: ARTISTS_SCHEMA,
      signal: req.signal,
    });
    const named = (artists ?? []).filter((a) => typeof a === "string" && a.trim()).slice(0, 3);
    const excerpts = await fetchExcerpts(named);

    const { card } = await generateJson<{ card: string }>(option, {
      system: STYLE_SYSTEM,
      user: styleUserPrompt(brief, excerpts),
      schema: STYLE_SCHEMA,
      signal: req.signal,
    });

    return NextResponse.json({
      styleCard: stripQuotedLines(card ?? "", excerpts),
      artists: named,
      sources: excerpts.map(({ title, artist }) => ({ title, artist })),
      model: option.id,
    } satisfies InspirationResponse);
  } catch (error) {
    if (req.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
      return new Response(null, { status: 499 });
    }
    if (error instanceof ModelUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("inspiration failed:", error);
    const message = error instanceof GenerationError ? error.message : "The model call failed. Check the server log.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
};
