// Queries shared by the website and the worker.
import { createHash } from "node:crypto";
import { and, asc, count, desc, eq, gte, inArray, or, sql } from "drizzle-orm";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { cleanChapterTitle, type Para, type Quality, type TermKind } from "@nt/shared";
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
  input: { title: string; originalTitle?: string | null; styleNotes?: string | null; description?: string | null; asIs?: boolean },
) {
  const [row] = await db
    .insert(s.novels)
    .values({
      title: input.title,
      originalTitle: input.originalTitle || null,
      styleNotes: input.styleNotes || null,
      description: input.description || null,
      sourceLang: "zh",
      asIs: input.asIs ?? false,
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

/**
 * Delete one chapter. The chapters after it move up a number, and so do the chapter numbers the lore wiki
 * keeps. If it was the chapter being read, the one before it takes its place.
 */
export async function deleteChapter(db: Database, id: string): Promise<{ novelId: string } | null> {
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ novelId: s.chapters.novelId }).from(s.chapters).where(eq(s.chapters.id, id));
    if (!found) return null;
    const { novelId } = found;
    // The same lock adding a chapter takes, so the numbers cannot change underneath.
    await tx.execute(sql`select 1 from novels where id = ${novelId} for update`);
    // Read first: the database clears your place as soon as the chapter goes.
    const [novel] = await tx.select({ lastRead: s.novels.lastReadChapterId }).from(s.novels).where(eq(s.novels.id, novelId));
    const [gone] = await tx.delete(s.chapters).where(eq(s.chapters.id, id)).returning({ position: s.chapters.position });
    if (!gone) return null;
    const at = sql`${gone.position}::numeric`;
    const inNovel = eq(s.chapters.novelId, novelId);
    await tx.update(s.chapters).set({ position: sql`${s.chapters.position} - 1` }).where(and(inNovel, sql`${s.chapters.position} > ${at}`));

    await tx.execute(sql`update glossary_terms set first_position = first_position - 1 where novel_id = ${novelId} and first_position > ${at}`);
    const terms = sql`select id from glossary_terms where novel_id = ${novelId}`;
    // A later note already holds what this chapter's note said.
    await tx.execute(sql`delete from lore_history h where h.term_id in (${terms}) and h.position = ${at}
      and exists (select 1 from lore_history n where n.term_id = h.term_id and n.position = ${at} + 1)`);
    // In two steps, through negative numbers, so no two notes of a term share a number on the way.
    await tx.execute(sql`update lore_history set position = -(position - 1) where term_id in (${terms}) and position > ${at}`);
    await tx.execute(sql`update lore_history set position = -position where term_id in (${terms}) and position < 0`);

    if (novel?.lastRead === id) {
      const [before] = await tx
        .select({ id: s.chapters.id })
        .from(s.chapters)
        .where(and(inNovel, sql`${s.chapters.position} < ${at}`))
        .orderBy(desc(s.chapters.position))
        .limit(1);
      await tx.update(s.novels).set({ lastReadChapterId: before?.id ?? null }).where(eq(s.novels.id, novelId));
    }
    return { novelId };
  });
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

/** What a chapter list shows: no chapter text, so a book with hundreds of chapters stays quick to load. */
export type ChapterHead = {
  id: string;
  position: number;
  rawTitle: string | null;
  translation: { id: string; status: s.Translation["status"]; title: string | null; errorCode: string | null } | null;
};

export async function listChapterHeads(db: Database, novelId: string): Promise<ChapterHead[]> {
  const chapters = await db
    .select({ id: s.chapters.id, position: s.chapters.position, rawTitle: s.chapters.rawTitle })
    .from(s.chapters)
    .where(eq(s.chapters.novelId, novelId))
    .orderBy(asc(s.chapters.position));
  if (chapters.length === 0) return [];
  const rows = await db
    .selectDistinctOn([s.translations.chapterId], {
      id: s.translations.id,
      chapterId: s.translations.chapterId,
      status: s.translations.status,
      title: s.translations.title,
      errorCode: s.translations.errorCode,
    })
    .from(s.translations)
    .where(
      inArray(
        s.translations.chapterId,
        chapters.map((c) => c.id),
      ),
    )
    .orderBy(s.translations.chapterId, desc(s.translations.version));
  const latest = new Map(rows.map((r) => [r.chapterId, r]));
  return chapters.map((c) => {
    const t = latest.get(c.id);
    return {
      id: c.id,
      position: Number(c.position),
      rawTitle: c.rawTitle,
      translation: t ? { id: t.id, status: t.status, title: t.title, errorCode: t.errorCode } : null,
    };
  });
}

