import { NextRequest, NextResponse } from "next/server";
import { parseSongRequest, SONG_SCHEMA, songSystemPrompt, songText, songUserPrompt, type SongResponse } from "~/lib/lyrics/song";
import { generateJson, GenerationError } from "~/server/generate";
import { ModelUnavailableError, resolveModel } from "~/server/models";

/** Drafts a whole song, keeping every line the writer already has. Uses the lyrics model. */
export const POST = async (req: NextRequest) => {
  const body = (await req.json().catch(() => null)) as { model?: unknown } | null;
  const request = parseSongRequest(body);

  try {
    const option = resolveModel("lyrics", typeof body?.model === "string" ? body.model : undefined);
    const raw = await generateJson<unknown>(option, {
      system: songSystemPrompt(request.genre),
      user: songUserPrompt(request),
      schema: SONG_SCHEMA,
      signal: req.signal,
    });
    const text = songText(raw);
    if (!text) throw new GenerationError(`${option.label} returned an empty song.`);
    return NextResponse.json({ text, model: option.id } satisfies SongResponse);
  } catch (error) {
    if (req.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
      return new Response(null, { status: 499 });
    }
    if (error instanceof ModelUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("song failed:", error);
    const message = error instanceof GenerationError ? error.message : "The model call failed. Check the server log.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
};
