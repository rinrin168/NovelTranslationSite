import { describe, expect, it } from "vitest";
import { isChapterHeading, linesToParagraphs, pdfLines, removePageFurniture, splitByHeadings } from "../src/book.ts";

// Invented text in the shape such files have.
const head = (text: string) => ({ text, style: "bold 14.4" });
const body = (text: string) => ({ text, style: "plain 14.4" });
const story = "Real words of the story. ".repeat(60);

describe("chapter titles in a PDF", () => {
  it("joins a title printed on two lines", () => {
    const page = [head("Chapter 5 – The Boat Came In Late And The Whole"), head("Town Was Waiting"), body("It rained."), body("He ran.")];
    expect(pdfLines([page])).toEqual(["Chapter 5 – The Boat Came In Late And The Whole Town Was Waiting", "It rained.", "He ran."]);
  });

  it("does not take a note in the heading's font as part of the title", () => {
    const page = [head("Chapter 6 – The Boat"), head("Came In"), head("Trigger warning: a storm"), body("It rained.")];
    expect(pdfLines([page])).toEqual(["Chapter 6 – The Boat Came In", "Trigger warning: a storm", "It rained."]);
  });

  it("leaves the story alone when the book uses one font", () => {
    const page = [body("Chapter 5"), body("It rained."), body("He ran."), body("She did not.")];
    expect(pdfLines([page])).toEqual(["Chapter 5", "It rained.", "He ran.", "She did not."]);
  });

  it("knows a heading with the book's name in brackets, and a long joined title", () => {
    expect(isChapterHeading("[River Town] Chapter 79 – Night")).toBe(true);
    expect(isChapterHeading("River Town: Extras 1-4")).toBe(true);
    expect(isChapterHeading("[DB: The name was changed in chapter 5]")).toBe(false);
    expect(isChapterHeading(`Chapter 88 – ${"He Alone Wore A Robe ".repeat(5)}`)).toBe(true);
    expect(isChapterHeading(`Chapter 88 ${"was the one he read again and again ".repeat(4)}`)).toBe(false);
    expect(removePageFurniture(["[River Town] Chapter 79 – Night"])).toEqual(["Chapter 79 – Night"]);
  });

  it("knows headings written with Ch", () => {
    expect(removePageFurniture(["Chapter Ch1 - Mist", "RTWN Ch 3.1", "Ch. 12: Rain"])).toEqual(["Chapter 1 - Mist", "Chapter 3.1", "Chapter 12: Rain"]);
    for (const h of ["Chapter Ch1 - Mist", "RTWN Ch 3.1", "Ch. 12: Rain"]) expect(isChapterHeading(h), h).toBe(true);
    for (const t of ["Ch 5 was the one he liked.", "Chapter Chang", "Chen 5"]) expect(isChapterHeading(t), t).toBe(false);
  });

  it("leaves out a line printed again on the next page", () => {
    const pages = ["a", "b", "c", "d", "e"].map((x, i, all) => [...(i ? [body(`Line ${all[i - 1]}.`)] : []), body(`Line ${x}.`)]);
    expect(pdfLines(pages)).toEqual(["Line a.", "Line b.", "Line c.", "Line d.", "Line e."]);
    // One repeat in a long book is the story.
    const once = Array.from({ length: 40 }, (_, i) => [body(i === 1 ? "Line 0." : `Line ${i}.`)]);
    expect(pdfLines(once)).toHaveLength(40);
  });
});

describe("the order of the chapters", () => {
  const titles = (paragraphs: string[]) => splitByHeadings(paragraphs, 6000).map((c) => c.title);

  it("does not read a contents page with notes under it as a chapter", () => {
    const notes = "A note from the translator. ".repeat(20);
    expect(titles(["Chapter 1 – A", "Chapter 2 – B", notes, "Chapter 1 – A", story, "Chapter 2 – B", story + story])).toEqual([
      "Chapter 1 – A",
      "Chapter 2 – B",
    ]);
  });

  it("keeps a short chapter of an earlier volume when the numbers start again", () => {
    const short = "A short opening chapter. ".repeat(20);
    expect(titles(["Chapter 1", short, "Chapter 2", story, "Chapter 1", story + story, "Chapter 2", story])).toHaveLength(4);
    expect(titles(["Chapter 1: Mist", short, "Chapter 2: Rain", story, "Chapter 1: Snow", story + story])).toHaveLength(3);
  });

  it("puts one misplaced chapter back, and leaves any other order alone", () => {
    const book = (numbers: number[]) => numbers.flatMap((n) => [`Chapter ${n}`, story]);
    const numbers = (order: number[]) => titles(book(order)).map((t) => Number(t.slice(8)));
    expect(numbers([1, 2, 6, 3, 4, 5, 7])).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(numbers([1, 2, 3, 1, 2, 3])).toEqual([1, 2, 3, 1, 2, 3]);
    expect(numbers([1, 9, 2, 3])).toEqual([1, 9, 2, 3]);
  });

  it("keeps the paragraphs of a joined heading", () => {
    const lines = pdfLines([[head("Chapter 1 – A Long"), head("Title"), ...["One.", "Two.", "A.", "B.", "C."].map(body)], [head("Chapter 2 – B"), body("Three.")]]);
    expect(splitByHeadings(linesToParagraphs(removePageFurniture(lines)), 6000)).toEqual([
      { title: "Chapter 1 – A Long Title", paragraphs: ["One.", "Two.", "A.", "B.", "C."] },
      { title: "Chapter 2 – B", paragraphs: ["Three."] },
    ]);
  });
});