/** The text of just these chapters, to count how far a translation has got. */
export async function chapterTexts(db: Database, chapterIds: string[]) {
  if (chapterIds.length === 0) return new Map<string, { raw: Para[]; translated: { id: number }[] }>();
  const raws = await db
    .select({ id: s.chapters.id, raw: s.chapters.rawParagraphs })
    .from(s.chapters)
    .where(inArray(s.chapters.id, chapterIds));
  const latest = await latestTranslations(db, chapterIds);
  return new Map(raws.map((r) => [r.id, { raw: r.raw, translated: latest.get(r.id)?.paragraphs ?? [] }]));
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
  input: { novelId: string; title: string | null; paragraphs: Para[]; quality: Quality; sourceUrl?: string | null; nextUrl?: string | null },
): Promise<{ chapterId: string; translationId: string; existing: boolean }> {
  const rawHash = hashParagraphs(input.paragraphs);
  return db.transaction(async (tx) => {
    // Lock the novel row first: two adds at once then run one after the other, so they cannot
    // take the same position or both save the same text.
    await tx.execute(sql`select 1 from novels where id = ${input.novelId} for update`);
    const [same] = await tx
      .select({ id: s.chapters.id })
      .from(s.chapters)
      .where(
        and(
          eq(s.chapters.novelId, input.novelId),
          // The same text, or the same link: each link is saved once in a novel.
          input.sourceUrl
            ? or(eq(s.chapters.rawHash, rawHash), eq(s.chapters.sourceUrl, input.sourceUrl))
            : eq(s.chapters.rawHash, rawHash),
        ),
      );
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
        rawTitle: cleanChapterTitle(input.title),
        rawParagraphs: input.paragraphs,
        rawHash,
        sourceUrl: input.sourceUrl ?? null,
        nextUrl: input.nextUrl ?? null,
      })
      .returning({ id: s.chapters.id });
    const [translation] = await tx
      .insert(s.translations)
      .values({ chapterId: chapter.id, quality: input.quality, status: "queued" })
      .returning({ id: s.translations.id });
    return { chapterId: chapter.id, translationId: translation.id, existing: false };
  });
}

