"use client";

import { unzipSync, strFromU8 } from "fflate";
import {
  detectLanguage,
  limitChapters,
  isChapterHeading,
  linesToParagraphs,
  looksLineBroken,
  LIMITS,
  pdfLines,
  removePageFurniture,
  splitByHeadings,
  type BookChapter,
  type PrintedLine,
} from "@nt/shared";

export type ParsedBook = { title: string; language: "zh" | "en"; chapters: BookChapter[]; warnings: string[] };

/** A PDF or ePub, read in your browser: nothing is uploaded until you press Import. */
export async function readBook(file: File, onStatus: (text: string) => void): Promise<ParsedBook> {
  const name = file.name.replace(/\.[^.]+$/, "");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isPdf = /\.pdf$/i.test(file.name) || String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-";
  const isEpub = /\.epub$/i.test(file.name) || (bytes[0] === 0x50 && bytes[1] === 0x4b);
  if (isPdf) return readPdf(bytes, name, onStatus);
  if (isEpub) return readEpub(bytes, name, onStatus);
  throw new Error("Choose a PDF or an ePub file.");
}

/** Chapters sized for the language: Chinese chapters are translated, so they stay under the translation limit. */
function finish(title: string, chapters: BookChapter[], warnings: string[]): ParsedBook {
  const sample = chapters.slice(0, 5).flatMap((c) => c.paragraphs).join("");
  const language = detectLanguage(sample);
  const max = language === "zh" ? LIMITS.maxChapterChars : 100_000;
  const cleaned = limitChapters(
    chapters.filter((c) => c.paragraphs.join("").trim().length > 0),
    max,
  );
  return { title, language, chapters: cleaned, warnings };
}

// ---- PDF ---------------------------------------------------------------------

async function readPdf(bytes: Uint8Array, name: string, onStatus: (text: string) => void): Promise<ParsedBook> {
  const { getDocumentProxy, getMeta } = await import("unpdf");
  onStatus("Reading the PDF");
  const pdf = await getDocumentProxy(bytes);
  const pages: PrintedLine[][] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    if (n % 100 === 0) onStatus(`Reading page ${n} of ${pdf.numPages}`);
    const page = await pdf.getPage(n);
    const lines: PrintedLine[] = [{ text: "", style: "" }];
    for (const item of (await page.getTextContent()).items) {
      if (!("str" in item)) continue;
      const line = lines[lines.length - 1];
      if (!line.style && item.str.trim()) line.style = `${item.fontName} ${item.height.toFixed(1)}`;
      line.text += item.str;
      if (item.hasEOL) lines.push({ text: "", style: "" });
    }
    pages.push(lines);
  }
  const lines = pdfLines(pages);
  const total = lines.join("").replace(/\s/g, "").length;
  if (total < 200) {
    throw new Error("This PDF has no text to read. It may be scanned pages, which need text recognition first.");
  }
  const meta = await getMeta(pdf).catch(() => null);
  const title = String((meta?.info as { Title?: string } | undefined)?.Title ?? "").trim() || name;
  onStatus("Finding the chapters");
  const paragraphs = linesToParagraphs(removePageFurniture(lines));
  const warnings: string[] = [];
  const chapters = splitByHeadings(paragraphs, 6000);
  if (chapters.every((c) => /^Part \d+$/.test(c.title))) {
    warnings.push("No chapter headings were found, so the book was cut into parts. You can rename them later.");
  }
  return finish(title, chapters, warnings);
}

// ---- ePub --------------------------------------------------------------------

const BLOCKS = "p,div,h1,h2,h3,h4,h5,h6,li,blockquote,tr,section,pre";

/** The lines of text in an XHTML page, and its first heading. */
function pageText(xhtml: string): { heading: string; lines: string[] } {
  const doc = new DOMParser().parseFromString(xhtml, "text/html");
  doc.querySelectorAll("script,style,nav").forEach((el) => el.remove());
  const heading = doc.querySelector("h1,h2,h3")?.textContent?.replace(/\s+/g, " ").trim() ?? "";
  doc.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
  doc.querySelectorAll(BLOCKS).forEach((el) => el.append("\n"));
  const lines = (doc.body?.textContent ?? "")
    .split(/\n+/)
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  return { heading, lines };
}

const xml = (text: string) => new DOMParser().parseFromString(text, "application/xml");
const dirOf = (path: string) => path.slice(0, path.lastIndexOf("/") + 1);
/** Resolve a link inside the archive, such as "../text/ch1.xhtml#a", against the folder it is in. */
function resolvePath(base: string, href: string): string {
  const parts = (base + decodeURIComponent(href.split("#")[0])).split("/");
  const out: string[] = [];
  for (const part of parts) {
    if (part === "..") out.pop();
    else if (part && part !== ".") out.push(part);
  }
  return out.join("/");
}

