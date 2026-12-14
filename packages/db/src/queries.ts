// Queries shared by the website and the worker.
import { createHash } from "node:crypto";
import { and, asc, count, desc, eq, gte, inArray, sql } from "drizzle-orm";
import type { PgDatabase } from "drizzle-orm/pg-core";
import type { Para, Quality } from "@nt/shared";
import * as s from "./schema.ts";

// Any Drizzle Postgres database with this schema (postgres-js in production, PGlite in tests).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Database = PgDatabase<any, typeof s, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

export const hashParagraphs = (paras: Para[]) =>
  createHash("sha256").update(paras.map((p) => p.text).join("\n")).digest("hex");

// ---- Novels ------------------------------------------------------------------

export type NovelSummary = s.Novel & {
  chapterCount: number;
  lastReadPosition: number | null;
  lastReadTitle: string | null;
  lastActivity: Date;
  firstChapterId: string | null;
};

/** Every novel, most recently used first. */
export async function listNovels(db: Database): Promise<NovelSummary[]> {
  // Columns of the outer novels row are written as novels.x: inside a subquery a bare "id"
  // would mean the chapter's id.
  const lastRead = sql<string | null>`(select position from chapters c where c.id = novels.last_read_chapter_id)`;
  const lastReadTitle = sql<string | null>`(
    select coalesce(t.title, c.raw_title) from chapters c
    left join lateral (select title from translations where chapter_id = c.id order by version desc limit 1) t on true
    where c.id = novels.last_read_chapter_id)`;
  const firstChapterId = sql<string | null>`(select id from chapters c where c.novel_id = novels.id order by position limit 1)`;
  const chapterCount = sql<number>`(select count(*) from chapters c where c.novel_id = novels.id)`;
  const lastActivity = sql<string>`greatest(${s.novels.createdAt}, (select max(c.created_at) from chapters c where c.novel_id = novels.id))`;
  const rows = await db
    .select({
      novel: s.novels,
      chapterCount,
      lastReadPosition: lastRead,
      lastReadTitle,
      lastActivity,
      firstChapterId,
    })
    .from(s.novels)
    .orderBy(desc(lastActivity));
  return rows.map((r) => ({
    ...r.novel,
    chapterCount: Number(r.chapterCount),
    lastReadPosition: r.lastReadPosition == null ? null : Number(r.lastReadPosition),
    lastReadTitle: r.lastReadTitle,
    lastActivity: new Date(r.lastActivity),
    firstChapterId: r.firstChapterId,
  }));
}

export async function getNovel(db: Database, id: string) {
  const [row] = await db.select().from(s.novels).where(eq(s.novels.id, id));
  return row ?? null;
}

export async function createNovel(
  db: Database,
  input: { title: string; originalTitle?: string | null; styleNotes?: string | null; description?: string | null },
) {
  const [row] = await db
    .insert(s.novels)
    .values({
      title: input.title,
      originalTitle: input.originalTitle || null,
      styleNotes: input.styleNotes || null,
      description: input.description || null,
      sourceLang: "zh",
    })
    .returning();
  return row;
}

export async function updateNovel(
  db: Database,
  id: string,
  input: { title?: string; originalTitle?: string | null; styleNotes?: string | null; description?: string | null },
) {
  const values: Partial<s.Novel> = {};
  if (input.title !== undefined) values.title = input.title;
  if (input.originalTitle !== undefined) values.originalTitle = input.originalTitle || null;
  if (input.styleNotes !== undefined) values.styleNotes = input.styleNotes || null;
  if (input.description !== undefined) values.description = input.description || null;
  if (Object.keys(values).length === 0) return getNovel(db, id);
  const [row] = await db.update(s.novels).set(values).where(eq(s.novels.id, id)).returning();
  return row ?? null;
}

/** Delete a novel and, through the foreign keys, its chapters, translations and glossary. */
export async function deleteNovel(db: Database, id: string) {
  const rows = await db.delete(s.novels).where(eq(s.novels.id, id)).returning({ id: s.novels.id });
  return rows.length > 0;
}