export async function findChapterByUrl(db: Database, novelId: string, url: string) {
  const [row] = await db
    .select({ id: s.chapters.id })
    .from(s.chapters)
    .where(and(eq(s.chapters.novelId, novelId), eq(s.chapters.sourceUrl, url)));
  return row?.id ?? null;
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

// ---- Glossary ----------------------------------------------------------------

export async function listGlossary(db: Database, novelId: string) {
  return db.select().from(s.glossaryTerms).where(eq(s.glossaryTerms.novelId, novelId));
}

/** Change one term of a novel. A name you chose yourself counts as confirmed. */
export async function updateGlossaryTerm(
  db: Database,
  novelId: string,
  termId: string,
  changes: {
    englishTerm?: string;
    kind?: TermKind;
    gender?: "male" | "female" | "other" | "unknown" | null;
    notes?: string;
    confirmed?: boolean;
  },
) {
  // Notes you wrote replace the chapter-by-chapter descriptions.
  if (changes.notes !== undefined) {
    await db.delete(s.loreHistory).where(
      inArray(
        s.loreHistory.termId,
        db.select({ id: s.glossaryTerms.id }).from(s.glossaryTerms).where(and(eq(s.glossaryTerms.id, termId), eq(s.glossaryTerms.novelId, novelId))),
      ),
    );
  }
  const [term] = await db
    .update(s.glossaryTerms)
    .set({
      ...(changes.englishTerm !== undefined ? { englishTerm: changes.englishTerm, confirmed: true } : {}),
      ...(changes.kind !== undefined ? { kind: changes.kind } : {}),
      ...(changes.gender !== undefined ? { gender: changes.gender } : {}),
      ...(changes.confirmed !== undefined ? { confirmed: changes.confirmed } : {}),
      ...(changes.notes !== undefined ? { notes: changes.notes || null } : {}),
    })
    .where(and(eq(s.glossaryTerms.id, termId), eq(s.glossaryTerms.novelId, novelId)))
    .returning();
  return term ?? null;
}

/** Add a term you typed. Returns null when the Chinese is already listed. */
export async function createTerm(
  db: Database,
  novelId: string,
  term: { sourceTerm: string; englishTerm: string; kind: TermKind; gender: "male" | "female" | "other" | "unknown" | null; notes: string },
) {
  const [row] = await db
    .insert(s.glossaryTerms)
    .values({ ...term, novelId, notes: term.notes || null, confirmed: true })
    .onConflictDoNothing()
    .returning();
  return row ?? null;
}

/** Terms from a file replace what is listed for the same Chinese. Notes are kept. */
export async function importTerms(
  db: Database,
  novelId: string,
  terms: { source: string; english: string; kind: TermKind; gender: "male" | "female" | "other" | "unknown" | null }[],
) {
  if (terms.length === 0) return;
  await db
    .insert(s.glossaryTerms)
    .values(terms.map((t) => ({ novelId, sourceTerm: t.source, englishTerm: t.english, kind: t.kind, gender: t.gender, confirmed: true })))
    .onConflictDoUpdate({
      target: [s.glossaryTerms.novelId, s.glossaryTerms.sourceTerm],
      set: { englishTerm: sql`excluded.english_term`, kind: sql`excluded.kind`, gender: sql`excluded.gender`, confirmed: true },
    });
}

export async function deleteTerm(db: Database, id: string) {
  const [row] = await db.delete(s.glossaryTerms).where(eq(s.glossaryTerms.id, id)).returning({ id: s.glossaryTerms.id });
  return Boolean(row);
}

/** Add suggested terms. A term that already exists, confirmed or not, is never overwritten. */
export async function addSuggestedTerms(
  db: Database,
  novelId: string,
  terms: { source: string; english: string; kind: TermKind; gender: "male" | "female" | "other" | "unknown"; note?: string }[],
  /** The chapter these names were found in. */
  position?: number,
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
        firstPosition: position === undefined ? null : String(position),
      })),
    )
    .onConflictDoNothing();
}

/** What each entry said after each chapter, oldest first, for hiding what a reader has not reached. */
export async function listLoreHistory(db: Database, novelId: string) {
  const rows = await db
    .select({ termId: s.loreHistory.termId, position: s.loreHistory.position, notes: s.loreHistory.notes })
    .from(s.loreHistory)
    .innerJoin(s.glossaryTerms, eq(s.glossaryTerms.id, s.loreHistory.termId))
    .where(eq(s.glossaryTerms.novelId, novelId))
    .orderBy(asc(s.loreHistory.position));
  const out = new Map<string, { position: number; notes: string }[]>();
  for (const r of rows) out.set(r.termId, [...(out.get(r.termId) ?? []), { position: Number(r.position), notes: r.notes }]);
  return out;
}

export type LoreEntry = {
  source: string;
  english: string;
  kind: TermKind;
  gender: "male" | "female" | "other" | "unknown";
  /** What is known about it, in English. Replaces the old text, so it already includes it. */
  notes: string;
};

const LORE_NOTES_MAX = 1000;
const HAN_RE = /\p{Script=Han}/u;

/** The glossary entries named in a chapter, with what the wiki already says, so the AI can add to it. */
export async function loreContext(db: Database, novelId: string, rawText: string, limit = 60) {
  const rows = await db.select().from(s.glossaryTerms).where(eq(s.glossaryTerms.novelId, novelId));
  return rows
    .filter((t) => rawText.includes(t.sourceTerm))
    .slice(0, limit)
    .map((t) => ({ source: t.sourceTerm, english: t.englishTerm, kind: t.kind, notes: t.notes ?? "" }));
}

/**
 * Add what a chapter taught us to the wiki. New names are added unconfirmed. For a name already
 * there, only the description (and an unknown gender or the plain "term" kind) changes: the
 * English name and the confirmed mark stay as the reader left them.
 */
