// Finds the chapter in a page. Only plain text leaves this file; the site's HTML is never shown.
import { Readability } from "@mozilla/readability";
import { JSDOM, VirtualConsole } from "jsdom";
import { chineseShare, LIMITS } from "@nt/shared";
import { FetchError } from "./errors.ts";

export type Chapter = { title: string | null; paragraphs: string[]; nextUrl: string | null };

const BLOCKS = new Set(
  "ADDRESS ARTICLE ASIDE BLOCKQUOTE BR DD DIV DL DT FIGURE FOOTER H1 H2 H3 H4 H5 H6 HEADER HR LI MAIN NAV OL P PRE SECTION TABLE TD TH TR UL".split(" "),
);

/** Text with a line break wherever the page starts a new line. Chinese sites often use <br> alone. */
function lines(root: Node): string[] {
  let text = "";
  const walk = (node: Node) => {
    if (node.nodeType === 3) return void (text += node.textContent?.replace(/\s*\n\s*/g, " ") ?? "");
    const block = BLOCKS.has(node.nodeName);
    if (block) text += "\n";
    node.childNodes.forEach(walk);
    if (block) text += "\n";
  };
  walk(root);
  return text
    .split("\n")
    .map((l) => l.replace(/^[\s　]+|[\s　]+$/g, ""))
    .filter(Boolean);
}

/** "Next chapter" first. "Next page" comes last, as it can mean the rest of this chapter. */
const NEXT = [/^下\s*[一1]?\s*[章节節话話回]/, /^next\s*(chapter)?\s*[>»→]*$/i, /^下\s*[一1]?\s*[页頁篇]/];

function nextLink(document: Document, pageUrl: string): string | null {
  const links = [...document.querySelectorAll<HTMLAnchorElement>("a[href]")];
  const usable = (link: Element | null | undefined) => {
    const href = link?.getAttribute("href");
    if (!href || href.startsWith("#")) return null;
    try {
      const url = new URL(href, pageUrl);
      url.hash = "";
      return /^https?:$/.test(url.protocol) && url.href !== pageUrl ? url.href : null;
    } catch {
      return null;
    }
  };
  const byText = (pattern: RegExp) => links.filter((a) => pattern.test((a.textContent ?? "").trim())).map(usable).find(Boolean);
  return byText(NEXT[0]) ?? usable(document.querySelector('a[rel~="next"], link[rel~="next"]')) ?? byText(NEXT[1]) ?? byText(NEXT[2]) ?? null;
}

const CHAPTER_TITLE = /第\s*[0-9０-９一二三四五六七八九十百千零〇两]+\s*[章节節回话話]|^chapter\s*\d+/i;

/** The chapter's title, not the novel's or the site's: headings and the page title are tried for "第N章". */
function pickTitle(document: Document, fallback: string | undefined): string | null {
  const heads = [...document.querySelectorAll("h1, h2, h3")].map((h) => h.textContent ?? "");
  const pageTitle = document.title ?? "";
  const parts = pageTitle.split(/\s*[-_|—–·»_]\s*/);
  const clean = (s: string) => s.replace(/\s+/g, " ").trim();
  const candidates = [...heads, ...parts, pageTitle, fallback ?? ""].map(clean).filter(Boolean);
  const found = candidates.find((c) => CHAPTER_TITLE.test(c) && c.length <= 100);
  return (found ?? candidates[0] ?? "").slice(0, 200) || null;
}

export function extractChapter(html: string, pageUrl: string): Chapter {
  // No scripts run and nothing else is downloaded: these are jsdom's defaults.
  const { window } = new JSDOM(html, { url: pageUrl, virtualConsole: new VirtualConsole() });
  try {
    const { document } = window;
    // Read these first: Readability rearranges the page.
    const nextUrl = nextLink(document, pageUrl);
    const heading = document.querySelector("h1")?.textContent?.trim();
    const title = pickTitle(document, heading);
    const article = new Readability<Node>(document, { serializer: (node) => node }).parse();
    const content = article?.content as Element | null | undefined;
    let paragraphs = content ? lines(content) : [];
    if (title && paragraphs[0]?.replace(/\s+/g, " ") === title) paragraphs = paragraphs.slice(1);

    const text = paragraphs.join("");
    const linked = content ? [...content.querySelectorAll("a")].reduce((n, a) => n + (a.textContent?.trim().length ?? 0), 0) : 0;
    if (text.length < 200 || linked > text.length / 2 || chineseShare(text) < 0.5) {
      throw new FetchError("unreadable_page", "No full chapter was found on that page.");
    }
    if (text.length > LIMITS.maxChapterChars) {
      throw new FetchError("too_long", "That page is over 30,000 characters. Paste it in two parts.");
    }
    return { title, paragraphs, nextUrl };
  } finally {
    window.close();
  }
}
