import { describe, expect, it } from "vitest";
import { glossaryCsv, parseGlossaryCsv, type CsvTerm } from "../src/index.ts";

describe("glossary CSV", () => {
  it("reads OpenNovel's columns", () => {
    const { terms, skipped } = parseGlossaryCsv(
      "﻿type,raw_term,translated_term,gender\ncharacter,花城,Hua Cheng,male\nterm,修炼,cultivation\ncharacters,谢怜,Xie Lian,undecided\nmonster,龙,Dragon,\nplace,山,Mountain,\n",
    );
    expect(terms).toEqual([
      { kind: "character", source: "花城", english: "Hua Cheng", gender: "male" },
      { kind: "term", source: "修炼", english: "cultivation", gender: null },
      { kind: "character", source: "谢怜", english: "Xie Lian", gender: "unknown" },
      { kind: "place", source: "山", english: "Mountain", gender: null },
    ]);
    expect(skipped).toEqual([5]);
  });

  it("comes back unchanged after export, and disarms formulas", () => {
    const list: CsvTerm[] = [
      { kind: "title", source: "王", english: 'King, "the Great"', gender: null },
      { kind: "term", source: "术", english: "=HYPERLINK(1)", gender: null },
    ];
    const csv = glossaryCsv(list);
    expect(csv).toContain("'=HYPERLINK(1)");
    expect(parseGlossaryCsv(csv).terms).toEqual(list);
  });
});