export async function applyLore(db: Database, novelId: string, entries: LoreEntry[], position?: number): Promise<{ added: number; updated: number }> {
  let added = 0;
  let updated = 0;
  await db.transaction(async (tx) => {
    for (const e of entries) {
      const source = e.source.trim();
      const english = e.english.trim();
      const notes = e.notes.trim().slice(0, LORE_NOTES_MAX);
      if (!source || source.length > 80 || !english || english.length > 80 || HAN_RE.test(english)) continue;
      const [old] = await tx
        .select()
        .from(s.glossaryTerms)
        .where(and(eq(s.glossaryTerms.novelId, novelId), eq(s.glossaryTerms.sourceTerm, source)));
      const remember = async (termId: string, text: string | null) => {
        if (position === undefined || !text) return;
        await tx
          .insert(s.loreHistory)
          .values({ termId, position: String(position), notes: text })
          .onConflictDoUpdate({ target: [s.loreHistory.termId, s.loreHistory.position], set: { notes: text } });
      };
      if (!old) {
        const [made] = await tx.insert(s.glossaryTerms).values({
          novelId,
          sourceTerm: source,
          englishTerm: english,
          kind: e.kind,
          gender: e.kind === "character" ? e.gender : null,
          notes: notes || null,
          confirmed: false,
          firstPosition: position === undefined ? null : String(position),
        }).returning({ id: s.glossaryTerms.id });
        await remember(made.id, notes);
        added++;
        continue;
      }
      const kind = old.kind === "term" ? e.kind : old.kind;
      const gender = kind === "character" && (!old.gender || old.gender === "unknown") ? e.gender : old.gender;
      // A reply that lost most of the old text is added to it instead, so nothing the reader wrote is lost.
      const before = old.notes ?? "";
      const merged = !notes ? before : before.length > 60 && notes.length < before.length / 2 ? `${before} ${notes}` : notes;
      const next = merged.slice(0, LORE_NOTES_MAX) || null;
      if (next === old.notes && kind === old.kind && gender === old.gender) continue;
      await tx
        .update(s.glossaryTerms)
        .set({ notes: next, kind, gender: kind === "character" ? gender : null })
        .where(eq(s.glossaryTerms.id, old.id));
      if (next !== old.notes) await remember(old.id, next);
      updated++;
    }
  });
  return { added, updated };
}

/**
 * Translate a chapter again, with its original text replaced by what the reader sent.
 * A translation that has not started is reused; otherwise a new version is added, so
 * earlier versions stay in the database. Returns null while the worker is on the chapter.
 */
export async function retranslate(
  db: Database,
  chapterId: string,
  input: { title: string | null; paragraphs: Para[]; quality: Quality; sourceUrl?: string | null; nextUrl?: string | null },
): Promise<{ translationId: string } | null> {
  return db.transaction(async (tx) => {
    // Lock the chapter so two requests at once cannot both add a version.
    await tx.execute(sql`select 1 from chapters where id = ${chapterId} for update`);
    const latest = (await latestTranslations(tx, [chapterId])).get(chapterId);
    if (latest && ["fetching", "translating", "checking"].includes(latest.status)) return null;
    await tx
      .update(s.chapters)
      .set({
        rawTitle: cleanChapterTitle(input.title),
        rawParagraphs: input.paragraphs,
        rawHash: hashParagraphs(input.paragraphs),
        ...(input.sourceUrl !== undefined ? { sourceUrl: input.sourceUrl } : {}),
        ...(input.nextUrl !== undefined ? { nextUrl: input.nextUrl } : {}),
      })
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

// ---- Reading and fixing ------------------------------------------------------

export async function setScroll(db: Database, chapterId: string, percent: number) {
  const [row] = await db
    .update(s.chapters)
    .set({ scrollPercent: percent })
    .where(eq(s.chapters.id, chapterId))
    .returning({ id: s.chapters.id });
  return Boolean(row);
}

/** Replace one English paragraph of a finished translation. Returns false if it can't be edited. */
export async function editParagraph(db: Database, translationId: string, paragraphId: number, text: string) {
  return db.transaction(async (tx) => {
    // Locked so two edits at once can't undo each other.
    await tx.execute(sql`select 1 from translations where id = ${translationId} for update`);
    const [row] = await tx.select().from(s.translations).where(eq(s.translations.id, translationId));
    if (row?.status !== "done" || !row.paragraphs.some((p) => p.id === paragraphId)) return false;
    await tx
      .update(s.translations)
      .set({ paragraphs: row.paragraphs.map((p) => (p.id === paragraphId ? { ...p, text, edited: true } : p)) })
      .where(eq(s.translations.id, translationId));
    return true;
  });
}

/** Mark or unmark one paragraph as translated badly. */
export async function flagParagraph(db: Database, translationId: string, paragraphId: number, flagged: boolean) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select 1 from translations where id = ${translationId} for update`);
    const [row] = await tx.select().from(s.translations).where(eq(s.translations.id, translationId));
    if (row?.status !== "done" || !row.paragraphs.some((p) => p.id === paragraphId)) return false;
    const rest = row.flagged.filter((id) => id !== paragraphId);
    await tx
      .update(s.translations)
      .set({ flagged: flagged ? [...rest, paragraphId].sort((a, b) => a - b) : rest })
      .where(eq(s.translations.id, translationId));
    return true;
  });
}

/**
 * Translate the flagged paragraphs again. They are taken out of the saved text and the translation is
 * queued, so the worker redoes only the parts they belong to. Returns null when nothing is flagged.
 */
export async function requeueFlagged(db: Database, translationId: string): Promise<number | null> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select 1 from translations where id = ${translationId} for update`);
    const [row] = await tx.select().from(s.translations).where(eq(s.translations.id, translationId));
    if (row?.status !== "done" || row.flagged.length === 0) return null;
    const flagged = new Set(row.flagged);
    await tx
      .update(s.translations)
      .set({
        status: "queued",
        errorCode: null,
        finishedAt: null,
        flagged: [],
        retry: row.paragraphs.filter((p) => flagged.has(p.id)).map((p) => ({ id: p.id, text: p.text })),
        paragraphs: row.paragraphs.filter((p) => !flagged.has(p.id)),
      })
      .where(eq(s.translations.id, translationId));
    return flagged.size;
  });
}

