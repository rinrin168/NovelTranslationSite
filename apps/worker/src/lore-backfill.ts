// Reads chapters that are already translated and adds what they teach to the lore wiki.
// Run from the main folder: `pnpm lore` for every novel, or `pnpm lore <novel id>` for one.
// Each chapter uses one request from the day's free allowance. Stop it any time with Ctrl+C.
import { createDb, listChapters, listNovels, requestsSince, usageEvents } from "@nt/db";
import { DailyLimitError, geminiProvider } from "@nt/translate";
import { pacificDay } from "@nt/shared";
import { loadConfig } from "./config.ts";
import { updateWiki } from "./lore.ts";

const config = loadConfig();
if (!config.databaseUrl) stop("DATABASE_URL is missing. Check your .env file.");
if (!config.geminiKey) stop("GEMINI_API_KEY is missing. Check your .env file.");

const db = createDb(config.databaseUrl!, { max: 2 });
const model = config.models.standard;
let last = 0;
const provider = geminiProvider(config.geminiKey, {
  async beforeRequest(name) {
    const { start, reset } = pacificDay();
    if ((await requestsSince(db, name, start)) >= model.perDay) throw new DailyLimitError(reset);
    const wait = model.waitSeconds - (Date.now() - last) / 1000;
    if (last > 0 && wait > 0) await new Promise((r) => setTimeout(r, wait * 1000));
    last = Date.now();
  },
  async afterRequest(name, usage) {
    await db.insert(usageEvents).values({ model: name, inputTokens: usage.inputTokens, cachedTokens: usage.cachedTokens, outputTokens: usage.outputTokens, costUsd: "0" });
  },
  log: (m) => console.log(m),
  baseUrl: process.env.GEMINI_BASE_URL,
});

const only = process.argv[2];
const novels = (await listNovels(db)).filter((n) => !only || n.id === only);
if (novels.length === 0) stop(only ? "No novel has that id." : "There are no novels yet.");

let added = 0;
let updated = 0;
try {
  for (const novel of novels) {
    const chapters = (await listChapters(db, novel.id)).filter((c) => c.translation?.status === "done");
    console.log(`${novel.title}: ${chapters.length} translated chapter(s)`);
    for (const c of chapters) {
      const t = c.translation!;
      try {
        const r = await updateWiki({
          db,
          provider,
          model: model.name,
          novel: { id: novel.id, sourceLang: novel.sourceLang },
          rawTitle: c.rawTitle,
          raw: c.rawParagraphs.map((p) => p.text),
          title: t.title,
          english: t.paragraphs.map((p) => p.text),
          position: c.position,
        });
        added += r.added;
        updated += r.updated;
        console.log(`  Chapter ${c.position}: ${r.added} added, ${r.updated} updated`);
      } catch (e) {
        if (e instanceof DailyLimitError) throw e;
        console.log(`  Chapter ${c.position}: skipped (${(e as Error).message})`);
      }
    }
  }
  console.log(`Done. ${added} added, ${updated} updated.`);
} catch (e) {
  if (e instanceof DailyLimitError) console.log(`Stopped: today's free requests are used up. ${added} added, ${updated} updated so far. Run it again tomorrow.`);
  else throw e;
} finally {
  process.exit(0);
}

function stop(message: string): never {
  console.error(`Stopped: ${message}`);
  process.exit(1);
}
