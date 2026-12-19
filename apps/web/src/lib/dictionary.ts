import "server-only";
import { toneMarks } from "@nt/shared";

// Chinese-English entries from CC-CEDICT (https://cc-cedict.org), CC BY-SA 4.0, loaded when first needed.
type Raw = { traditional: string; simplified: string; pinyin: string; english: string[] };
export type DictEntry = { pinyin: string; meanings: string[] };
export type DictResult = { word: string; entries: DictEntry[]; chars: { char: string; pinyin: string; meaning: string }[] };

const globals = globalThis as unknown as { __cedict?: Promise<Map<string, DictEntry[]>> };

// Entries that only say "surname X" or "variant of Y" come after the real meanings.
const minor = (e: Raw) => /^(surname |variant of |old variant of |erhua variant of |see )/.test(e.english[0] ?? "");

/** "三國|三国[San1 guo2]" becomes "三国": the simplified form, without the numbered pinyin of the cross-reference. */
const clean = (meaning: string) =>
  meaning
    .replace(/[^\s|]+\|([^\s|\[]+)/g, "$1")
    .replace(/\s?\[[^\]]*\]/g, "")
    .replace(/\s+/g, " ")
    .trim();

function load(): Promise<Map<string, DictEntry[]>> {
  globals.__cedict ??= import("cedict-json").then((m) => {
    const rows = ((m as { default?: Raw[] }).default ?? (m as unknown as Raw[])) as Raw[];
    const map = new Map<string, (DictEntry & { minor: boolean })[]>();
    for (const row of rows) {
      const entry = { pinyin: toneMarks(row.pinyin), meanings: row.english.slice(0, 4).map(clean), minor: minor(row) };
      for (const key of new Set([row.simplified, row.traditional])) map.set(key, [...(map.get(key) ?? []), entry]);
    }
    return new Map(
      [...map].map(([key, list]) => [key, list.sort((a, b) => Number(a.minor) - Number(b.minor)).slice(0, 4).map(({ pinyin, meanings }) => ({ pinyin, meanings }))]),
    );
  });
  return globals.__cedict;
}

/**
 * The word at a position in a sentence: the sentence is cut into the longest dictionary words from left to
 * right, and the cut that holds the position is returned. A character the dictionary lacks stands alone.
 */
export async function wordAt(sentence: string, index: number): Promise<string> {
  const map = await load();
  const chars = [...sentence];
  let i = 0;
  while (i < chars.length) {
    let len = Math.min(8, chars.length - i);
    while (len > 1 && !map.has(chars.slice(i, i + len).join(""))) len--;
    if (index < i + len) return chars.slice(i, i + len).join("");
    i += len;
  }
  return chars[index] ?? "";
}

/** The meanings of a word, and of each of its characters when it is more than one. */
export async function lookup(word: string): Promise<DictResult> {
  const map = await load();
  const chars =
    [...word].length > 1
      ? [...word]
          .filter((c) => /\p{Script=Han}/u.test(c))
          .map((char) => {
            const first = map.get(char)?.[0];
            return { char, pinyin: first?.pinyin ?? "", meaning: first?.meanings[0] ?? "" };
          })
      : [];
  return { word, entries: map.get(word) ?? [], chars };
}