// ---- Reading log ---------------------------------------------------------------

const localDay = (d = new Date()) => d.toLocaleDateString("en-CA");

/** Note that a chapter was read to the end today. Counts once per chapter per day. */
export async function logReading(db: Database, chapterId: string): Promise<void> {
  const [row] = await db
    .select({ paragraphs: s.translations.paragraphs })
    .from(s.translations)
    .where(and(eq(s.translations.chapterId, chapterId), eq(s.translations.status, "done")))
    .orderBy(desc(s.translations.version))
    .limit(1);
  if (!row) return;
  const words = row.paragraphs.reduce((n, p) => n + (p.text.trim().split(/\s+/).filter(Boolean).length || 0), 0);
  await db.insert(s.readingLog).values({ chapterId, day: localDay(), words }).onConflictDoNothing();
}

export type ReadingStats = { today: { words: number; chapters: number }; week: { words: number; chapters: number }; total: { words: number; chapters: number }; streak: number };

/** Words and chapters read today, this week and in all, and the days in a row up to today. */
export async function readingStats(db: Database): Promise<ReadingStats> {
  const rows = await db.select({ day: s.readingLog.day, words: s.readingLog.words }).from(s.readingLog);
  const sum = (list: typeof rows) => ({ words: list.reduce((n, r) => n + r.words, 0), chapters: list.length });
  const now = new Date();
  const days = (n: number) => localDay(new Date(now.getTime() - n * 86_400_000));
  const today = days(0);
  const weekStart = days(6);
  const read = new Set(rows.map((r) => r.day));
  // The streak keeps going if you have not read yet today but did yesterday.
  let streak = 0;
  for (let i = read.has(today) ? 0 : 1; read.has(days(i)); i++) streak++;
  return {
    today: sum(rows.filter((r) => r.day === today)),
    week: sum(rows.filter((r) => r.day >= weekStart)),
    total: sum(rows),
    streak,
  };
}

// ---- Batches -------------------------------------------------------------------

export async function createBatch(
  db: Database,
  input: { novelId: string; quality: Quality; urls?: string[]; startUrl?: string; count?: number },
) {
  const [row] = await db
    .insert(s.batches)
    .values({
      novelId: input.novelId,
      quality: input.quality,
      urls: input.urls ?? [],
      startUrl: input.startUrl ?? null,
      total: input.urls ? input.urls.length : (input.count ?? 0),
    })
    .returning();
  return row;
}

