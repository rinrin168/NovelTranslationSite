// Turning the text of an imported book (an ePub or a PDF) into chapters.

import { chineseShare } from "./index.ts";

export type BookChapter = { title: string; paragraphs: string[] };

/** The language of a book, from a sample of its text. */
export function detectLanguage(text: string): "zh" | "en" {
  return chineseShare(text.slice(0, 20_000)) >= 0.3 ? "zh" : "en";
}

const CN_NUM = "0-9０-９零〇一二三四五六七八九十百千两";
const HEADING = new RegExp(
  `^\\s*(第\\s*[${CN_NUM}]+\\s*[章节回卷集部篇]|ch\\.?\\s*[0-9]+(\\.[0-9]+)?\\s*(?=[:：–—-]|$)|chapter\\s+([0-9]+|[ivxlcdm]+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\\b|extras?\\s+[0-9]+(\\s*[-–~]\\s*[0-9]+)?\\s*(?=[:：]|$)|prologue\\b|epilogue\\b|序章|楔子|尾声|后记|番外)`,
  "i",
);

// A saved web page often puts the book's name first: "Book Name – Chapter 3 : Title", "[Book Name] Chapter 3",
// "Book Name: Extras 1-4".
const BOOK_PREFIX =
  /^(\s*[[【][^\]】]{1,60}[\]】]\s*(?=(chapter|extras?)\s+[0-9]+)|.{1,60}?\s[–—-]\s+(?=(chapter|extras?)\s+[0-9]+)|.{1,60}?:\s+(?=extras?\s+[0-9]+(\s*[-–~]\s*[0-9]+)?\s*$))/i;

/** The chapter part of a heading: without the book's name, and "Chapter Ch1" (or "ABCD Ch 1") as "Chapter 1". */
const ownHeading = (line: string) =>
  line.replace(BOOK_PREFIX, "").replace(/^\s*(chapter\s+|[A-Z]{2,10}\s+)?ch\.?\s*(?=[0-9]+(\.[0-9]+)?\s*([:：–—-]|$))/i, "Chapter ");

// "Chapter 12 – ": what follows is a title, so the line may be longer than a heading without one.
const TITLED = /^\s*(chapter|extras?)\s+[0-9]+\s*[:：–—-]/i;

/**
 * A short line that opens a chapter: "第12章 …", "Chapter 12: …", "Prologue". A lower-case "chapter" is the
 * middle of a sentence that was cut by the end of a line.
 */
export const isChapterHeading = (line: string) => {
  if (line.length > 220 || /^\s*(chapter|extra)/.test(line)) return false;
  const own = ownHeading(line);
  return (line.length <= 80 || TITLED.test(own)) && HEADING.test(own);
};

// Notes under a title are often printed in its font: "Trigger warning: …", "Translator's Note: …".
const NOTE = /^\W*((trigger|content)\s+warnings?|((translator|author|editor)['’]?s?['’]?\s+)?notes?|TW|CW|TN|T\/N)\s*[:：]/i;

/** A printed line of a PDF page, with the font it opens with. */
export type PrintedLine = { text: string; style: string };

/** Some PDFs print the last line of a page again at the top of the next one. Leave the second one out. */
function dropRepeatedLines(pages: PrintedLine[][]): PrintedLine[][] {
  const repeated = pages.map((page, i) => {
    const first = page.findIndex((l) => l.text.trim());
    const last = pages[i - 1]?.findLast((l) => l.text.trim());
    return first >= 0 && last && last.text.trim() === page[first].text.trim() ? first : -1;
  });
  // Once or twice is the story itself saying the same thing again.
  if (repeated.filter((r) => r >= 0).length < Math.max(3, pages.length * 0.1)) return pages;
  return pages.map((page, i) => (repeated[i] < 0 ? page : page.filter((_, n) => n !== repeated[i])));
}

/**
 * The lines of a PDF, with each chapter title in one piece. A long title is printed on two or more lines in the
 * font of the heading, and the story starts where the font changes. When the font doesn't change (a contents
 * page, or a book set in one font), the heading is left as it is.
 */
export function pdfLines(pages: PrintedLine[][]): string[] {
  const lines = dropRepeatedLines(pages).flat();
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const { text, style } = lines[i];
    if (!isChapterHeading(text.trim())) {
      out.push(text);
      continue;
    }
    let title = text.trim();
    let end = i + 1;
    let note = false;
    for (; end < lines.length; end++) {
      const next = lines[end];
      if (!next.text.trim()) continue;
      if (next.style !== style || isChapterHeading(next.text.trim())) break;
      note = NOTE.test(next.text.trim());
      if (note) break;
      title += ` ${next.text.trim()}`;
      if (end - i > 6) break;
    }
    const after = lines.slice(end, end + 5);
    if (end - i <= 6 && after.length > 0 && (note || after.every((l) => l.style !== style)) && isChapterHeading(title)) {
      out.push(title);
      i = end - 1;
    } else out.push(text);
  }
  return out;
}

