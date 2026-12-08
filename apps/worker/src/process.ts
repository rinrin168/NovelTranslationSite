// One translation job: load the chapter, translate the unsaved parts, save after each part.
// Safe to run twice for the same translation: finished parts are skipped, so a restart
// never repeats work or duplicates paragraphs.
import {
  addSuggestedTerms,
  eq,
  getChapter,
  getNovel,
  getTranslation,
  listGlossary,
  requestsSince,
  translations,
  usageEvents,
  type Database,
  type Warning,
} from "@nt/db";
import { LIMITS, pacificDay, type TranslatedPara } from "@nt/shared";
import {
  DailyLimitError,
  StopError,
  TITLE_ID,
  translateChapter,
  type Provider,
  type Usage,
} from "@nt/translate";
import type { Config } from "./config.ts";

export type Deps = {
  db: Database;
  config: Config;
  /** Builds the AI provider with the request hooks (daily count, waits, usage log). */
  makeProvider: (hooks: {
    beforeRequest: (model: string) => Promise<void>;
    afterRequest: (model: string, usage: Usage) => Promise<void>;
  }) => Provider;
  /** Queue the same translation again after a moment (the daily reset). */
  sendLater: (translationId: string, at: Date) => Promise<void>;
  sleep?: (seconds: number) => Promise<void>;
  log?: (message: string) => void;
  now?: () => Date;
};

export type Outcome = "done" | "skipped" | "needs_text" | "waiting" | "failed";

const realSleep = (s: number) => new Promise<void>((r) => setTimeout(r, s * 1000));

export async function processTranslation(deps: Deps, translationId: string, signal?: AbortSignal): Promise<Outcome> {
  const { db, config } = deps;
  const log = (m: string) => deps.log?.(`[${translationId.slice(0, 8)}] ${m}`);
  const now = deps.now ?? (() => new Date());
  const sleep = deps.sleep ?? realSleep;

  const translation = await getTranslation(db, translationId);
  if (!translation || translation.status === "done" || translation.status === "needs_text") return "skipped";
  const chapter = await getChapter(db, translation.chapterId);
  const novel = chapter ? await getNovel(db, chapter.novelId) : null;
  if (!chapter || !novel) return "skipped";

  const update = (values: Partial<typeof translations.$inferInsert>) =>
    db.update(translations).set(values).where(eq(translations.id, translationId));

  if (chapter.rawParagraphs.length === 0) {
    // Fetching from links comes in phase 3; with no text the reader must paste it.
    await update({ status: "needs_text", errorCode: "unreadable_page" });
    return "needs_text";
  }
  const totalChars = chapter.rawParagraphs.reduce((n, p) => n + p.text.length, 0);
  if (totalChars > LIMITS.maxChapterChars) {
    await update({ status: "failed", errorCode: "too_long" });
    return "failed";
  }

  const primary = config.primaryFor(translation.quality);
  const saved: TranslatedPara[] = [...translation.paragraphs];
  let title = translation.title;
  const warnings: Warning[] = [...translation.warnings];
  await update({ status: "translating", errorCode: null, model: translation.model ?? primary.name });

  // Pace requests and stop at the daily limit, checked before every AI call.
  const lastRequestAt = new Map<string, number>();
  const provider = deps.makeProvider({
    async beforeRequest(model) {
      const m = config.byName(model);
      const { start, reset } = pacificDay(now());
      if ((await requestsSince(db, model, start)) >= m.perDay) throw new DailyLimitError(reset);
      const last = lastRequestAt.get(model) ?? 0;
      const wait = m.waitSeconds - (now().getTime() - last) / 1000;
      if (last > 0 && wait > 0) await sleep(wait);
      lastRequestAt.set(model, now().getTime());
    },
    async afterRequest(model, usage) {
      // The free tier costs nothing; billing stays off for the Google project.
      await db.insert(usageEvents).values({
        translationId,
        model,
        inputTokens: usage.inputTokens,
        cachedTokens: usage.cachedTokens,
        outputTokens: usage.outputTokens,
        costUsd: "0",
      });
    },
  });

  try {
    await translateChapter({
      sourceLang: novel.sourceLang,
      rawTitle: chapter.rawTitle,
      raw: chapter.rawParagraphs,
      done: saved,
      doneTitle: title,
      styleNotes: novel.styleNotes,
      models: { primary: primary.name, backup: config.models.backup.name },
      provider,
      signal,
      log,
      loadGlossary: async () =>
        (await listGlossary(db, novel.id)).map((g) => ({
          source: g.sourceTerm,
          english: g.englishTerm,
          kind: g.kind,
          gender: g.gender,
          confirmed: g.confirmed,
        })),
      savePart: async (part) => {
        const have = new Set(saved.map((p) => p.id));
        for (const p of part.paragraphs) if (!have.has(p.id)) saved.push({ ...p, edited: false });
        saved.sort((a, b) => a.id - b.id);
        if (part.title) title = part.title;
        for (const w of part.warnings) warnings.push({ part: part.index + 1, message: w });
        await db.transaction(async (tx) => {
          await tx
            .update(translations)
            .set({ paragraphs: saved, title, warnings, model: part.model })
            .where(eq(translations.id, translationId));
          await addSuggestedTerms(tx, novel.id, part.newTerms);
        });
        log(`Saved part ${part.index + 1} of ${part.total}`);
      },
    });
  } catch (e) {
    if (e instanceof DailyLimitError) {
      const at = new Date((e.resetAt ?? pacificDay(now()).reset).getTime() + 60_000);
      await update({ status: "queued", errorCode: "daily_limit" });
      await deps.sendLater(translationId, at);
      log(`Daily limit reached. Continues at ${at.toISOString()}`);
      return "waiting";
    }
    if (signal?.aborted) throw e; // Worker stopping: leave it as is, it resumes on restart.
    await update({ status: "failed", errorCode: "provider_error" });
    log(`Failed: ${(e as Error).message}`);
    if (!(e instanceof StopError)) console.error(e);
    return "failed";
  }

  // Final check: every paragraph present exactly once.
  await update({ status: "checking" });
  const ids = new Set(saved.map((p) => p.id));
  const missing = chapter.rawParagraphs.filter((p) => !ids.has(p.id)).length;
  const titleMissing = chapter.rawTitle && !title;
  if (missing > 0 || titleMissing || saved.some((p) => p.id === TITLE_ID)) {
    await update({ status: "failed", errorCode: "provider_error" });
    log(`Failed the final check: ${missing} paragraphs missing`);
    return "failed";
  }
  await update({ status: "done", errorCode: null, finishedAt: now() });
  log("Done");
  return "done";
}