export async function getBatch(db: Database, id: string) {
  const [row] = await db.select().from(s.batches).where(eq(s.batches.id, id));
  return row ?? null;
}

export async function updateBatch(db: Database, id: string, changes: Partial<Pick<s.Batch, "status" | "added" | "message" | "total">>) {
  await db.update(s.batches).set(changes).where(eq(s.batches.id, id));
}

/** The newest batch of a novel that is still working or ended within the last hour, to show how it is going. */
export async function latestBatch(db: Database, novelId: string) {
  const [row] = await db
    .select()
    .from(s.batches)
    .where(
      and(
        eq(s.batches.novelId, novelId),
        or(inArray(s.batches.status, ["queued", "running"]), sql`${s.batches.createdAt} > now() - interval '1 hour'`),
      ),
    )
    .orderBy(desc(s.batches.createdAt))
    .limit(1);
  return row ?? null;
}

/** Batches still marked as running when the worker starts were cut off. */
export async function failInterruptedBatches(db: Database) {
  await db
    .update(s.batches)
    .set({ status: "failed", message: "The worker was stopped. The chapters added so far are kept." })
    .where(inArray(s.batches.status, ["running"]));
}

// ---- Vocabulary ----------------------------------------------------------------

export async function listVocab(db: Database) {
  return db.select().from(s.vocab).orderBy(desc(s.vocab.createdAt));
}

export async function vocabWords(db: Database, words: string[]): Promise<Set<string>> {
  if (words.length === 0) return new Set();
  const rows = await db.select({ word: s.vocab.word }).from(s.vocab).where(inArray(s.vocab.word, words));
  return new Set(rows.map((r) => r.word));
}

/** Save a word. A word saved before is left as it is. */
export async function addVocab(
  db: Database,
  input: { word: string; pinyin: string; meaning: string; exampleZh?: string | null; exampleEn?: string | null; novelId?: string | null; chapterId?: string | null },
) {
  const [row] = await db
    .insert(s.vocab)
    .values({
      word: input.word,
      pinyin: input.pinyin,
      meaning: input.meaning,
      exampleZh: input.exampleZh ?? null,
      exampleEn: input.exampleEn ?? null,
      novelId: input.novelId ?? null,
      chapterId: input.chapterId ?? null,
    })
    .onConflictDoNothing()
    .returning();
  if (row) return { word: row, existing: false };
  const [old] = await db.select().from(s.vocab).where(eq(s.vocab.word, input.word));
  return { word: old, existing: true };
}

export async function deleteVocab(db: Database, id: string) {
  const rows = await db.delete(s.vocab).where(eq(s.vocab.id, id)).returning({ id: s.vocab.id });
  return rows.length > 0;
}

export type Grade = "again" | "good" | "easy";

/** The next review: "again" is back in ten minutes; "good" and "easy" push it days out and further each time. */
export function nextReview(card: { reps: number; ease: number; intervalDays: number }, grade: Grade, now = new Date()) {
  if (grade === "again") {
    return { reps: 0, ease: Math.max(1.3, card.ease - 0.2), intervalDays: 0, dueAt: new Date(now.getTime() + 10 * 60_000) };
  }
  const ease = grade === "easy" ? card.ease + 0.15 : card.ease;
  const days =
    card.reps === 0 ? (grade === "easy" ? 3 : 1) : card.reps === 1 ? (grade === "easy" ? 6 : 3) : Math.round(card.intervalDays * ease * (grade === "easy" ? 1.3 : 1));
  return { reps: card.reps + 1, ease, intervalDays: days, dueAt: new Date(now.getTime() + days * 86_400_000) };
}

export async function reviewVocab(db: Database, id: string, grade: Grade): Promise<boolean> {
  const [card] = await db.select().from(s.vocab).where(eq(s.vocab.id, id));
  if (!card) return false;
  const next = nextReview({ reps: card.reps, ease: card.ease, intervalDays: card.intervalDays }, grade);
  await db.update(s.vocab).set(next).where(eq(s.vocab.id, id));
  return true;
}

// ---- Bookmarks -----------------------------------------------------------------

export async function listChapterBookmarks(db: Database, chapterId: string) {
  return db
    .select({ id: s.bookmarks.id, paragraphId: s.bookmarks.paragraphId, note: s.bookmarks.note })
    .from(s.bookmarks)
    .where(eq(s.bookmarks.chapterId, chapterId));
}

