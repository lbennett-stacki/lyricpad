/**
 * Slang and rap spellings, checked before the dictionary so they work before
 * it loads and win over CMU's readings (CMU has "og" as one syllable, "outta"
 * as "OO-tuh", "mic" as "mick"). A `|` separates words when one token is several words.
 */
const RAW: Readonly<Record<string, string>> = {
  finna: "F IH1 N AH0",
  tryna: "T R AY1 N AH0",
  "i'ma": "AY1 M AH0",
  ima: "AY1 M AH0",
  imma: "AY1 M AH0",
  ion: "AY1 | D OW1 N T",
  homie: "HH OW1 M IY0",
  shawty: "SH AO1 R T IY0",
  lil: "L IH1 L",
  "lil'": "L IH1 L",
  "'em": "AH0 M",
  ya: "Y AH0",
  gon: "G AA1 N",
  "gon'": "G AA1 N",
  gotta: "G AA1 T AH0",
  kinda: "K AY1 N D AH0",
  sorta: "S AO1 R T AH0",
  outta: "AW1 T AH0",
  lemme: "L EH1 M IY0",
  gimme: "G IH1 M IY0",
  dawg: "D AO1 G",
  bruh: "B R AH1",
  opps: "AA1 P S",
  drip: "D R IH1 P",
  skrrt: "S K ER1 T",
  og: "OW1 JH IY1",
  vvs: "V IY1 V IY1 EH1 S",
  amg: "EY1 EH1 M JH IY1",
  ayy: "EY1",
  ay: "EY1",
  yeah: "Y EH1",
  nah: "N AA1",
  ooh: "UW1",
  uh: "AH1",
  aight: "AY1 T",
  fam: "F AE1 M",
  bae: "B EY1",
  hella: "HH EH1 L AH0",
  lowkey: "L OW1 K IY1",
  cuz: "K AH1 Z",
  "'cuz": "K AH1 Z",
  wanna: "W AA1 N AH0",
  gonna: "G AA1 N AH0",
  mic: "M AY1 K",
};

export const OVERRIDES: ReadonlyMap<string, readonly string[][]> = new Map(
  Object.entries(RAW).map(([word, pron]) => [
    word,
    pron.split("|").map((w) => w.trim().split(/\s+/)),
  ]),
);

const LETTERS: Readonly<Record<string, string>> = {
  a: "EY1",
  b: "B IY1",
  c: "S IY1",
  d: "D IY1",
  e: "IY1",
  f: "EH1 F",
  g: "JH IY1",
  h: "EY1 CH",
  i: "AY1",
  j: "JH EY1",
  k: "K EY1",
  l: "EH1 L",
  m: "EH1 M",
  n: "EH1 N",
  o: "OW1",
  p: "P IY1",
  q: "K Y UW1",
  r: "AA1 R",
  s: "EH1 S",
  t: "T IY1",
  u: "Y UW1",
  v: "V IY1",
  w: "D AH1 B AH0 L Y UW0",
  x: "EH1 K S",
  y: "W AY1",
  z: "Z IY1",
};

export function spellLetters(word: string): string[] {
  return [...word.toLowerCase()].flatMap((ch) => LETTERS[ch].split(" "));
}
