import { describe, expect, it } from "vitest";
import { alignSentences, splitChinese, splitEnglish } from "../src/align.ts";

describe("sentence alignment", () => {
  it("splits Chinese and English into sentences", () => {
    expect(splitChinese("他笑了。“你好！”她说。")).toEqual(["他笑了。", "“你好！”", "她说。"]);
    expect(splitEnglish('He laughed. "Hello!" she said. Then left.')).toEqual(["He laughed.", '"Hello!" she said.', "Then left."]);
  });

  it("pairs sentences one to one when the counts agree", () => {
    expect(alignSentences("天亮了。他走了。", "Dawn came. He left.")).toEqual([
      { zh: "天亮了。", en: "Dawn came." },
      { zh: "他走了。", en: "He left." },
    ]);
  });

  it("joins sentences by length when the counts differ", () => {
    const zh = "清晨的河面上起了一层薄雾，少年独自坐在船头，望着远处的山影出神。他笑了。远处传来钟声，悠长而又沉闷，回荡在整个山谷之中。";
    const en =
      "In the early morning a thin mist rose over the river, and the boy sat alone at the bow, gazing absently at the distant mountains. He smiled. A bell sounded far away, long and dull, echoing through the whole valley. It faded slowly.";
    const beads = alignSentences(zh, en);
    expect(beads).toHaveLength(3);
    expect(beads[1]).toEqual({ zh: "他笑了。", en: "He smiled." });
    expect(beads[0].en).toContain("thin mist");
    expect(beads[2].en).toContain("It faded slowly.");
  });

  it("keeps every word and never returns an empty side", () => {
    const zh = "一。二二二二二二。三。";
    const en = "One. Two two two two two two. Three. Four. Five.";
    const beads = alignSentences(zh, en);
    expect(beads.every((b) => b.zh && b.en)).toBe(true);
    expect(beads.map((b) => b.zh).join("")).toBe(zh);
    expect(beads.map((b) => b.en).join(" ")).toBe(en);
  });
});
