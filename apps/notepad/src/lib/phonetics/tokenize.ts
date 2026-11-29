export interface Token {
  text: string;
  /** Offset of the first character in the original line. */
  start: number;
  /** Offset one past the last character. */
  end: number;
}

const SECTION_LABEL = /^\s*\[[^\]]*\]\s*$/;

// Number-ish tokens first ($500, 24/7, 2,000, 808s, 9mm, 90's), then words
// with internal apostrophes (y'all, i'ma, ain't).
const CORE =
  /\$?\d+(?:[/.,:]\d+)*[A-Za-z]*(?:['’][A-Za-z]+)?|[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)*/g;

const LEADING_ELISIONS = new Set([
  "bout",
  "cause",
  "cept",
  "cos",
  "coz",
  "cuz",
  "em",
  "fore",
  "kay",
  "n",
  "neath",
  "nuff",
  "round",
  "sup",
  "til",
  "till",
  "tween",
]);

const isApostrophe = (ch: string | undefined) => ch === "'" || ch === "’";
const isWordChar = (ch: string | undefined) =>
  ch !== undefined && /[A-Za-z0-9]/.test(ch);

export function isSectionLabel(line: string): boolean {
  return SECTION_LABEL.test(line);
}

/** Word tokens of a lyric line with offsets; section labels have none. */
export function tokenize(line: string): Token[] {
  if (isSectionLabel(line)) return [];
  const tokens: Token[] = [];
  for (const match of line.matchAll(CORE)) {
    const core = match[0];
    let start = match.index ?? 0;
    let end = start + core.length;
    if (
      isApostrophe(line[start - 1]) &&
      !isWordChar(line[start - 2]) &&
      LEADING_ELISIONS.has(core.toLowerCase())
    ) {
      start--;
    }
    if (
      /in$/i.test(core) &&
      isApostrophe(line[end]) &&
      !isWordChar(line[end + 1])
    ) {
      end++;
    }
    tokens.push({ text: line.slice(start, end), start, end });
  }
  return tokens;
}

/** Length of the line once trailing `(ad-lib)` groups are removed. */
function lyricEnd(line: string): number {
  let rest = line;
  for (;;) {
    const stripped = rest.replace(/\s*\([^()]*\)?\s*$/, "");
    if (stripped === rest) return rest.trimEnd().length;
    rest = stripped;
  }
}

/** Tokens before any trailing ad-libs; all tokens when the line is only ad-libs. */
export function lyricTokens(line: string): Token[] {
  const tokens = tokenize(line);
  const end = lyricEnd(line);
  const main = tokens.filter((t) => t.end <= end);
  return main.length > 0 ? main : tokens;
}
