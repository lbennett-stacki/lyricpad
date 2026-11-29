import type { Genre, SectionKind, SuggestMode, SuggestRequest } from "./types";
import { STRATEGIES } from "./types";

/** Imagery that shows up in model-written lyrics far more than in real ones. */
export const STOCK_IMAGERY = [
  "neon",
  "echoes",
  "shadows",
  "whispers",
  "tapestry",
  "symphony",
  "embers",
  "ashes",
  "chasing dreams",
  "rise above",
  "broken wings",
  "city lights",
  "fire in my soul",
  "in the dead of night",
  "against all odds",
  "stars align",
  "shattered",
];

export const GENRE_AVOID: Record<Genre, string[]> = {
  rap: ["grind", "hustle", "haters", "came from nothing", "on top of the world"],
  rnb: ["healing", "boundaries", "toxic", "energy", "journey", "closure", "validate"],
  pop: ["dancing in the rain", "heart of gold", "wildfire"],
  open: [],
};

const GENRE_NAMES: Record<Genre, string> = {
  rap: "rap",
  rnb: "R&B",
  pop: "pop",
  open: "songwriting",
};

const GENRE_CRAFT: Record<Genre, string> = {
  rap: `- Bars ride a four-beat count. Pack or space the syllables so the bar sits in the pocket; the syllable target is a guide, not a ceiling.
- Rhyme drives the bar. Chain multisyllabic rhymes across bars ("parking lot" / "heart'll stop"), stack internal rhymes, and bend vowels the way the writer's accent does.
- A punchline pays off a setup from the bar before it. Double meanings and wordplay beat plain statements.
- Specifics over claims: which car, which block, what it cost, who was there, what time it was.
- Ad-libs go in parentheses, and only if the writer uses them.
- Profanity and street language are fine when the writer's voice has them. Do not clean the writer up.`,
  rnb: `- Written to be sung: fewer syllables than a rap bar, open vowels (ay, oh, ee) on the held notes at line ends, room to breathe.
- Conversational and addressed to one person, like something said at 2 a.m., including the unflattering part.
- Small physical details carry the feeling: the hoodie, the read receipt, the side of the bed, the voice note at 3:12.
- Repetition, a half-finished phrase, or one stretched word can be the hook.
- Skip counselling vocabulary (healing, boundaries, toxic, growth, energy, journey, closure) unless the writer already uses it.`,
  pop: `- One clear idea per section. The hook is short, singable and repeatable.
- Plain words, strong vowels on the long notes, and a concrete picture in every verse line.
- Verses move the story forward, the pre-hook lifts, the hook lands the title.`,
  open: `- Match the genre the song so far already implies, and keep its line lengths and rhyme habits.
- Concrete, specific detail in every line. Plain words over poetic ones.`,
};

const SECTION_GUIDE: Record<SectionKind, string> = {
  verse: "verse: move the story with new detail; do not restate the hook",
  prehook: "pre-hook: build tension and lead into the hook",
  hook: "hook: short, repeatable, one idea, easy to sing back",
  bridge: "bridge: change the angle, the time or the speaker",
  intro: "intro: set the scene in a line or two",
  outro: "outro: land the idea or leave it open on purpose",
};

function avoidList(genre: Genre): string {
  return [...STOCK_IMAGERY, ...GENRE_AVOID[genre]].join(", ");
}

/** Genre craft and the machine-writing tells, shared by line suggestions and whole-song drafts. */
export function craftGuide(genre: Genre): string {
  return `Craft
${GENRE_CRAFT[genre]}

What makes a line read as machine-written, and what to do instead
- Stock imagery: ${avoidList(genre)}. Use something you could photograph instead: a brand, a street, a time on a clock, an amount, a thing someone actually said. The writer may use these words themselves; you should not introduce them.
- Naming the feeling (pain, love, soul, heart) instead of showing what the person did because of it.
- Explaining the metaphor, or ending the line on its moral.
- A tidy one-syllable end rhyme on every line, every line the same length. Vary it, and let rhymes sit inside the line as well as at the end.
- Grammar the writer would not use. Contract, drop and bend words the way the voice does.
- Slang the writer has not used, or slang from another region or era.`;
}

