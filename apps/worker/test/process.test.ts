// Runs the worker's job logic against a real Postgres (PGlite, in memory) with a fake AI.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { addPastedChapter, createCharacter, createNovel, deleteCharacter, deleteNovel, getCharacterImage, listCharacters, setCharacterImage, updateCharacter, eq, getCover, getNeighbours, getNovel, setCover, getTranslation, retranslate, glossaryTerms, listNovels, schema, setLastRead, usageEvents, type Database } from "@nt/db";
import type { Para } from "@nt/shared";
import type { Provider } from "@nt/translate";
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
function fakeAi(options: { failOnCall?: number; abort?: AbortController; newTerms?: unknown[] } = {}) {
  const calls: number[][] = [];
  const makeProvider = (hooks: Hooks): Provider => ({
    async complete({ model, user }) {
      await hooks.beforeRequest(model);
      const paras = paragraphsIn(user);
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
  return { calls, makeProvider };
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
    expect(await db.select().from(usageEvents)).toHaveLength(ai.calls.length);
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
