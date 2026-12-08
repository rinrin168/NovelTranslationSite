import { describe, expect, it } from "vitest";
import { chineseShare, CreateChapterBody, pacificDay, parsePastedChapter } from "../src/index.ts";

describe("parsePastedChapter", () => {
  it("takes a short first line as the title and numbers the rest", () => {
    const r = parsePastedChapter("第五十一章　河灯\r\n\r\n　　天还没亮，渡口已经有人在等船。\n\n沈砚把茶壶放回炉上，没有回头。\n");
    expect(r.title).toBe("第五十一章　河灯");
    expect(r.paragraphs).toEqual([
      { id: 1, text: "天还没亮，渡口已经有人在等船。" },
      { id: 2, text: "沈砚把茶壶放回炉上，没有回头。" },
    ]);
  });
  it("does not take a long first line as the title", () => {
    const r = parsePastedChapter(`${"天".repeat(80)}\n第二段`);
    expect(r.title).toBeNull();
    expect(r.paragraphs).toHaveLength(2);
  });
});

describe("chineseShare", () => {
  it("measures the share of Chinese characters", () => {
    expect(chineseShare("天天 ab")).toBe(0.5);
    expect(chineseShare("")).toBe(0);
  });
});

describe("CreateChapterBody", () => {
  it("needs text or paragraphs", () => {
    const r = CreateChapterBody.safeParse({ novelId: "8c1e7a52-6a1f-4f7e-9d1a-0c6a2b1e4f00" });
    expect(r.success).toBe(false);
  });
});

describe("pacificDay", () => {
  it("resets at midnight Pacific time, 15:00 in Bangkok in winter", () => {
    const { reset } = pacificDay(new Date("2026-12-08T06:00:00Z"));
    expect(reset.toISOString()).toBe("2026-12-08T08:00:00.000Z");
  });
  it("handles summer time", () => {
    const { start, reset } = pacificDay(new Date("2026-07-01T12:00:00Z"));
    expect(start.toISOString()).toBe("2026-07-01T07:00:00.000Z");
    expect(reset.toISOString()).toBe("2026-07-02T07:00:00.000Z");
  });
});
