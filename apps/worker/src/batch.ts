// Adds many chapters from links, one after another, and queues each for translation.
// Each page is fetched politely (a pause between pages) and by the same rules as a single link:
// robots.txt is honoured and blocked sites are left alone.
import { addPastedChapter, getBatch, getNovel, updateBatch, type Database } from "@nt/db";
import { FetchError, fetchChapter } from "@nt/extract";
import { chineseShare, LIMITS, numberParagraphs } from "@nt/shared";

export type BatchDeps = {
  db: Database;
  /** Queue the translation of a chapter that was just added. */
  queueTranslation: (translationId: string) => Promise<void>;
  blocked?: string[];
  pauseSeconds?: number;
  sleep?: (seconds: number) => Promise<void>;
  fetchChapter?: typeof fetchChapter;
  log?: (message: string) => void;
};

const realSleep = (s: number) => new Promise<void>((r) => setTimeout(r, s * 1000));

export async function processBatch(deps: BatchDeps, batchId: string, signal?: AbortSignal): Promise<void> {
  const { db } = deps;
  const log = deps.log ?? (() => {});
  const sleep = deps.sleep ?? realSleep;
  const get = deps.fetchChapter ?? fetchChapter;
  const batch = await getBatch(db, batchId);
  if (!batch || batch.status === "done" || batch.status === "failed") return;
  const novel = await getNovel(db, batch.novelId);
  if (!novel) return;

  await updateBatch(db, batchId, { status: "running", message: null });
  let added = batch.added;
  let nextUrl: string | null = batch.startUrl;
  const list = [...batch.urls];

  try {
    for (let i = 0; i < batch.total; i++) {
      signal?.throwIfAborted();
      const url = list.length > 0 ? list[i] : nextUrl;
      if (!url) {
        await updateBatch(db, batchId, { status: "done", message: `Stopped after ${added}: there is no next chapter link.`, total: added });
        return;
      }
      if (i > 0) await sleep(deps.pauseSeconds ?? 2.5);
      let page;
      try {
        page = await get(url, { blocked: deps.blocked });
      } catch (e) {
        if (!(e instanceof FetchError)) throw e;
        // A list carries on past one bad link; following links cannot, as it no longer knows where to go.
        if (list.length > 0) {
          log(`Skipped ${url}: ${e.message}`);
          continue;
        }
        await updateBatch(db, batchId, { status: added > 0 ? "done" : "failed", message: `Stopped after ${added}: ${e.message}`, total: added || batch.total });
        return;
      }
      const paragraphs = numberParagraphs(page.paragraphs);
      const all = paragraphs.map((p) => p.text).join("");
      if (paragraphs.length === 0 || all.length > LIMITS.maxChapterChars || chineseShare(all) < 0.5) {
        log(`Skipped ${url}: not a usable chapter`);
        nextUrl = page.nextUrl;
        continue;
      }
      const ids = await addPastedChapter(db, {
        novelId: novel.id,
        title: page.title,
        paragraphs,
        quality: batch.quality,
        sourceUrl: page.url,
        nextUrl: page.nextUrl,
      });
      if (!ids.existing) await deps.queueTranslation(ids.translationId).catch((e) => log(`Could not queue: ${e.message}`));
      added++;
      nextUrl = page.nextUrl;
      await updateBatch(db, batchId, { added });
      log(`Added ${added} of ${batch.total}`);
    }
    await updateBatch(db, batchId, { status: "done", added, message: null });
  } catch (e) {
    if (signal?.aborted) throw e;
    await updateBatch(db, batchId, { status: "failed", message: `Stopped after ${added}: ${(e as Error).message}` });
  }
}
