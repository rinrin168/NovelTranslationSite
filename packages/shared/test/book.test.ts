import { describe, expect, it } from "vitest";
import {
  chunkParagraphs,
  detectLanguage,
  isChapterHeading,
  limitChapters,
  linesToParagraphs,
  looksLineBroken,
  removePageFurniture,
  splitByHeadings,
} from "../src/book.ts";

describe("book chapters", () => {
  it("detects the language", () => {
    expect(detectLanguage("清晨的河面上起了一层薄雾，少年独自坐在船头。")).toBe("zh");
    expect(detectLanguage("In the early morning a thin mist rose over the river.")).toBe("en");
  });

  it("recognises chapter headings", () => {
    for (const h of ["第12章 开始", "第 三 章", "Chapter 12: The Start", "CHAPTER IV", "Chapter One", "Prologue", "楔子"]) {
      expect(isChapterHeading(h), h).toBe(true);
    }
    for (const t of ["他笑了笑。", "The chapter was long and he read it twice.", "Chapters were short."]) {
      expect(isChapterHeading(t), t).toBe(false);
    }
  });

  it("joins PDF lines into paragraphs", () => {
    const lines = ["清晨的河面上起了", "一层薄雾。", "", "He walked to the", "river and sat down.", "Chapter 2", "Next line."];
    expect(linesToParagraphs(lines)).toEqual(["清晨的河面上起了一层薄雾。", "He walked to the river and sat down.", "Chapter 2", "Next line."]);
  });

  it("splits at headings and keeps a real preface", () => {
    const preface = "序言文字。".repeat(120);
    const chapters = splitByHeadings([preface, "第1章 开始", "甲。", "乙。", "第2章 继续", "丙。"], 1000);
    expect(chapters.map((c) => c.title)).toEqual(["Preface", "第1章 开始", "第2章 继续"]);
    expect(chapters[1].paragraphs).toEqual(["甲。", "乙。"]);
  });

  it("drops a tiny preface and an empty chapter", () => {
    const chapters = splitByHeadings(["目录", "第1章 一", "第2章 二", "丙。"], 1000);
    expect(chapters.map((c) => c.title)).toEqual(["第2章 二"]);
  });

  it("cuts a book without headings into parts", () => {
    const paras = Array.from({ length: 10 }, (_, i) => `段落${i}`.padEnd(100, "字"));
    const chapters = splitByHeadings(paras, 450);
    expect(chapters.length).toBe(3);
    expect(chapters[0].title).toBe("Part 1");
    expect(chapters.flatMap((c) => c.paragraphs)).toEqual(paras);
  });

  it("keeps every chapter under the limit and loses no text", () => {
    const long = { title: "Big", paragraphs: ["a".repeat(60), "b".repeat(60), "c".repeat(250)] };
    const out = limitChapters([long], 100);
    expect(out.every((c) => c.paragraphs.join("").length <= 100 * 1)).toBe(true);
    expect(out[1].title).toBe("Big (part 2)");
    expect(out.flatMap((c) => c.paragraphs).join("")).toBe(long.paragraphs.join(""));
    expect(chunkParagraphs([], 10)).toEqual([]);
  });
});

describe("web pages printed to PDF", () => {
  // Invented text in the shape such a file has.
  const printed = [
    "River Town – Chapter 1 : Morning Mist",
    "example.com/rivertown/c1",
    "January 22, 2020",
    "The boat came in late and the whole",
    "town was waiting for it on the",
    "1",
    "old stone steps.",
    "1/2",
    "River Town – Chapter 1 : Morning Mist",
    "Nobody spoke.",
  ];

  it("removes what printing adds and keeps one heading per chapter", () => {
    expect(linesToParagraphs(removePageFurniture(printed))).toEqual([
      "Chapter 1: Morning Mist",
      "The boat came in late and the whole town was waiting for it on the old stone steps.",
      "Nobody spoke.",
    ]);
  });

  it("knows a heading with the book's name from a sentence cut at 'chapter'", () => {
    expect(isChapterHeading("River Town – Chapter 12 : Night")).toBe(true);
    expect(isChapterHeading("chapter 120.")).toBe(false);
    expect(isChapterHeading("River Town – Extra 2 : New Year")).toBe(true);
    expect(isChapterHeading("Extra 2 men stood by the door.")).toBe(false);
  });

  it("tells cut lines from real paragraphs", () => {
    const cut = Array.from({ length: 30 }, (_, i) => (i % 2 ? "and then it went on." : "The line stops in the"));
    expect(looksLineBroken(cut)).toBe(true);
    expect(looksLineBroken(Array.from({ length: 30 }, () => "A whole paragraph."))).toBe(false);
  });
});

describe("a contents page", () => {
  it("is not read as chapters", () => {
    const text = "Real words of the story. ".repeat(20);
    const chapters = splitByHeadings(
      ["Chapter 1: Start", "Chapter 2: Cocoon", "Day of Nirvana", "Chapter 1: Start", text, "Chapter 2: Cocoon", text],
      6000,
    );
    expect(chapters.map((c) => c.title)).toEqual(["Chapter 1: Start", "Chapter 2: Cocoon"]);
  });
});