/** Every bookmark, newest first, with the novel and chapter it belongs to. */
export async function listAllBookmarks(db: Database) {
  return db
    .select({
      id: s.bookmarks.id,
      paragraphId: s.bookmarks.paragraphId,
      excerpt: s.bookmarks.excerpt,
      note: s.bookmarks.note,
      createdAt: s.bookmarks.createdAt,
      chapterId: s.chapters.id,
      position: s.chapters.position,
      novelId: s.novels.id,
      novelTitle: s.novels.title,
    })
    .from(s.bookmarks)
    .innerJoin(s.chapters, eq(s.chapters.id, s.bookmarks.chapterId))
    .innerJoin(s.novels, eq(s.novels.id, s.chapters.novelId))
    .orderBy(desc(s.bookmarks.createdAt));
}

/** Bookmark a paragraph. One already there is left as it is. Returns null when the chapter is gone. */
export async function addBookmark(db: Database, input: { chapterId: string; paragraphId: number; excerpt: string }) {
  const [chapter] = await db.select({ id: s.chapters.id }).from(s.chapters).where(eq(s.chapters.id, input.chapterId));
  if (!chapter) return null;
  await db.insert(s.bookmarks).values(input).onConflictDoNothing();
  const [row] = await db
    .select({ id: s.bookmarks.id, note: s.bookmarks.note })
    .from(s.bookmarks)
    .where(and(eq(s.bookmarks.chapterId, input.chapterId), eq(s.bookmarks.paragraphId, input.paragraphId)));
  return row;
}

export async function setBookmarkNote(db: Database, id: string, note: string): Promise<boolean> {
  const rows = await db.update(s.bookmarks).set({ note }).where(eq(s.bookmarks.id, id)).returning({ id: s.bookmarks.id });
  return rows.length > 0;
}

export async function deleteBookmark(db: Database, id: string): Promise<boolean> {
  const rows = await db.delete(s.bookmarks).where(eq(s.bookmarks.id, id)).returning({ id: s.bookmarks.id });
  return rows.length > 0;
}

// ---- Search ----------------------------------------------------------------------

export type SearchHit = {
  chapterId: string;
  position: number;
  novelId: string;
  novelTitle: string;
  paragraphId: number;
  lang: "en" | "zh";
  text: string;
};

/** A word the reader typed, made safe to use inside a LIKE pattern. */
const likePattern = (query: string) => `%${query.replace(/[\\%_]/g, "\\$&")}%`;

/**
 * Paragraphs that contain the text, in the English of each chapter's latest finished translation or in its
 * Chinese. Chapters in reading order, at most `limit` paragraphs.
 */
export async function searchParagraphs(db: Database, query: string, opts: { novelId?: string; limit?: number } = {}): Promise<SearchHit[]> {
  const pattern = likePattern(query);
  const limit = opts.limit ?? 60;
  const novelFilter = opts.novelId ? sql`and c.novel_id = ${opts.novelId}` : sql``;
  const rows = await db.execute<{
    chapter_id: string;
    position: string;
    novel_id: string;
    novel_title: string;
    paragraph_id: number;
    lang: "en" | "zh";
    text: string;
  }>(sql`
    select * from (
      select c.id as chapter_id, c.position, n.id as novel_id, n.title as novel_title,
             (p->>'id')::int as paragraph_id, 'en' as lang, p->>'text' as text
      from translations t
      join chapters c on c.id = t.chapter_id
      join novels n on n.id = c.novel_id
      cross join lateral jsonb_array_elements(t.paragraphs) p
      where t.status = 'done'
        and t.version = (select max(version) from translations where chapter_id = t.chapter_id)
        and p->>'text' ilike ${pattern} ${novelFilter}
      union all
      select c.id, c.position, n.id, n.title, (p->>'id')::int, 'zh', p->>'text'
      from chapters c
      join novels n on n.id = c.novel_id
      cross join lateral jsonb_array_elements(c.raw_paragraphs) p
      where p->>'text' ilike ${pattern} ${novelFilter}
    ) found
    order by novel_title, position, paragraph_id, lang
    limit ${limit}
  `);
  return [...rows].map((r) => ({
    chapterId: r.chapter_id,
    position: Number(r.position),
    novelId: r.novel_id,
    novelTitle: r.novel_title,
    paragraphId: r.paragraph_id,
    lang: r.lang,
    text: r.text,
  }));
}

