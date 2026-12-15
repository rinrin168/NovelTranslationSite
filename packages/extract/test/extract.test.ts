import http from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { decodePage, extractChapter, fetchChapter, isPublicAddress, robotsAllows, safeFetch } from "../src/index.ts";

const sentence = "清晨的河面上起了一层薄雾，少年独自坐在船头，望着远处的山影出神。";
const page = (body: string) => `<!doctype html><html><head><meta charset="utf-8"><title>小说</title></head><body>${body}</body></html>`;
const chapterHtml = page(`
  <div class="nav"><a href="/">首页</a><a href="/book">目录</a></div>
  <h1>第一章 河上</h1>
  <div id="content">${Array.from({ length: 12 }, (_, i) => `　　${i}${sentence}`).join("<br><br>")}</div>
  <p><a href="1.html">上一章</a><a href="3.html">下一章</a></p>`);

describe("public addresses", () => {
  it("refuses this computer and private networks", () => {
    for (const a of ["127.0.0.1", "10.0.0.5", "172.20.1.1", "192.168.1.1", "169.254.169.254", "0.0.0.0", "100.100.1.1", "::1", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "64:ff9b::7f00:1"]) {
      expect(isPublicAddress(a), a).toBe(false);
    }
    expect(isPublicAddress("93.184.216.34")).toBe(true);
    expect(isPublicAddress("2606:4700::1111")).toBe(true);
  });

  it("refuses local links however they are written", async () => {
    for (const url of ["http://127.0.0.1", "http://localhost/", "http://[::1]/", "http://2130706433/", "file:///etc/passwd", "http://user:pw@example.com", "http://example.com:8080/"]) {
      await expect(safeFetch(url), url).rejects.toMatchObject({ code: expect.stringMatching(/invalid_url|unreadable_page/) });
    }
    await expect(safeFetch("http://127.0.0.1")).rejects.toMatchObject({ code: "invalid_url" });
    await expect(safeFetch("http://localhost/")).rejects.toMatchObject({ code: "invalid_url" });
  });
});

describe("robots.txt", () => {
  const rules = "User-agent: *\nDisallow: /private/\nAllow: /private/open/\nDisallow: /*.pdf$\n\nUser-agent: NovelReaderBot\nDisallow: /nobots/";
  it("uses our own group when there is one, else everyone's", () => {
    expect(robotsAllows(rules, "/private/a")).toBe(true);
    expect(robotsAllows(rules, "/nobots/a")).toBe(false);
    expect(robotsAllows(rules, "/private/a", "Other")).toBe(false);
    expect(robotsAllows(rules, "/private/open/a", "Other")).toBe(true);
    expect(robotsAllows(rules, "/x/a.pdf", "Other")).toBe(false);
    expect(robotsAllows(rules, "/x/a.pdfx", "Other")).toBe(true);
  });
});

describe("reading a page", () => {
  it("finds the title, the paragraphs and the next chapter", () => {
    const chapter = extractChapter(chapterHtml, "https://example.com/book/2.html");
    expect(chapter.title).toBe("第一章 河上");
    expect(chapter.paragraphs).toHaveLength(12);
    expect(chapter.paragraphs[0]).toBe(`0${sentence}`);
    expect(chapter.nextUrl).toBe("https://example.com/book/3.html");
  });
  it("takes the chapter's title, not the novel's or the site's", () => {
    const body = `<div id="content">${Array.from({ length: 12 }, (_, i) => `　　${i}${sentence}`).join("<br><br>")}</div>`;
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>第12章 夜渡 - 某某小说 - 某站</title></head><body><h1>某某小说</h1>${body}</body></html>`;
    const chapter = extractChapter(html, "https://example.com/book/12.html");
    expect(chapter.title).toBe("第12章 夜渡");
    expect(chapter.paragraphs).toHaveLength(12);
  });
  it("rejects a page without a chapter", () => {
    expect(() => extractChapter(page("<h1>登录</h1><p>请登录后阅读。</p>"), "https://example.com/")).toThrow("No full chapter");
  });
  it("decodes GB18030", () => {
    const gb = Buffer.from([0xd6, 0xd0, 0xce, 0xc4]);
    expect(decodePage(gb, "text/html; charset=gbk")).toBe("中文");
    expect(decodePage(gb, "text/html")).toBe("中文");
    expect(decodePage(Buffer.from("中文"), "text/html; charset=gbk")).not.toBe("中文");
  });
});

describe("fetching", () => {
  let server: http.Server;
  let base: string;
  // Only the test server counts as public here.
  const local = { allowAddress: (a: string) => a === "127.0.0.1", anyPort: true };

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      if (req.url === "/robots.txt") return void res.end("User-agent: *\nDisallow: /secret/");
      if (req.url === "/away") return void res.writeHead(302, { location: "http://127.0.0.2/" }).end();
      if (req.url === "/to-secret") return void res.writeHead(302, { location: "/secret/1" }).end();
      if (req.url === "/big") return void res.end("x".repeat(2000));
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(chapterHtml);
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => void server.close());

  it("returns the chapter", async () => {
    const chapter = await fetchChapter(`${base}/book/2.html`, local);
    expect(chapter.url).toBe(`${base}/book/2.html`);
    expect(chapter.paragraphs).toHaveLength(12);
  });
  it("checks every redirect", async () => {
    await expect(fetchChapter(`${base}/away`, local)).rejects.toMatchObject({ code: "invalid_url" });
    await expect(fetchChapter(`${base}/to-secret`, local)).rejects.toMatchObject({ code: "site_blocked" });
  });
  it("keeps to the blocked list and the size limit", async () => {
    await expect(fetchChapter(`${base}/a`, { ...local, blocked: ["127.0.0.1"] })).rejects.toMatchObject({ code: "site_blocked" });
    await expect(safeFetch(`${base}/big`, { ...local, maxBytes: 1000 })).rejects.toThrow("too large");
  });
});
