import { describe, expect, it } from "vitest";
import { toneMarks } from "../src/index.ts";

describe("toneMarks", () => {
  it("puts the mark on the right vowel", () => {
    expect(toneMarks("pin1 yin1")).toBe("pīn yīn");
    expect(toneMarks("hao3")).toBe("hǎo");
    expect(toneMarks("liu2 gui4 xue2")).toBe("liú guì xué");
    expect(toneMarks("dou1 zhong1")).toBe("dōu zhōng");
  });
  it("handles ü, the neutral tone and letters", () => {
    expect(toneMarks("lu:e4 nu:3")).toBe("lüè nǚ");
    expect(toneMarks("ma5 de5")).toBe("ma de");
    expect(toneMarks("san1 C")).toBe("sān C");
    expect(toneMarks("Zhong1 guo2")).toBe("Zhōng guó");
  });
});
