// Runs the worker's job logic against a real Postgres (PGlite, in memory) with a fake AI.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { addPastedChapter, createCharacter, createTerm, deleteTerm, editParagraph, exportAll, importTerms, listChapters, flagParagraph, requeueFlagged, logReading, readingStats, listGlossary, listLoreHistory, updateGlossaryTerm, restoreAll, setScroll, setLastRead as markRead, createNovel, deleteChapter, deleteCharacter, deleteNovel, getCharacterImage, listCharacters, setCharacterImage, updateCharacter, eq, getCover, getNeighbours, getNovel, setCover, getTranslation, retranslate, glossaryTerms, listNovels, schema, setLastRead, usageEvents, type Database } from "@nt/db";
import type { Para } from "@nt/shared";
import type { Provider } from "@nt/translate";
import { FetchError } from "@nt/extract";
import { createBatch, getBatch } from "@nt/db";
import { processBatch, type BatchDeps } from "../src/batch.ts";
import { loadConfig } from "../src/config.ts";
import { processTranslation, type Deps } from "../src/process.ts";

const sqlDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "../../../packages/db/sql");
const schemaSql = fs
  .readdirSync(sqlDir)
  .sort()
  .map((f) => fs.readFileSync(path.join(sqlDir, f), "utf8"))
  .join("\n");

let db: Database;
beforeEach(async () => {
  const client = new PGlite();
  await client.exec(schemaSql);
  db = drizzle(client, { schema }) as unknown as Database;
});

const paragraphsIn = (user: string): Para[] =>
  JSON.parse(user.slice(user.indexOf("<chapter>") + 9, user.lastIndexOf("</chapter>")));
const englishFor = (p: Para) => (p.id === 0 ? "Chapter One: The River" : `Paragraph ${p.id} in English. ` + "word ".repeat(p.text.length));

type Hooks = Parameters<Deps["makeProvider"]>[0];

/** A fake AI that calls the same hooks as the Gemini provider. */
function fakeAi(options: { failOnCall?: number; abort?: AbortController; newTerms?: unknown[]; lore?: unknown[] } = {}) {
  const calls: number[][] = [];
  const loreAsks: string[] = [];
  const asks: string[] = [];
  const makeProvider = (hooks: Hooks): Provider => ({
    async complete({ model, user }) {
      await hooks.beforeRequest(model);
      if (user.startsWith("<lore-task>")) {
        loreAsks.push(user);
        await hooks.afterRequest(model, { inputTokens: 50, cachedTokens: 0, outputTokens: 50 });
        return { json: { entries: options.lore ?? [] }, usage: { inputTokens: 50, cachedTokens: 0, outputTokens: 50 } };
      }
      const paras = paragraphsIn(user);
      asks.push(user);
      calls.push(paras.map((p) => p.id));
      if (options.failOnCall === calls.length) {
        options.abort?.abort();
        throw new Error("worker stopped");
      }
      await hooks.afterRequest(model, { inputTokens: 100, cachedTokens: 0, outputTokens: 200 });
      return {
        json: { paragraphs: paras.map((p) => ({ id: p.id, text: englishFor(p) })), new_terms: options.newTerms ?? [] },
        usage: { inputTokens: 100, cachedTokens: 0, outputTokens: 200 },
      };
    },
  });
  return { calls, loreAsks, asks, makeProvider };
}

function deps(makeProvider: Deps["makeProvider"], env: Record<string, string> = {}) {
  const later: { id: string; at: Date }[] = [];
  const d: Deps = {
    db,
    config: loadConfig({ MODEL_STANDARD: "std", MODEL_HIGH: "hi", MODEL_BACKUP: "bak", ...env }),
    makeProvider,
    sendLater: async (id, at) => {
      later.push({ id, at });
    },
    sleep: async () => {},
  };
  return { d, later };
}

// Three parts: [title, 1, 2], [3, 4], [5, 6].
const longChapter = "第一章 河\n" + Array.from({ length: 6 }, (_, i) => `${"雨".repeat(1200)}${i}`).join("\n");

