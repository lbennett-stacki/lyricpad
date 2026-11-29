/** One color per rhyme family, reused by the inline highlights and the scheme letters. */
export const FAMILY_BG = [
  "bg-amber-400/30",
  "bg-sky-400/30",
  "bg-emerald-400/30",
  "bg-rose-400/30",
  "bg-violet-400/30",
  "bg-lime-400/30",
];

export const FAMILY_TEXT = [
  "text-amber-600 dark:text-amber-400",
  "text-sky-600 dark:text-sky-400",
  "text-emerald-600 dark:text-emerald-400",
  "text-rose-600 dark:text-rose-400",
  "text-violet-600 dark:text-violet-400",
  "text-lime-600 dark:text-lime-400",
];

export const familyIndex = (n: number) => ((n % FAMILY_BG.length) + FAMILY_BG.length) % FAMILY_BG.length;

/** Shared by the textarea and its highlight mirror; they must wrap identically. */
export const EDITOR_TEXT =
  "text-[16px] sm:text-[18px] leading-relaxed tracking-[-0.005em] whitespace-pre-wrap break-words";
