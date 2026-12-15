import { describe, expect, it } from "vitest";
import { cleanChapterTitle } from "../src/index.ts";

describe("cleanChapterTitle", () => {
  it("drops the novel's name in front of the chapter number", () => {
    expect(cleanChapterTitle("King of Avatars Chapter 3: Li Luo Who Wants to Break Off the Engagement")).toBe("Chapter 3: Li Luo Who Wants to Break Off the Engagement");
    expect(cleanChapterTitle("King of Manifestations Chapter 2 The Fiancee")).toBe("Chapter 2 The Fiancee");
    expect(cleanChapterTitle("元尊 第2章 订婚")).toBe("第2章 订婚");
  });
  it("leaves other titles alone", () => {
    expect(cleanChapterTitle("Chapter 1: I Have Three Resonating Palaces")).toBe("Chapter 1: I Have Three Resonating Palaces");
    expect(cleanChapterTitle("第一章 河上")).toBe("第一章 河上");
    expect(cleanChapterTitle("Prologue")).toBe("Prologue");
    expect(cleanChapterTitle("  ")).toBeNull();
  });
});