export async function countChapters(db: Database, novelId: string) {
  const [row] = await db.select({ n: count() }).from(s.chapters).where(eq(s.chapters.novelId, novelId));
  return Number(row?.n ?? 0);
}

// ---- Chapters and translations ----------------------------------------------

export type ChapterRow = {
  id: string;
  position: number;
  rawTitle: string | null;
  rawParagraphs: Para[];
  translation: s.Translation | null;
};

/** Chapters of a novel in reading order, each with its latest translation. */
export async function listChapters(db: Database, novelId: string): Promise<ChapterRow[]> {
  const chapters = await db
    .select({
      id: s.chapters.id,
      position: s.chapters.position,
      rawTitle: s.chapters.rawTitle,
      rawParagraphs: s.chapters.rawParagraphs,
    })
    .from(s.chapters)
    .where(eq(s.chapters.novelId, novelId))
    .orderBy(asc(s.chapters.position));
  if (chapters.length === 0) return [];
  const latest = await latestTranslations(
    db,
    chapters.map((c) => c.id),
  );
  return chapters.map((c) => ({
    ...c,
    position: Number(c.position),
    translation: latest.get(c.id) ?? null,
  }));
}

async function latestTranslations(db: Database, chapterIds: string[]) {
  const rows = await db
    .selectDistinctOn([s.translations.chapterId])
    .from(s.translations)
    .where(inArray(s.translations.chapterId, chapterIds))
    .orderBy(s.translations.chapterId, desc(s.translations.version));
  return new Map(rows.map((r) => [r.chapterId, r]));
}

export async function getChapter(db: Database, id: string) {
  const [row] = await db.select().from(s.chapters).where(eq(s.chapters.id, id));
  return row ? { ...row, position: Number(row.position) } : null;
}

/** Everything the reader page needs for one chapter. */
export async function getReaderChapter(db: Database, chapterId: string) {
  const chapter = await getChapter(db, chapterId);
  if (!chapter) return null;
  const [novel, translation] = await Promise.all([
    getNovel(db, chapter.novelId),
    latestTranslations(db, [chapter.id]).then((m) => m.get(chapter.id) ?? null),
  ]);
  if (!novel) return null;
  return { chapter, novel, translation };
}

/** The chapters before and after this one in reading order. */
export async function getNeighbours(db: Database, novelId: string, chapterId: string) {
  const rows = await db
    .select({ id: s.chapters.id })
    .from(s.chapters)
    .where(eq(s.chapters.novelId, novelId))
    .orderBy(asc(s.chapters.position));
  const at = rows.findIndex((r) => r.id === chapterId);
  return {
    previousId: at > 0 ? rows[at - 1].id : null,
    nextId: at >= 0 ? (rows[at + 1]?.id ?? null) : null,
  };
}

export async function getTranslation(db: Database, id: string) {
  const [row] = await db.select().from(s.translations).where(eq(s.translations.id, id));
  return row ?? null;
}

/**
 * Save a pasted chapter and its first translation row in one transaction. Pasting the
 * same text into the same novel again returns the saved chapter instead of a new one.
 */
