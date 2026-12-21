import { beforeEach, describe, expect, it, vi } from "vitest";
import { jsonFromText, openAiCompatibleProvider, resetFallbackCooldown, StopError, withFallback, type Provider } from "../src/index.ts";

const answer = (content: string, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(status === 200 ? { choices: [{ message: { content } }], usage: { prompt_tokens: 5, completion_tokens: 7 } } : { error: { message: "busy" } }), { status }));

beforeEach(() => resetFallbackCooldown());

describe("jsonFromText", () => {
  it("strips thinking and code fences", () => {
    expect(jsonFromText('<think>hmm</think>\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(jsonFromText('Here you go: {"a":2} done')).toEqual({ a: 2 });
  });
});

describe("openAiCompatibleProvider", () => {
  it("sends the key and returns the model that answered", async () => {
    const fetch = answer('{"paragraphs":[],"new_terms":[]}');
    const p = openAiCompatibleProvider({ apiKey: "k", baseUrl: "https://x.test/v1/", model: "m1", fetch: fetch as never });
    const r = await p.complete({ model: "ignored", system: "s", user: "u" });
    expect(r.model).toBe("m1");
    expect(r.usage.outputTokens).toBe(7);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://x.test/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer k");
  });
  it("tries twice when busy, then stops", async () => {
    const fetch = answer("", 429);
    const p = openAiCompatibleProvider({ apiKey: "k", baseUrl: "https://x.test", model: "m1", fetch: fetch as never, sleep: async () => {} });
    await expect(p.complete({ model: "", system: "s", user: "u" })).rejects.toBeInstanceOf(StopError);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});

describe("withFallback", () => {
  const ok = (name: string): Provider => ({ complete: vi.fn(async () => ({ json: { from: name }, usage: { inputTokens: 0, cachedTokens: 0, outputTokens: 0 } })) });
  const down: Provider = { complete: vi.fn(async () => { throw new StopError("Gemini said: busy"); }) };

  it("uses the backup when the main one stops, and skips the main for a while", async () => {
    let t = 0;
    const backup = ok("backup");
    const p = withFallback(down, backup, { now: () => t });
    expect((await p.complete({ model: "a", system: "", user: "" })).json).toEqual({ from: "backup" });
    expect((await p.complete({ model: "a", system: "", user: "" })).json).toEqual({ from: "backup" });
    expect(down.complete).toHaveBeenCalledTimes(1);
    t = 11 * 60_000;
    await p.complete({ model: "a", system: "", user: "" });
    expect(down.complete).toHaveBeenCalledTimes(2);
  });
  it("does nothing without a backup, and passes other errors through", async () => {
    const main = ok("main");
    expect(withFallback(main, null)).toBe(main);
    const broken: Provider = { complete: async () => { throw new Error("bug"); } };
    await expect(withFallback(broken, ok("b")).complete({ model: "", system: "", user: "" })).rejects.toThrow("bug");
  });
});
