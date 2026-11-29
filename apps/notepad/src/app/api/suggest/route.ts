import { NextRequest, NextResponse } from "next/server";
import { dictionary } from "cmu-pronouncing-dictionary";
import { countLineSyllables, rhymeKind } from "~/lib/phonetics";
import { filterCandidates } from "~/lib/lyrics/candidates";
import { caretContext } from "~/lib/lyrics/context";
import { buildSystemPrompt, buildUserPrompt, candidatesSchema } from "~/lib/lyrics/prompt";
import type { SuggestResponse } from "~/lib/lyrics/types";
import { parseSuggestRequest } from "~/lib/lyrics/validate";
import { generateJson, GenerationError } from "~/server/generate";
import { ModelUnavailableError, resolveModel } from "~/server/models";

type RawCandidates = { candidates?: { text?: unknown; strategy?: unknown }[] };

export const POST = async (req: NextRequest) => {
  const request = parseSuggestRequest(await req.json().catch(() => null));

  try {
    const option = resolveModel(request.mode === "full" ? "lyrics" : "fast", request.model);
    const { partial } = caretContext(request.before);
    const countSyllables = (line: string) => countLineSyllables(line, dictionary);

    const raw = await generateJson<RawCandidates>(option, {
      system: buildSystemPrompt(request.genre, request.mode),
      user: buildUserPrompt(request, countSyllables(partial)),
      schema: candidatesSchema(),
      signal: req.signal,
    });

    const candidates = filterCandidates(
      {
        raw: (raw.candidates ?? []).map((c) => ({ text: String(c.text ?? ""), strategy: String(c.strategy ?? "") })),
        partial,
        genre: request.genre,
        targetSyllables: request.targetSyllables,
        rhymeTarget: request.rhymeTarget,
        writerText: [request.before, request.after, ...request.voiceLines].join("\n"),
        references: [],
        rejected: request.rejected,
        limit: request.mode === "full" ? 5 : 1,
      },
      { countSyllables, rhymeKind: (a, b) => rhymeKind(a, b, dictionary) },
    );

    return NextResponse.json({ candidates, model: option.id } satisfies SuggestResponse);
  } catch (error) {
    if (req.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
      return new Response(null, { status: 499 });
    }
    if (error instanceof ModelUnavailableError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    console.error("suggest failed:", error);
    const message = error instanceof GenerationError ? error.message : "The model call failed. Check the server log.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
};