async function readEpub(bytes: Uint8Array, name: string, onStatus: (text: string) => void): Promise<ParsedBook> {
  onStatus("Opening the ePub");
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes);
  } catch {
    throw new Error("This file isn't a readable ePub.");
  }
  const container = files["META-INF/container.xml"];
  const opfPath = container ? xml(strFromU8(container)).querySelector("rootfile")?.getAttribute("full-path") : null;
  if (!opfPath || !files[opfPath]) throw new Error("This ePub has no book inside.");
  const opf = xml(strFromU8(files[opfPath]));
  const base = dirOf(opfPath);
  const manifest = new Map<string, { href: string; type: string }>();
  opf.querySelectorAll("manifest > item").forEach((item) => {
    manifest.set(item.getAttribute("id") ?? "", { href: item.getAttribute("href") ?? "", type: item.getAttribute("media-type") ?? "" });
  });
  const title = opf.querySelector("metadata > title, metadata title")?.textContent?.trim() || name;

  // The reading order, and the chapter names from the table of contents when there is one.
  const spine = [...opf.querySelectorAll("spine > itemref")].map((r) => manifest.get(r.getAttribute("idref") ?? "")).filter((m) => m && /html|xml/.test(m.type));
  const toc = new Map<string, string>();
  const navItem = [...manifest.values()].find((m) => /nav/.test(opf.querySelector(`manifest > item[href="${m.href}"]`)?.getAttribute("properties") ?? ""));
  const ncxItem = [...manifest.values()].find((m) => m.type === "application/x-dtbncx+xml");
  try {
    if (navItem && files[resolvePath(base, navItem.href)]) {
      const navDoc = new DOMParser().parseFromString(strFromU8(files[resolvePath(base, navItem.href)]), "text/html");
      navDoc.querySelectorAll("nav a[href]").forEach((a) => {
        const key = resolvePath(dirOf(resolvePath(base, navItem.href)), a.getAttribute("href") ?? "");
        if (!toc.has(key)) toc.set(key, a.textContent?.replace(/\s+/g, " ").trim() ?? "");
      });
    } else if (ncxItem && files[resolvePath(base, ncxItem.href)]) {
      const ncxPath = resolvePath(base, ncxItem.href);
      xml(strFromU8(files[ncxPath])).querySelectorAll("navPoint").forEach((point) => {
        const src = point.querySelector("content")?.getAttribute("src") ?? "";
        const label = point.querySelector("navLabel > text")?.textContent?.replace(/\s+/g, " ").trim() ?? "";
        const key = resolvePath(dirOf(ncxPath), src);
        if (label && !toc.has(key)) toc.set(key, label);
      });
    }
  } catch {
    // Without a table of contents the chapter names come from the pages.
  }

  onStatus("Reading the chapters");
  const pages: { title: string; lines: string[] }[] = [];
  for (const item of spine) {
    const path = resolvePath(base, item!.href);
    const file = files[path];
    if (!file) continue;
    const { heading, lines } = pageText(strFromU8(file));
    pages.push({ title: toc.get(path) || heading, lines: heading && lines[0] === heading ? lines.slice(1) : lines });
  }

  const warnings: string[] = [];
  // Pages with real text are the chapters; covers, contents pages and copyright notes are short.
  const real = pages.filter((p) => p.lines.join("").length >= 300);
  let chapters: BookChapter[];
  // An ePub made from a PDF has one paragraph per printed line, and its files are cut by size, not by chapter.
  const allLines = pages.flatMap((p) => p.lines);
  const broken = looksLineBroken(allLines);
  const rejoined = broken ? linesToParagraphs(removePageFurniture(allLines)) : [];
  if (rejoined.filter(isChapterHeading).length >= 3) {
    chapters = splitByHeadings(rejoined, 6000);
  } else if (real.length >= 3) {
    chapters = real.map((p, i) => ({
      title: p.title || `Chapter ${i + 1}`,
      paragraphs: broken ? linesToParagraphs(removePageFurniture(p.lines)) : p.lines,
    }));
  } else {
    // The whole book is in one or two pages: find the chapters from their headings.
    chapters = splitByHeadings(pages.flatMap((p) => p.lines), 6000);
    if (chapters.every((c) => /^Part \d+$/.test(c.title))) {
      warnings.push("No chapter headings were found, so the book was cut into parts. You can rename them later.");
    }
  }
  if (chapters.length === 0) throw new Error("No readable text was found in this ePub.");
  return finish(title, chapters, warnings);
}