export async function addPastedChapter(
  db: Database,
  input: { novelId: string; title: string | null; paragraphs: Para[]; quality: Quality; sourceUrl?: string | null },
): Promise<{ chapterId: string; translationId: string; existing: boolean }> {
  const rawHash = hashParagraphs(input.paragraphs);
  return db.transaction(async (tx) => {
    // Lock the novel row first: two adds at once then run one after the other, so they cannot
    // take the same position or both save the same text.
    await tx.execute(sql`select 1 from novels where id = ${input.novelId} for update`);
    const [same] = await tx
      .select({ id: s.chapters.id })
      .from(s.chapters)
      .where(and(eq(s.chapters.novelId, input.novelId), eq(s.chapters.rawHash, rawHash)));
    if (same) {
      const latest = (await latestTranslations(tx, [same.id])).get(same.id);
      if (latest) return { chapterId: same.id, translationId: latest.id, existing: true };
    }
    const [{ next }] = await tx
      .select({ next: sql<string>`coalesce(floor(max(${s.chapters.position})), 0) + 1` })
      .from(s.chapters)
      .where(eq(s.chapters.novelId, input.novelId));
    const [chapter] = await tx
      .insert(s.chapters)
      .values({
        novelId: input.novelId,
        position: String(next),
        rawTitle: input.title,
        rawParagraphs: input.paragraphs,
        rawHash,
        sourceUrl: input.sourceUrl ?? null,
      })
      .returning({ id: s.chapters.id });
    const [translation] = await tx
      .insert(s.translations)
      .values({ chapterId: chapter.id, quality: input.quality, status: "queued" })
      .returning({ id: s.translations.id });
    return { chapterId: chapter.id, translationId: translation.id, existing: false };
  });
}

export async function setLastRead(db: Database, novelId: string, chapterId: string) {
  await db.update(s.novels).set({ lastReadChapterId: chapterId }).where(eq(s.novels.id, novelId));
}

/** Requests made to a model since a moment (the start of Google's day). */
export async function requestsSince(db: Database, model: string, since: Date) {
  const [row] = await db
    .select({ n: count() })
    .from(s.usageEvents)
    .where(and(eq(s.usageEvents.model, model), gte(s.usageEvents.createdAt, since)));
  return Number(row?.n ?? 0);
}

export async function recentFailures(db: Database, limit = 5) {
  return db
    .select({
      translationId: s.translations.id,
      chapterId: s.chapters.id,
      position: s.chapters.position,
      rawTitle: s.chapters.rawTitle,
      novelTitle: s.novels.title,
      errorCode: s.translations.errorCode,
      createdAt: s.translations.createdAt,
    })
    .from(s.translations)
    .innerJoin(s.chapters, eq(s.chapters.id, s.translations.chapterId))
    .innerJoin(s.novels, eq(s.novels.id, s.chapters.novelId))
    .where(eq(s.translations.status, "failed"))
    .orderBy(desc(s.translations.createdAt))
    .limit(limit);
}

// ---- Glossary (used by the worker in phase 2; the glossary page comes in phase 4) ----

export async function listGlossary(db: Database, novelId: string) {
  return db.select().from(s.glossaryTerms).where(eq(s.glossaryTerms.novelId, novelId));
}

/** Change one term of a novel. A name you chose yourself counts as confirmed. */
export async function updateGlossaryTerm(
  db: Database,
  novelId: string,
  termId: string,
  changes: { englishTerm?: string; notes?: string },
) {
  const [term] = await db
    .update(s.glossaryTerms)
    .set({
      ...(changes.englishTerm !== undefined ? { englishTerm: changes.englishTerm, confirmed: true } : {}),
      ...(changes.notes !== undefined ? { notes: changes.notes || null } : {}),
    })
    .where(and(eq(s.glossaryTerms.id, termId), eq(s.glossaryTerms.novelId, novelId)))
    .returning();
  return term ?? null;
}

/** Add suggested terms. A term that already exists, confirmed or not, is never overwritten. */
export async function addSuggestedTerms(
  db: Database,
  novelId: string,
  terms: { source: string; english: string; kind: "character" | "title" | "term"; gender: "male" | "female" | "other" | "unknown"; note?: string }[],
) {
  if (terms.length === 0) return;
  await db
    .insert(s.glossaryTerms)
    .values(
      terms.map((t) => ({
        novelId,
        sourceTerm: t.source,
        englishTerm: t.english,
        kind: t.kind,
        gender: t.kind === "character" ? t.gender : null,
        notes: t.note?.trim() || null,
        confirmed: false,
      })),
    )
    .onConflictDoNothing();
}

/**
 * Translate a chapter again, with its original text replaced by what the reader sent.
 * A translation that has not started is reused; otherwise a new version is added, so
 * earlier versions stay in the database. Returns null while the worker is on the chapter.
 */
