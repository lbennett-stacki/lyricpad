import { NextResponse } from "next/server";
import type { ModelsResponse } from "~/lib/lyrics/types";
import { availableOptions, defaultModels } from "~/server/models";

export const dynamic = "force-dynamic";

export const GET = () =>
  NextResponse.json({
    options: availableOptions().map(({ id, label, available }) => ({ id, label, available })),
    defaults: defaultModels(),
  } satisfies ModelsResponse);