async function addChapter(text = longChapter) {
  const novel = await createNovel(db, { title: "The Boat Home", originalTitle: "雨夜归舟" });
  const { parsePastedChapter } = await import("@nt/shared");
  const { title, paragraphs } = parsePastedChapter(text);
  const ids = await addPastedChapter(db, { novelId: novel.id, title, paragraphs, quality: "standard" });
  return { novel, ...ids };
}

describe("processTranslation", () => {
  it("translates every part, saves the title and records each request", async () => {
    const { translationId } = await addChapter();
    const ai = fakeAi();
    expect(await processTranslation(deps(ai.makeProvider).d, translationId)).toBe("done");
    const t = (await getTranslation(db, translationId))!;
    expect(t.status).toBe("done");
    expect(t.title).toBe("Chapter One: The River");
    expect(t.paragraphs.map((p) => p.id)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(t.finishedAt).not.toBeNull();
    expect(await db.select().from(usageEvents)).toHaveLength(ai.calls.length + ai.loreAsks.length);
  });

  it("adds what the chapter taught to the lore wiki, and builds on it in the next chapter", async () => {
    const { novel, translationId } = await addChapter();
    await createTerm(db, novel.id, { sourceTerm: "雨", englishTerm: "Rain", kind: "term", gender: null, notes: "A word the reader added." });
    const ai = fakeAi({
      lore: [
        { source: "林远", english: "Lin Yuan", kind: "character", gender: "male", notes: "A young boatman who sails home through the rain." },
        { source: "灵气", english: "Spirit Qi", kind: "power", gender: "unknown", notes: "The energy cultivators draw in. Stored in the dantian." },
        { source: "雨", english: "Rain", kind: "place", gender: "unknown", notes: "A word the reader added. Also the weather over the river." },
      ],
    });
    expect(await processTranslation(deps(ai.makeProvider).d, translationId)).toBe("done");
    const wiki = await listGlossary(db, novel.id);
    const lin = wiki.find((t) => t.sourceTerm === "林远")!;
    expect(lin).toMatchObject({ englishTerm: "Lin Yuan", kind: "character", gender: "male", confirmed: false });
    expect(wiki.find((t) => t.sourceTerm === "灵气")).toMatchObject({ kind: "power" });
    // A name already there keeps its English and gets the fuller description; a plain term can become a place.
    expect(wiki.find((t) => t.sourceTerm === "雨")).toMatchObject({ englishTerm: "Rain", kind: "place", notes: expect.stringContaining("weather") });

    // The second chapter is asked with what the wiki already said about the names in it.
    const second = await addPastedChapter(db, { novelId: novel.id, title: "第二章 林远", paragraphs: [{ id: 1, text: "林远回到了家。".repeat(40) }], quality: "standard" });
    const ai2 = fakeAi({ lore: [{ source: "林远", english: "Lin Yuan", kind: "character", gender: "male", notes: "A young boatman who sails home through the rain. He reaches his village in chapter two." }] });
    await processTranslation(deps(ai2.makeProvider).d, second.translationId);
    expect(ai2.loreAsks[0]).toContain("A young boatman");
    const after = await listGlossary(db, novel.id);
    expect(after.find((t) => t.sourceTerm === "林远")!.notes).toContain("village");

    // What each chapter taught is kept, so a reader at chapter 1 is not told chapter 2's facts.
    const lin2 = after.find((t) => t.sourceTerm === "林远")!;
    expect(Number(lin2.firstPosition)).toBe(1);
    const history = (await listLoreHistory(db, novel.id)).get(lin2.id)!;
    expect(history.map((h) => h.position)).toEqual([1, 2]);
    expect(history[0].notes).not.toContain("village");
    expect(history[1].notes).toContain("village");
    // Writing the description yourself replaces that history.
    await updateGlossaryTerm(db, novel.id, lin2.id, { notes: "My own note." });
    expect((await listLoreHistory(db, novel.id)).get(lin2.id)).toBeUndefined();
  });

  it("translates marked paragraphs again, redoing only their part and telling the AI what was wrong", async () => {
    const { translationId } = await addChapter();
    await processTranslation(deps(fakeAi().makeProvider).d, translationId);
    expect(await flagParagraph(db, translationId, 3, true)).toBe(true);
    expect((await getTranslation(db, translationId))!.flagged).toEqual([3]);
    expect(await requeueFlagged(db, translationId)).toBe(1);
    const waiting = (await getTranslation(db, translationId))!;
    expect(waiting.status).toBe("queued");
    expect(waiting.paragraphs.map((p) => p.id)).toEqual([1, 2, 4, 5, 6]);
    expect(waiting.retry.map((r) => r.id)).toEqual([3]);

    const again = fakeAi();
    expect(await processTranslation(deps(again.makeProvider).d, translationId)).toBe("done");
    expect(again.calls).toEqual([[3, 4]]);
    expect(again.asks[0]).toContain("earlier English versions");
    expect(again.loreAsks).toHaveLength(0);
    const t = (await getTranslation(db, translationId))!;
    expect(t.paragraphs.map((p) => p.id)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(t.flagged).toEqual([]);
    expect(t.retry).toEqual([]);
    // Nothing marked, nothing to do.
    expect(await requeueFlagged(db, translationId)).toBeNull();
  });

  it("counts a chapter once a day in the reading log and keeps a streak", async () => {
    const { chapterId, translationId } = await addChapter();
    await processTranslation(deps(fakeAi().makeProvider).d, translationId);
    expect((await readingStats(db)).total.chapters).toBe(0);
    await logReading(db, chapterId);
    await logReading(db, chapterId);
    const stats = await readingStats(db);
    expect(stats.total.chapters).toBe(1);
    expect(stats.today.chapters).toBe(1);
    expect(stats.total.words).toBeGreaterThan(100);
    expect(stats.streak).toBe(1);
  });

  it("keeps a chapter translated when the wiki step fails, and can be turned off", async () => {
    const { translationId } = await addChapter();
    const broken: Deps["makeProvider"] = (hooks) => ({
      async complete(req) {
        if (req.user.startsWith("<lore-task>")) throw new Error("wiki trouble");
        return fakeAi().makeProvider(hooks).complete(req);
      },
    });
    expect(await processTranslation(deps(broken).d, translationId)).toBe("done");
    expect((await getTranslation(db, translationId))!.status).toBe("done");

    const off = await addChapter("第一章 河\n" + "雨".repeat(300));
    const ai = fakeAi();
    await processTranslation(deps(ai.makeProvider, { LORE_AUTO: "off" }).d, off.translationId);
    expect(ai.loreAsks).toHaveLength(0);
  });

  it("continues from the first unsaved part after a restart, with no duplicates", async () => {
    const { translationId } = await addChapter();
    const abort = new AbortController();
    const first = fakeAi({ failOnCall: 2, abort });
    await expect(processTranslation(deps(first.makeProvider).d, translationId, abort.signal)).rejects.toThrow();
    const halfway = (await getTranslation(db, translationId))!;
    expect(halfway.status).toBe("translating");
    expect(halfway.paragraphs.map((p) => p.id)).toEqual([1, 2]);

    const second = fakeAi();
    expect(await processTranslation(deps(second.makeProvider).d, translationId)).toBe("done");
    expect(second.calls).toEqual([[3, 4], [5, 6]]);
    const t = (await getTranslation(db, translationId))!;
    expect(t.paragraphs.map((p) => p.id)).toEqual([1, 2, 3, 4, 5, 6]);

    // A duplicate job for a finished chapter does nothing.
    expect(await processTranslation(deps(fakeAi().makeProvider).d, translationId)).toBe("skipped");
  });

  it("finishes a 20,000-character chapter with every paragraph", async () => {
    const lines = Array.from({ length: 100 }, (_, i) => `${"雨".repeat(197)}${String(i).padStart(3, "0")}`);
    const { translationId } = await addChapter(["第一章 长河", ...lines].join("\n"));
    expect(await processTranslation(deps(fakeAi().makeProvider).d, translationId)).toBe("done");
    const t = (await getTranslation(db, translationId))!;
    expect(t.paragraphs.map((p) => p.id)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
  });

  it("waits for the reset at the daily limit and keeps finished parts", async () => {
    const { translationId } = await addChapter();
    const { d, later } = deps(fakeAi().makeProvider, { REQUESTS_PER_DAY_STANDARD: "2" });
    expect(await processTranslation(d, translationId)).toBe("waiting");
    const t = (await getTranslation(db, translationId))!;
    expect(t.status).toBe("queued");
    expect(t.errorCode).toBe("daily_limit");
    expect(t.paragraphs).toHaveLength(4);
    expect(later).toHaveLength(1);
    expect(later[0].at.getTime()).toBeGreaterThan(Date.now());
  });

  it("adds suggested names to the glossary without overwriting confirmed ones", async () => {
    const { novel, translationId } = await addChapter("沈砚站在船尾，陆青禾没有说话。");
    await db.insert(glossaryTerms).values({ novelId: novel.id, sourceTerm: "沈砚", englishTerm: "Shen Yan", kind: "character", gender: "male", confirmed: true });
    const ai = fakeAi({
      newTerms: [
        { source: "沈砚", english: "Shen Yen", kind: "character", gender: "male" },
        { source: "陆青禾", english: "Lu Qinghe", kind: "character", gender: "female" },
      ],
    });
    await processTranslation(deps(ai.makeProvider).d, translationId);
    const terms = await db.select().from(glossaryTerms).where(eq(glossaryTerms.novelId, novel.id));
    expect(terms.map((t) => [t.sourceTerm, t.englishTerm, t.confirmed]).sort()).toEqual([
      ["沈砚", "Shen Yan", true],
      ["陆青禾", "Lu Qinghe", false],
    ]);
  });

  it("refuses a chapter over 30,000 characters", async () => {
    const { translationId } = await addChapter("雨".repeat(31_000));
    expect(await processTranslation(deps(fakeAi().makeProvider).d, translationId)).toBe("failed");
    expect((await getTranslation(db, translationId))!.errorCode).toBe("too_long");
  });

  it("returns the saved chapter when the same text is pasted again", async () => {
    const first = await addChapter("同一章\n第一段\n第二段");
    const again = await addPastedChapter(db, {
      novelId: first.novel.id,
      title: "同一章",
      paragraphs: [
        { id: 1, text: "第一段" },
        { id: 2, text: "第二段" },
      ],
      quality: "standard",
    });
    expect(again).toEqual({ chapterId: first.chapterId, translationId: first.translationId, existing: true });
  });
});

describe("listNovels", () => {
  it("counts chapters and reports the last chapter read", async () => {
    const first = await addChapter("第一章\n第一段\n第二段");
    const second = await addPastedChapter(db, {
      novelId: first.novel.id,
      title: "第二章",
      paragraphs: [{ id: 1, text: "第三段" }],
      quality: "standard",
    });
    await setLastRead(db, first.novel.id, second.chapterId);
    const [novel] = await listNovels(db);
    expect(novel.chapterCount).toBe(2);
    expect(novel.lastReadPosition).toBe(2);
    expect(novel.lastReadTitle).toBe("第二章");
    expect(novel.firstChapterId).toBe(first.chapterId);
  });
});

describe("chapter navigation", () => {
  it("finds the chapters before and after one", async () => {
    const novel = await createNovel(db, { title: "Neighbours" });
    const add = (text: string) =>
      addPastedChapter(db, { novelId: novel.id, title: null, paragraphs: [{ id: 1, text }], quality: "standard" });
    const [a, b] = [await add("第一章"), await add("第二章")];
    expect(await getNeighbours(db, novel.id, a.chapterId)).toEqual({ previousId: null, nextId: b.chapterId });
    expect(await getNeighbours(db, novel.id, b.chapterId)).toEqual({ previousId: a.chapterId, nextId: null });
  });
});

describe("translate again", () => {
  it("reuses a waiting translation, then adds a version once it is done", async () => {
    const novel = await createNovel(db, { title: "Again" });
    const first = await addPastedChapter(db, { novelId: novel.id, title: null, paragraphs: [{ id: 1, text: "第一版" }], quality: "standard" });
    const edit = (text: string) =>
      retranslate(db, first.chapterId, { title: null, paragraphs: [{ id: 1, text }], quality: "high" });

    expect(await edit("改过的")).toEqual({ translationId: first.translationId });

    const setStatus = (status: "translating" | "done") =>
      db.update(schema.translations).set({ status }).where(eq(schema.translations.id, first.translationId));
    await setStatus("translating");
    expect(await edit("太早了")).toBeNull();

    await setStatus("done");
    const next = await edit("又改了");
    expect(next!.translationId).not.toBe(first.translationId);
    expect((await getTranslation(db, next!.translationId))).toMatchObject({ version: 2, quality: "high", status: "queued" });
  });
});

describe("covers", () => {
  it("saves, replaces and removes a cover", async () => {
    const novel = await createNovel(db, { title: "Covered" });
    await setCover(db, novel.id, "one");
    await setCover(db, novel.id, "two");
    expect(await getCover(db, novel.id)).toBe("two");
    expect((await getNovel(db, novel.id))!.coverUpdatedAt).toBeInstanceOf(Date);
    await setCover(db, novel.id, null);
    expect(await getCover(db, novel.id)).toBeNull();
    expect((await getNovel(db, novel.id))!.coverUpdatedAt).toBeNull();
  });
});

describe("characters", () => {
  it("adds, edits, pictures and removes a character", async () => {
    const novel = await createNovel(db, { title: "Cast" });
    const { id } = await createCharacter(db, novel.id, { name: "Li Luo", background: "Young master" });
    expect(await updateCharacter(db, id, { name: "Li Luo", background: "" })).toBe(true);
    await setCharacterImage(db, id, "picture");
    const [row] = await listCharacters(db, novel.id);
    expect(row).toMatchObject({ name: "Li Luo", background: null });
    expect(row.imageUpdatedAt).toBeInstanceOf(Date);
    expect(await getCharacterImage(db, id)).toBe("picture");
    expect(await deleteCharacter(db, id)).toBe(true);
    expect(await listCharacters(db, novel.id)).toEqual([]);
    await createCharacter(db, novel.id, { name: "Gone with the novel" });
    await deleteNovel(db, novel.id);
    expect(await listCharacters(db, novel.id)).toEqual([]);
  });
});

describe("glossary, editing and backup", () => {
  it("adds, imports and removes terms", async () => {
    const novel = await createNovel(db, { title: "Terms" });
    const base = { sourceTerm: "花城", englishTerm: "Hua", kind: "character" as const, gender: "male" as const, notes: "a note" };
    const made = await createTerm(db, novel.id, base);
    expect(await createTerm(db, novel.id, base)).toBeNull();
    await importTerms(db, novel.id, [{ source: "花城", english: "Hua Cheng", kind: "character", gender: "male" }]);
    expect(await listGlossary(db, novel.id)).toMatchObject([{ englishTerm: "Hua Cheng", notes: "a note", confirmed: true }]);
    expect(await deleteTerm(db, made!.id)).toBe(true);
    expect(await listGlossary(db, novel.id)).toEqual([]);
  });

  it("edits a finished paragraph only, keeps the reading place, and survives a restore", async () => {
    const novel = await createNovel(db, { title: "Kept" });
    const { chapterId, translationId } = await addPastedChapter(db, {
      novelId: novel.id, title: "第一章", paragraphs: [{ id: 1, text: "中".repeat(20_000) }], quality: "standard",
    });
    expect(await editParagraph(db, translationId, 1, "too soon")).toBe(false);
    await db.update(schema.translations).set({ status: "done", paragraphs: [{ id: 1, text: "Old", edited: false }] }).where(eq(schema.translations.id, translationId));
    expect(await editParagraph(db, translationId, 1, 'New "words"')).toBe(true);
    expect(await setScroll(db, chapterId, 42.5)).toBe(true);
    await markRead(db, novel.id, chapterId);
    await db.insert(schema.usageEvents).values({ model: "std", inputTokens: 1, outputTokens: 1, costUsd: "0.000001", translationId });

    const backup = await exportAll(db);
    await expect(restoreAll(db, backup)).rejects.toThrow("already has novels");

    const client = new PGlite();
    await client.exec(schemaSql);
    const copy = drizzle(client, { schema }) as unknown as Database;
    await restoreAll(copy, backup);
    expect((await exportAll(copy)).tables).toEqual(backup.tables);
    expect((await getTranslation(copy, translationId))!.paragraphs).toEqual([{ id: 1, text: 'New "words"', edited: true }]);
    expect((await getNovel(copy, novel.id))!.lastReadChapterId).toBe(chapterId);
    expect(await listChapters(copy, novel.id)).toHaveLength(1);
    // Numbering carries on after the restored rows.
    await copy.insert(schema.usageEvents).values({ model: "std", inputTokens: 1, outputTokens: 1, costUsd: "0" });
  });
});

describe("processBatch", () => {
  const sentence = "清晨的河面上起了一层薄雾，少年独自坐在船头，望着远处的山影出神。";
  const pages: Record<string, { title: string; next: string | null } | "refused"> = {
    "https://example.com/1": { title: "第一章 河", next: "https://example.com/2" },
    "https://example.com/2": { title: "第二章 山", next: "https://example.com/3" },
    "https://example.com/3": { title: "第三章 海", next: null },
    "https://example.com/bad": "refused",
  };
  const fakeFetch = (async (url: string) => {
    const page = pages[url];
    if (!page) throw new FetchError("unreadable_page", "No such page.");
    if (page === "refused") throw new FetchError("unreadable_page", "The site refused the request (error 403).");
    return { url, title: page.title, nextUrl: page.next, paragraphs: Array.from({ length: 6 }, (_, i) => `${page.title}${i}${sentence}`.repeat(3)) };
  }) as unknown as BatchDeps["fetchChapter"];
  const queued: string[] = [];
  const batchDeps = (): BatchDeps => ({ db, fetchChapter: fakeFetch, sleep: async () => {}, queueTranslation: async (id) => void queued.push(id) });

  it("follows the next-chapter links, adds each chapter and queues its translation", async () => {
    const novel = await createNovel(db, { title: "The Boat Home" });
    queued.length = 0;
    const batch = await createBatch(db, { novelId: novel.id, quality: "standard", startUrl: "https://example.com/1", count: 5 });
    await processBatch(batchDeps(), batch.id);
    const done = (await getBatch(db, batch.id))!;
    // Five were asked for, but the third chapter has no next link.
    expect(done).toMatchObject({ status: "done", added: 3 });
    expect(done.message).toContain("no next chapter");
    const chapters = await listChapters(db, novel.id);
    expect(chapters.map((c) => c.rawTitle)).toEqual(["第一章 河", "第二章 山", "第三章 海"]);
    expect(queued).toHaveLength(3);
  });

  it("adds a list of links, skipping the ones that fail and not repeating a chapter", async () => {
    const novel = await createNovel(db, { title: "The Boat Home" });
    queued.length = 0;
    const urls = ["https://example.com/1", "https://example.com/bad", "https://example.com/2", "https://example.com/1"];
    const batch = await createBatch(db, { novelId: novel.id, quality: "high", urls });
    await processBatch(batchDeps(), batch.id);
    expect((await getBatch(db, batch.id))!.status).toBe("done");
    expect((await listChapters(db, novel.id)).map((c) => c.rawTitle)).toEqual(["第一章 河", "第二章 山"]);
    expect(queued).toHaveLength(2);
  });

  it("stops with the reason when a followed link cannot be fetched", async () => {
    const novel = await createNovel(db, { title: "The Boat Home" });
    const batch = await createBatch(db, { novelId: novel.id, quality: "standard", startUrl: "https://example.com/bad", count: 3 });
    await processBatch(batchDeps(), batch.id);
    expect(await getBatch(db, batch.id)).toMatchObject({ status: "failed", message: expect.stringContaining("403") });
  });
});

describe("deleting a chapter", () => {
  const add = (novelId: string, n: number) =>
    addPastedChapter(db, { novelId, title: `第${n}章`, paragraphs: [{ id: 1, text: `第${n}段。` }], quality: "standard" });

  it("moves the later chapters up and keeps your place", async () => {
    const novel = await createNovel(db, { title: "River Town" });
    const [one, two, three] = [await add(novel.id, 1), await add(novel.id, 2), await add(novel.id, 3)];
    await markRead(db, novel.id, two.chapterId);

    expect(await deleteChapter(db, two.chapterId)).toEqual({ novelId: novel.id });

    const left = await listChapters(db, novel.id);
    expect(left.map((c) => [c.id, c.position])).toEqual([
      [one.chapterId, 1],
      [three.chapterId, 2],
    ]);
    expect((await getNovel(db, novel.id))?.lastReadChapterId).toBe(one.chapterId);
    expect(await deleteChapter(db, two.chapterId)).toBeNull();
  });
});
