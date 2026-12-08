import type { Para } from "@nt/shared";

export type { Para };

// Group paragraphs into parts without cutting a paragraph.
export function splitParts(paras: Para[], maxChars = 2500): Para[][] {
  const parts: Para[][] = [];
  let part: Para[] = [];
  let size = 0;
  for (const p of paras) {
    if (part.length > 0 && size + p.text.length > maxChars) {
      parts.push(part);
      part = [];
      size = 0;
    }
    part.push(p);
    size += p.text.length;
  }
  if (part.length > 0) parts.push(part);
  return parts;
}

/** How many parts are finished, given the English paragraphs saved so far. */
export function partProgress(source: Para[], translated: { id: number }[], maxChars = 2500) {
  const parts = splitParts(source, maxChars);
  const have = new Set(translated.map((p) => p.id));
  const done = parts.filter((part) => part.every((p) => have.has(p.id))).length;
  return { done, total: parts.length };
}
