import type { UncertainWord } from "@/api/types";

/** Keep doubtful-word marks in place while the text is edited. A touched word is checked. */
export function shiftWords(before: string, after: string, words: UncertainWord[]): UncertainWord[] {
  const shortest = Math.min(before.length, after.length);
  let prefix = 0;
  while (prefix < shortest && before[prefix] === after[prefix]) prefix++;
  let suffix = 0;
  while (suffix < shortest - prefix && before.at(-1 - suffix) === after.at(-1 - suffix)) suffix++;
  const delta = after.length - before.length;
  const boundary = (char: string | undefined) => char === undefined || /\s/.test(char);

  return words.flatMap((word) => {
    if (word.end <= prefix && boundary(after[word.end])) return [word];
    const moved = { ...word, start: word.start + delta, end: word.end + delta };
    if (word.start >= before.length - suffix && boundary(after[moved.start - 1])) return [moved];
    return [];
  });
}
