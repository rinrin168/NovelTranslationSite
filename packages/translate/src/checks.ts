import type { TermKind } from "@nt/shared";
import type { Para } from "./split.ts";

export type GlossaryEntry = {
  source: string;
  english: string;
  kind: TermKind;
  gender: "male" | "female" | "other" | "unknown" | null;
  confirmed: boolean;
};

const HAN = /\p{Script=Han}/u;
const chars = (list: Para[]) => list.reduce((n, p) => n + p.text.length, 0);

/**
 * Problems mean the part must be redone. Warnings are kept and shown to the reader.
 * From the design's Checks table:
 *  - every paragraph number present exactly once  -> problem (retry, then split)
 *  - no Chinese text left over                    -> problem (retry)
 *  - English length plausible                      -> warning (after the retry)
 *  - confirmed glossary names used                 -> warning (after the retry)
 */
export function checkPart(
  source: Para[],
  result: Para[],
  glossary: GlossaryEntry[] = [],
): { problems: string[]; warnings: string[] } {
  const problems: string[] = [];
  const warnings: string[] = [];
  const wanted = new Set(source.map((p) => p.id));
  const seen = new Set<number>();
  for (const p of result) {
    if (!wanted.has(p.id)) problems.push(`unknown paragraph ${p.id}`);
    if (seen.has(p.id)) problems.push(`repeated paragraph ${p.id}`);
    seen.add(p.id);
    if (!p.text.trim()) problems.push(`empty paragraph ${p.id}`);
    if (HAN.test(p.text)) problems.push(`Chinese left in ${p.id}`);
  }
  for (const id of wanted) {
    if (!seen.has(id)) problems.push(`missing paragraph ${id}`);
  }

  const ratio = chars(result) / Math.max(1, chars(source));
  if (chars(source) > 200 && (ratio < 1.5 || ratio > 8)) {
    warnings.push(`unusual length, ${ratio.toFixed(1)} times the original`);
  }

  const original = source.map((p) => p.text).join("\n");
  const english = result.map((p) => p.text).join("\n").toLowerCase();
  for (const entry of glossary) {
    if (!entry.confirmed) continue;
    if (original.includes(entry.source) && !english.includes(entry.english.toLowerCase())) {
      warnings.push(`"${entry.english}" (${entry.source}) was not used`);
    }
  }
  return { problems, warnings };
}

/** Only the glossary entries that appear in this part, longest first. */
export function entriesInPart(source: Para[], glossary: GlossaryEntry[]): GlossaryEntry[] {
  const text = source.map((p) => p.text).join("\n");
  return glossary
    .filter((g) => g.source && text.includes(g.source))
    .sort((a, b) => b.source.length - a.source.length);
}