// ---- Imported books ----------------------------------------------------------------

export type ImportedChapter = { title: string; paragraphs: string[] };

/**
 * Add the chapters of an imported book to a novel, in order. In a book read as it is (English), each chapter is
 * saved already finished. Otherwise the first `translateFirst` chapters are queued for translation and the
 * rest wait, with no translation, until the reader asks for them. Returns the translations to queue.
 */
export async function addImportedChapters(
  db: Database,
  input: { novelId: string; chapters: ImportedChapter[]; translateFirst: number },
): Promise<{ added: number; queue: string[] } | null> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select 1 from novels where id = ${input.novelId} for update`);
    const [novel] = await tx.select({ asIs: s.novels.asIs }).from(s.novels).where(eq(s.novels.id, input.novelId));
    if (!novel) return null;
    const [{ next }] = await tx
      .select({ next: sql<string>`coalesce(floor(max(${s.chapters.position})), 0) + 1` })
      .from(s.chapters)
      .where(eq(s.chapters.novelId, input.novelId));
    const start = Number(next);
    const prepared = input.chapters.map((c, i) => {
      const paragraphs: Para[] = c.paragraphs.map((text, id) => ({ id: id + 1, text }));
      return { paragraphs, title: cleanChapterTitle(c.title), position: String(start + i) };
    });
    // All chapters in one statement, and all translations in another: one trip to the database each.
    const rows = await tx
      .insert(s.chapters)
      .values(
        prepared.map((c) => ({
          novelId: input.novelId,
          position: c.position,
          rawTitle: c.title,
          rawParagraphs: c.paragraphs,
          rawHash: hashParagraphs(c.paragraphs),
        })),
      )
      .returning({ id: s.chapters.id, position: s.chapters.position });
    // Back in the order they were given.
    const idAt = new Map(rows.map((r) => [Number(r.position), r.id]));
    const queue: string[] = [];
    if (novel.asIs) {
      await tx.insert(s.translations).values(
        prepared.map((c, i) => ({
          chapterId: idAt.get(start + i)!,
          status: "done" as const,
          model: "imported",
          title: c.title,
          paragraphs: c.paragraphs.map((p) => ({ ...p, edited: false })),
          finishedAt: new Date(),
        })),
      );
    } else if (input.translateFirst > 0) {
      const queued = await tx
        .insert(s.translations)
        .values(prepared.slice(0, input.translateFirst).map((_, i) => ({ chapterId: idAt.get(start + i)!, status: "queued" as const })))
        .returning({ id: s.translations.id });
      queue.push(...queued.map((t) => t.id));
    }
    return { added: input.chapters.length, queue };
  });
}

/** Start translating a chapter that has no translation yet. Null when it has one or does not exist. */
export async function startTranslation(db: Database, chapterId: string, quality: Quality = "standard"): Promise<string | null> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select 1 from chapters where id = ${chapterId} for update`);
    const [chapter] = await tx.select({ id: s.chapters.id }).from(s.chapters).where(eq(s.chapters.id, chapterId));
    if (!chapter || (await latestTranslations(tx, [chapterId])).has(chapterId)) return null;
    const [t] = await tx.insert(s.translations).values({ chapterId, quality, status: "queued" }).returning({ id: s.translations.id });
    return t.id;
  });
}

/** Start translating the next `count` chapters of a novel that have none yet, in reading order. */
export async function startNextTranslations(db: Database, novelId: string, count: number): Promise<string[]> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select 1 from novels where id = ${novelId} for update`);
    const rows = await tx
      .select({ id: s.chapters.id })
      .from(s.chapters)
      .where(and(eq(s.chapters.novelId, novelId), sql`not exists (select 1 from translations t where t.chapter_id = ${s.chapters.id})`))
      .orderBy(asc(s.chapters.position))
      .limit(count);
    if (rows.length === 0) return [];
    const made = await tx
      .insert(s.translations)
      .values(rows.map((row) => ({ chapterId: row.id, status: "queued" as const })))
      .returning({ id: s.translations.id });
    return made.map((t) => t.id);
  });
}
