import { pronounceNumber } from "./numbers";
import { OVERRIDES, spellLetters } from "./overrides";
import { pluralize, splitPhones } from "./phones";
import type { PronDict } from "./types";

export function normalizeWord(token: string): string {
  return token.replace(/[’‘]/g, "'").toLowerCase();
}

function lookupVariants(key: string): string[] {
  const variants = [key];
  const bare = key.replace(/^'+|'+$/g, "");
  if (key.endsWith("in'")) variants.push(`${key.slice(0, -1)}g`);
  if (bare !== key) variants.push(bare);
  if (/[a-z]in$/.test(bare)) variants.push(`${bare}g`);
  if (bare.includes("'")) variants.push(bare.replace(/'/g, ""));
  return variants;
}

function lookup(key: string, dict: PronDict): string[] | null {
  for (const variant of lookupVariants(key)) {
    const pron = dict[variant];
    if (pron !== undefined) return splitPhones(pron);
  }
  return null;
}

function isInitialism(token: string, dict: PronDict | undefined): boolean {
  if (!/^[A-Z]{2,5}$/.test(token)) return false;
  // Without the dictionary we can't tell "LOVE" from "NBA"; only spell out
  // vowelless tokens, which can't be read as words anyway.
  return dict ? dict[token.toLowerCase()] === undefined : !/[AEIOUY]/.test(token);
}

/**
 * Phones for a token, one array per spoken word (`24/7` is three words).
 * Order: slang overrides, numbers, dictionary, initialisms, then plurals of
 * any of those. Null when the token can't be pronounced.
 */
export function pronounce(token: string, dict?: PronDict): string[][] | null {
  const raw = token.replace(/[’‘]/g, "'");
  const key = raw.toLowerCase();
  if (key.length === 0) return null;

  const override = OVERRIDES.get(key);
  if (override) return override.map((w) => [...w]);

  const number = pronounceNumber(key);
  if (number) return number;

  const found = dict ? lookup(key, dict) : null;
  if (found) return [found];

  if (isInitialism(raw, dict)) return [spellLetters(raw)];

  const plural = key.match(/^(.{2,}?)(?:'s|s)$/);
  if (plural) {
    const stemToken = raw.slice(0, plural[1].length);
    const stem = pronounce(stemToken, dict);
    if (stem) {
      stem[stem.length - 1] = pluralize(stem[stem.length - 1]);
      return stem;
    }
  }
  return null;
}

/** All phones of a token as one sequence. */
export function wordPhones(token: string, dict?: PronDict): string[] | null {
  const words = pronounce(token, dict);
  return words ? words.flat() : null;
}
