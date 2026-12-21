// Turning the text of an imported book (an ePub or a PDF) into chapters.

import { chineseShare } from "./index.ts";

export type BookChapter = { title: string; paragraphs: string[] };

/** The language of a book, from a sample of its text. */
export function detectLanguage(text: string): "zh" | "en" {
  return chineseShare(text.slice(0, 20_000)) >= 0.3 ? "zh" : "en";
}

const CN_NUM = "0-9０-９零〇一二三四五六七八九十百千两";
const HEADING = new RegExp(
  `^\\s*(第\\s*[${CN_NUM}]+\\s*[章节回卷集部篇]|chapter\\s+([0-9]+|[ivxlcdm]+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\\b|prologue\\b|epilogue\\b|序章|楔子|尾声|后记|番外)`,
  "i",
);

/** A short line that opens a chapter: "第12章 …", "Chapter 12: …", "Prologue". */
export const isChapterHeading = (line: string) => line.length <= 80 && HEADING.test(line);

/**
 * PDF text comes as lines cut where the page ends them. Join the lines of one paragraph: a line that stops
 * without ending punctuation continues on the next. Blank lines always end a paragraph.
 */
export function linesToParagraphs(lines: string[]): string[] {
  const out: string[] = [];
  let current = "";
  const flush = () => {
    if (current.trim()) out.push(current.trim());
    current = "";
  };
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (!line) {
      flush();
      continue;
    }
    if (isChapterHeading(line)) {
      flush();
      out.push(line);
      continue;
    }
    const zh = chineseShare(line) > 0.5;
    current += current && !zh ? ` ${line}` : line;
    if (/[。！？!?…”」』"’)]$/.test(line) || (!zh && /[.!?]["”’)]?$/.test(line))) flush();
  }
  flush();
  return out;
}

/** Cut a long run of paragraphs into pieces of about `size` characters, between paragraphs. */
export function chunkParagraphs(paragraphs: string[], size: number): string[][] {
  const chunks: string[][] = [];
  let current: string[] = [];
  let length = 0;
  for (const p of paragraphs) {
    if (length > 0 && length + p.length > size) {
      chunks.push(current);
      current = [];
      length = 0;
    }
    current.push(p);
    length += p.length;
  }
  if (current.length) chunks.push(current);
  return chunks;
}

/**
 * Chapters from a book's paragraphs: a new chapter starts at each heading line. A book with fewer than two
 * headings has no chapters to find, so it is cut into parts of about `fallbackSize` characters instead.
 */
export function splitByHeadings(paragraphs: string[], fallbackSize: number): BookChapter[] {
  const starts = paragraphs.flatMap((p, i) => (isChapterHeading(p) ? [i] : []));
  if (starts.length < 2) {
    return chunkParagraphs(paragraphs, fallbackSize).map((paragraphs, i) => ({ title: `Part ${i + 1}`, paragraphs }));
  }
  const chapters: BookChapter[] = [];
  const front = paragraphs.slice(0, starts[0]);
  if (front.join("").length >= 500) chapters.push({ title: "Preface", paragraphs: front });
  starts.forEach((start, n) => {
    const end = starts[n + 1] ?? paragraphs.length;
    const body = paragraphs.slice(start + 1, end);
    if (body.length) chapters.push({ title: paragraphs[start], paragraphs: body });
  });
  return chapters;
}

/** Keep every chapter within `max` characters: a longer one becomes "Title (part 2)" and so on. */
export function limitChapters(chapters: BookChapter[], max: number): BookChapter[] {
  return chapters.flatMap((chapter) => {
    // A paragraph longer than the limit is cut too, so no part can pass it.
    const pieces = chapter.paragraphs.flatMap((p) => (p.length > max ? (p.match(new RegExp(`[\\s\\S]{1,${max}}`, "g")) ?? [p]) : [p]));
    const parts = chunkParagraphs(pieces, max);
    if (parts.length <= 1) return [{ title: chapter.title, paragraphs: pieces }];
    return parts.map((paragraphs, i) => ({ title: i === 0 ? chapter.title : `${chapter.title} (part ${i + 1})`, paragraphs }));
  });
}
