import { pluralize, splitPhones } from "./phones";

const ONES = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const TENS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
];

// Built in so numbers work before the dictionary loads.
const WORD_PHONES: Readonly<Record<string, string>> = {
  zero: "Z IH1 R OW0",
  oh: "OW1",
  one: "W AH1 N",
  two: "T UW1",
  three: "TH R IY1",
  four: "F AO1 R",
  five: "F AY1 V",
  six: "S IH1 K S",
  seven: "S EH1 V AH0 N",
  eight: "EY1 T",
  nine: "N AY1 N",
  ten: "T EH1 N",
  eleven: "IH0 L EH1 V AH0 N",
  twelve: "T W EH1 L V",
  thirteen: "TH ER1 T IY1 N",
  fourteen: "F AO1 R T IY1 N",
  fifteen: "F IH1 F T IY1 N",
  sixteen: "S IH1 K S T IY1 N",
  seventeen: "S EH1 V AH0 N T IY1 N",
  eighteen: "EY1 T IY1 N",
  nineteen: "N AY1 N T IY1 N",
  twenty: "T W EH1 N T IY0",
  thirty: "TH ER1 D IY0",
  forty: "F AO1 R T IY0",
  fifty: "F IH1 F T IY0",
  sixty: "S IH1 K S T IY0",
  seventy: "S EH1 V AH0 N T IY0",
  eighty: "EY1 T IY0",
  ninety: "N AY1 N T IY0",
  hundred: "HH AH1 N D R AH0 D",
  thousand: "TH AW1 Z AH0 N D",
  million: "M IH1 L Y AH0 N",
  billion: "B IH1 L Y AH0 N",
  dollar: "D AA1 L ER0",
  dollars: "D AA1 L ER0 Z",
  k: "K EY1",
  millimeter: "M IH1 L AH0 M IY2 T ER0",
};

function under100(n: number): string[] {
  if (n < 20) return [ONES[n]];
  const tens = TENS[Math.floor(n / 10)];
  return n % 10 === 0 ? [tens] : [tens, ONES[n % 10]];
}

function under1000(n: number): string[] {
  if (n < 100) return under100(n);
  const rest = n % 100;
  return [
    ONES[Math.floor(n / 100)],
    "hundred",
    ...(rest === 0 ? [] : under100(rest)),
  ];
}

const SCALES: ReadonlyArray<readonly [number, string]> = [
  [1e9, "billion"],
  [1e6, "million"],
  [1e3, "thousand"],
];

function integerWords(n: number): string[] {
  if (n === 0) return ["zero"];
  const words: string[] = [];
  let rest = n;
  for (const [size, name] of SCALES) {
    if (rest >= size) {
      words.push(...under1000(Math.floor(rest / size)), name);
      rest %= size;
    }
  }
  if (rest > 0) words.push(...under1000(rest));
  return words;
}

/** How a rapper reads a digit string: 808 "eight oh eight", 2026 "twenty twenty six". */
export function readDigits(digits: string): string[] | null {
  if (!/^\d+$/.test(digits) || digits.length > 12) return null;
  if (digits.length > 1 && digits[0] === "0") {
    return [...digits].map((d) => (d === "0" ? "oh" : ONES[Number(d)]));
  }
  const n = Number(digits);
  if (digits.length === 3 && digits[1] === "0" && digits[2] !== "0") {
    return [ONES[Number(digits[0])], "oh", ONES[Number(digits[2])]];
  }
  if (digits.length === 4 && n % 1000 !== 0 && !(n > 2000 && n < 2010)) {
    const high = Math.floor(n / 100);
    const low = n % 100;
    if (low === 0) return [...under100(high), "hundred"];
    if (n >= 1100 && n < 2100) {
      return [
        ...under100(high),
        ...(low < 10 ? ["oh", ONES[low]] : under100(low)),
      ];
    }
  }
  return integerWords(n);
}

/** Words for number-ish tokens like `24`, `24/7`, `$500`, `808s`, `9mm`, `100k`. */
export function numberWords(
  key: string,
): { words: string[]; plural: boolean } | null {
  const read = (s: string) => readDigits(s.replace(/,/g, ""));
  let m: RegExpMatchArray | null;

  if ((m = key.match(/^\$(\d{1,3}(?:,\d{3})+|\d+)(k)?$/))) {
    const words = read(m[1]);
    if (!words) return null;
    if (m[2]) return { words: [...words, "k"], plural: false };
    return {
      words: [...words, m[1] === "1" ? "dollar" : "dollars"],
      plural: false,
    };
  }
  if ((m = key.match(/^(\d+)\/(\d+)$/))) {
    const a = read(m[1]);
    const b = read(m[2]);
    return a && b ? { words: [...a, ...b], plural: false } : null;
  }
  if ((m = key.match(/^(\d{1,3}(?:,\d{3})+|\d+)(s|'s|k|mm)?$/))) {
    const words = read(m[1]);
    if (!words) return null;
    const suffix = m[2];
    if (suffix === "k") return { words: [...words, "k"], plural: false };
    if (suffix === "mm") {
      return { words: [...words, "millimeter"], plural: false };
    }
    return { words, plural: suffix === "s" || suffix === "'s" };
  }
  return null;
}

export function pronounceNumber(key: string): string[][] | null {
  const parsed = numberWords(key);
  if (!parsed) return null;
  const phones = parsed.words.map((w) => splitPhones(WORD_PHONES[w]));
  if (parsed.plural) {
    phones[phones.length - 1] = pluralize(phones[phones.length - 1]);
  }
  return phones;
}
