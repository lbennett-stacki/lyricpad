import { NextRequest, NextResponse } from "next/server";
import { dictionary } from "cmu-pronouncing-dictionary";
import { countLineSyllables, rhymeKind } from "~/lib/phonetics";
import { filterCandidates } from "~/lib/lyrics/candidates";
import { caretContext } from "~/lib/lyrics/context";
import { buildSystemPrompt, buildUserPrompt, candidatesSchema, pickMoves } from "~/lib/lyrics/prompt";
import type { SuggestResponse } from "~/lib/lyrics/types";
import { parseSuggestRequest } from "~/lib/lyrics/validate";
import { generateJson, GenerationError } from "~/server/generate";
import { ModelUnavailableError, resolveModel } from "~/server/models";

type RawCandidates = { candidates?: { text?: unknown; strategy?: unknown }[] };

/** Fewer kept options than this after filtering, and five-option mode asks once more. */
const MIN_FULL = 4;

export const POST = async (req: NextRequest) => {
  const request = parseSuggestRequest(await req.json().catch(() => null));

  try {
    const option = resolveModel(request.mode === "full" ? "lyrics" : "fast", request.model);
    const { partial } = caretContext(request.before);
    const countSyllables = (line: string) => countLineSyllables(line, dictionary);

    const full = request.mode === "full";
    const moves = full ? pickMoves() : [];
    const ask = (rejected: string[]) =>
      generateJson<RawCandidates>(option, {
        system: buildSystemPrompt(request.genre, request.mode),
        user: buildUserPrompt({ ...request, rejected }, countSyllables(partial), moves),
        schema: candidatesSchema(),
        signal: req.signal,
      }).then((r) => (r.candidates ?? []).map((c) => ({ text: String(c.text ?? ""), strategy: String(c.strategy ?? "") })));

    const pick = (raw: { text: string; strategy: string }[]) =>
      filterCandidates(
        {
          raw,
          partial,
          genre: request.genre,
          targetSyllables: request.targetSyllables,
          rhymeTarget: request.rhymeTarget,
          writerText: [request.before, request.after, ...request.voiceLines].join("\n"),
          references: [],
          rejected: request.rejected,
          limit: full ? 5 : 1,
        },
        { countSyllables, rhymeKind: (a, b) => rhymeKind(a, b, dictionary) },
      );

    let raw = await ask(request.rejected);
    let candidates = pick(raw);
    if (full && candidates.length < MIN_FULL) {
      // The model sometimes returns one or two lines; one more ask, told what it already offered.
      raw = [...raw, ...(await ask([...raw.map((c) => c.text), ...request.rejected]))];
      candidates = pick(raw);
    }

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