/** Stable per (genre, mode), so the provider can cache it. */
export function buildSystemPrompt(genre: Genre, mode: SuggestMode): string {
  const output =
    mode === "fast"
      ? `Return exactly one candidate with strategy "natural": the line the writer would most likely keep.`
      : `Return five candidates, one per strategy, in this order:
- natural: the most natural continuation
- internal: dense internal and multisyllabic rhyme
- image: built on one concrete, specific image
- flip: a punchline, double meaning or flip on the line before
- breath: a short line that leaves space`;

  return `You are a co-writer in a ${GENRE_NAMES[genre]} writing session. The writer owns the song. You offer lines they might keep, in their voice, not yours.

How to read the request
- <song> holds the song so far. [CURSOR] marks where your words go. Text after [CURSOR] already exists; what you write has to lead into it.
- <voice> holds the writer's own lines from other songs. Match their diction, slang, spelling, profanity and line length. Never reuse their lines.
- <style> describes a reference sound in words. Use it for feel only.
- <targets> gives the section, the syllable target and the rhyme sound to land on, when known.
- <rejected> lists lines the writer already turned down. Do not offer those or close variants of them.

${craftGuide(genre)}

Output
Return JSON matching the schema. Each candidate's text is lyric text only: one line, no quotes, no section labels, no commentary.
${output}`;
}

function block(tag: string, body: string): string {
  return `<${tag}>\n${body}\n</${tag}>`;
}

export function buildUserPrompt(req: SuggestRequest, partialSyllables: number): string {
  const lines = req.before.split("\n");
  const partial = lines[lines.length - 1] ?? "";
  const isPartial = partial.trim() !== "";
  const parts: string[] = [];

  parts.push(block("song", `${req.before}[CURSOR]${req.after}`));

  const voice = req.voiceLines.filter((l) => l.trim()).slice(0, 40);
  if (voice.length) parts.push(block("voice", voice.join("\n")));

  const style = [
    req.brief.trim() && `Brief: ${req.brief.trim()}`,
    req.styleCard.trim(),
  ]
    .filter(Boolean)
    .join("\n\n");
  if (style) parts.push(block("style", style));

  const targets: string[] = [`section: ${SECTION_GUIDE[req.section]}`];
  if (req.targetSyllables) {
    targets.push(
      isPartial
        ? `syllables: the finished line should be about ${req.targetSyllables} (±2); the existing part has ${partialSyllables}`
        : `syllables: about ${req.targetSyllables} (±2)`,
    );
  }
  if (req.rhymeTarget) {
    targets.push(
      `rhyme: end on a rhyme for "${req.rhymeTarget}". A slant or multisyllabic rhyme is better than a perfect one-syllable rhyme.`,
    );
  }
  if (req.bpm) targets.push(`tempo: ${req.bpm} bpm`);
  parts.push(block("targets", targets.join("\n")));

  const rejected = req.rejected.filter((l) => l.trim()).slice(-15);
  if (rejected.length) parts.push(block("rejected", rejected.join("\n")));

  parts.push(
    isPartial
      ? `The current line is unfinished: "${partial.trim()}". Each candidate is only the words that come after it, starting exactly where it stops.`
      : req.before.trim()
        ? "Write the next line."
        : "Write the opening line.",
  );

  return parts.join("\n\n");
}

/** Array length is enforced by the prompt and the server, since not every provider's strict mode accepts minItems/maxItems. */
export function candidatesSchema() {
  return {
    type: "object",
    properties: {
      candidates: {
        type: "array",
        items: {
          type: "object",
          properties: {
            strategy: { type: "string", enum: [...STRATEGIES] },
            text: { type: "string" },
          },
          required: ["strategy", "text"],
          additionalProperties: false,
        },
      },
    },
    required: ["candidates"],
    additionalProperties: false,
  } as const;
}
