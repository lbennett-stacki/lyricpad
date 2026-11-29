import { NextRequest, NextResponse } from "next/server";
import {
  IDEAS_COUNT,
  IDEAS_SCHEMA,
  ideasSystemPrompt,
  ideasUserPrompt,
  parseIdeas,
  parseIdeasRequest,
  type IdeasResponse,
} from "~/lib/lyrics/ideas";
import { generateJson, GenerationError } from "~/server/generate";
import { ModelUnavailableError, resolveModel } from "~/server/models";

/** Pitches starting points for a new track. */
export const POST = async (req: NextRequest) => {
  const body = (await req.json().catch(() => null)) as { model?: unknown } | null;
  const request = parseIdeasRequest(body);

  try {
    const option = resolveModel("ideas", typeof body?.model === "string" ? body.model : undefined);
    const raw = await generateJson<unknown>(option, {
      system: ideasSystemPrompt(request.genre),
      user: ideasUserPrompt(request),
      schema: IDEAS_SCHEMA,
      signal: req.signal,
    });
    const ideas = parseIdeas(raw, request.seen).slice(0, IDEAS_COUNT);
    return NextResponse.json({ ideas, model: option.id } satisfies IdeasResponse);
  } catch (error) {
    if (req.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
      return new Response(null, { status: 499 });
    }
    if (error instanceof ModelUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("ideas failed:", error);
    const message = error instanceof GenerationError ? error.message : "The model call failed. Check the server log.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
};