export async function retranslate(
  db: Database,
  chapterId: string,
  input: { title: string | null; paragraphs: Para[]; quality: Quality },
): Promise<{ translationId: string } | null> {
  return db.transaction(async (tx) => {
    // Lock the chapter so two requests at once cannot both add a version.
    await tx.execute(sql`select 1 from chapters where id = ${chapterId} for update`);
    const latest = (await latestTranslations(tx, [chapterId])).get(chapterId);
    if (latest && ["fetching", "translating", "checking"].includes(latest.status)) return null;
    await tx
      .update(s.chapters)
      .set({ rawTitle: input.title, rawParagraphs: input.paragraphs, rawHash: hashParagraphs(input.paragraphs) })
      .where(eq(s.chapters.id, chapterId));
    if (latest?.status === "queued") {
      await tx
        .update(s.translations)
        .set({ quality: input.quality, model: null, errorCode: null, paragraphs: [], title: null, warnings: [] })
        .where(eq(s.translations.id, latest.id));
      return { translationId: latest.id };
    }
    const [row] = await tx
      .insert(s.translations)
      .values({ chapterId, quality: input.quality, status: "queued", version: (latest?.version ?? 0) + 1 })
      .returning({ id: s.translations.id });
    return { translationId: row.id };
  });
}

// ---- Covers ------------------------------------------------------------------

/** Save a novel's cover (base64 JPEG), or remove it with null. */
export async function setCover(db: Database, novelId: string, image: string | null) {
  await db.transaction(async (tx) => {
    if (image === null) {
      await tx.delete(s.novelCovers).where(eq(s.novelCovers.novelId, novelId));
    } else {
      await tx
        .insert(s.novelCovers)
        .values({ novelId, imageBase64: image })
        .onConflictDoUpdate({ target: s.novelCovers.novelId, set: { imageBase64: image } });
    }
    await tx
      .update(s.novels)
      .set({ coverUpdatedAt: image === null ? null : new Date() })
      .where(eq(s.novels.id, novelId));
  });
}

export async function getCover(db: Database, novelId: string) {
  const [row] = await db.select().from(s.novelCovers).where(eq(s.novelCovers.novelId, novelId));
  return row?.imageBase64 ?? null;
}

// ---- Characters --------------------------------------------------------------

/** A novel's characters, oldest first, without the picture data. */
export async function listCharacters(db: Database, novelId: string) {
  const c = s.characters;
  return db
    .select({ id: c.id, name: c.name, background: c.background, imageUpdatedAt: c.imageUpdatedAt })
    .from(c)
    .where(eq(c.novelId, novelId))
    .orderBy(asc(c.createdAt));
}

export async function createCharacter(db: Database, novelId: string, data: { name: string; background?: string }) {
  const [row] = await db
    .insert(s.characters)
    .values({ novelId, name: data.name, background: data.background || null })
    .returning({ id: s.characters.id });
  return row;
}

export async function updateCharacter(db: Database, id: string, data: { name: string; background?: string }) {
  const [row] = await db
    .update(s.characters)
    .set({ name: data.name, background: data.background || null })
    .where(eq(s.characters.id, id))
    .returning({ id: s.characters.id });
  return Boolean(row);
}

export async function deleteCharacter(db: Database, id: string) {
  const [row] = await db.delete(s.characters).where(eq(s.characters.id, id)).returning({ id: s.characters.id });
  return Boolean(row);
}

export async function setCharacterImage(db: Database, id: string, image: string) {
  const [row] = await db
    .update(s.characters)
    .set({ imageBase64: image, imageUpdatedAt: new Date() })
    .where(eq(s.characters.id, id))
    .returning({ id: s.characters.id });
  return Boolean(row);
}

export async function getCharacterImage(db: Database, id: string) {
  const [row] = await db.select({ image: s.characters.imageBase64 }).from(s.characters).where(eq(s.characters.id, id));
  return row?.image ?? null;
}