/**
 * True for text that was cut where printed lines ended (a PDF, or an ePub made from one): many lines then
 * start in the middle of a sentence, which paragraphs written as paragraphs almost never do.
 */
export function looksLineBroken(lines: string[]): boolean {
  const midSentence = lines.filter((l) => /^\s*[a-z]/.test(l)).length;
  return lines.length >= 20 && midSentence / lines.length > 0.04;
}

const PAGE_COUNT = /^\d{1,4}\s*\/\s*\d{1,4}$/;
const LONE_NUMBER = /^\d{1,3}$/;
const WEB_ADDRESS = /^(https?:\/\/\S+|(www\.)?[\w-]+(\.[\w-]+)*\.[a-z]{2,}\/\S*)$/i;
const DATE = /^(January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4}$/;

/**
 * Removes what printing adds to a page: page counts, page and footnote numbers, web addresses, the date under
 * a heading and the heading repeated on each page. A heading keeps only its chapter part.
 */
export function removePageFurniture(lines: string[]): string[] {
  const out: string[] = [];
  let heading = "";
  let justOpened = false;
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, " ").trim();
    if (PAGE_COUNT.test(line) || LONE_NUMBER.test(line) || WEB_ADDRESS.test(line)) continue;
    if (justOpened && DATE.test(line)) continue;
    if (isChapterHeading(line)) {
      const title = ownHeading(line).replace(/\s+:\s*/, ": ");
      if (title === heading || (heading.startsWith(title) && headingKey(title) === headingKey(heading))) continue;
      heading = title;
      justOpened = true;
      out.push(title);
      continue;
    }
    if (line) justOpened = false;
    out.push(line);
  }
  return out;
}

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
  return moveStrayChapters(dropContentsEntries(chapters));
}

/** "chapter 25" for "Chapter 25: Broken Cocoon", "第3章" for "第3章 …"; the whole title when unnumbered. */
const headingKey = (title: string) => (title.match(/^\s*(第[^章节回卷集部篇]*[章节回卷集部篇]|[a-z]+\s+\d+(\.\d+)?)/i)?.[1] ?? title).toLowerCase().replace(/\s+/g, " ").trim();

/**
 * A book's contents page lists the headings, and a line under one of them (a volume name, say) makes it look
 * like a very short chapter. The same heading comes again later with the real text, so the short one goes. The
 * last heading of the list also gets the notes printed under the list, so it is compared with the real chapter.
 */
function dropContentsEntries(chapters: BookChapter[]): BookChapter[] {
  const size = (c: BookChapter) => c.paragraphs.join("").length;
  const longest = new Map<string, number>();
  chapters.forEach((c, i) => {
    const key = headingKey(c.title);
    const best = longest.get(key);
    if (size(c) >= 300 && (best === undefined || size(c) >= size(chapters[best]))) longest.set(key, i);
  });
  return chapters.filter((c, i) => {
    const real = longest.get(headingKey(c.title)) ?? -1;
    if (real <= i) return true;
    if (size(c) < 300) return false;
    // With this much text it is only a contents entry when the title is the same too: in a book of several
    // volumes the numbers start again, and "Chapter 1" of each is a chapter.
    const sameTitle = c.title.length > headingKey(c.title).length + 3 && chapters[real].title.startsWith(c.title);
    return !sameTitle || size(c) > 2000 || size(c) * 4 > size(chapters[real]);
  });
}

/** The number in "Chapter 25: …"; null for any other title. */
const chapterNumber = (title: string) => {
  const n = title.match(/^\s*chapter\s+(\d+)(?![\d.])/i)?.[1];
  return n ? Number(n) : null;
};

/**
 * Some files have one chapter in the wrong place: 84, 163, 85 … 162, 164. It moves only when the numbers around
 * it join up without it and there is exactly one gap that it fits.
 */
function moveStrayChapters(chapters: BookChapter[]): BookChapter[] {
  let out = chapters;
  for (const stray of chapters) {
    const n = chapterNumber(stray.title);
    const at = out.indexOf(stray);
    const before = at > 0 ? chapterNumber(out[at - 1].title) : null;
    const after = at < out.length - 1 ? chapterNumber(out[at + 1].title) : null;
    if (n === null || before === null || after !== before + 1 || n === before || n === after) continue;
    const rest = out.filter((c) => c !== stray);
    const gaps = rest.flatMap((c, i) =>
      i > 0 && chapterNumber(rest[i - 1].title) === n - 1 && chapterNumber(c.title) === n + 1 ? [i] : [],
    );
    if (gaps.length === 1) out = [...rest.slice(0, gaps[0]), stray, ...rest.slice(gaps[0])];
  }
  return out;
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
