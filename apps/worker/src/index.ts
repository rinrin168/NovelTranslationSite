// The worker: takes translation jobs from the queue and translates them, one chapter at a time.
// Run it on your own computer with `pnpm worker` from the main folder. Stop it with Ctrl+C;
// an unfinished chapter continues from its first unsaved part when you start it again.
import { PgBoss } from "pg-boss";
import { createDb, failInterruptedBatches, inArray, translations } from "@nt/db";
import { backupIfDue } from "@nt/db/backup-file";
import { BATCH_QUEUE, TRANSLATE_QUEUE, WORKER_INSTANCE, type BatchJob, type TranslateJob } from "@nt/shared";
import { geminiProvider, openAiCompatibleProvider, withFallback } from "@nt/translate";
import { processBatch } from "./batch.ts";
import { loadConfig } from "./config.ts";
import { processTranslation } from "./process.ts";

const config = loadConfig();
if (!config.databaseUrl) fail("DATABASE_URL is missing. Copy .env.example to .env in the main folder and fill it in.");
if (!config.geminiKey) fail("GEMINI_API_KEY is missing. Check your .env file.");

const time = () => new Date().toLocaleTimeString();
const log = (m: string) => console.log(`${time()}  ${m}`);

const db = createDb(config.databaseUrl, { max: 3 });
// The website checks this named instance's heartbeat to say "your computer isn't translating".
const boss = new PgBoss({ connectionString: config.databaseUrl, max: 3, schedule: false, instanceName: WORKER_INSTANCE });
boss.on("error", (e) => console.error(`${time()}  Queue error: ${e.message}`));

await boss.start();
// A missed heartbeat (worker closed mid-chapter) puts the job back in the queue.
await boss.createQueue(TRANSLATE_QUEUE, { retryLimit: 5, retryDelay: 30, heartbeatSeconds: 60, expireInSeconds: 3600 }).catch(() => {});

await boss.createQueue(BATCH_QUEUE, { retryLimit: 0, heartbeatSeconds: 120, expireInSeconds: 3 * 3600 }).catch(() => {});
await failInterruptedBatches(db);

const send = (translationId: string, startAfter?: Date) =>
  boss.send(TRANSLATE_QUEUE, { translationId } satisfies TranslateJob, {
    singletonKey: translationId,
    ...(startAfter ? { startAfter } : {}),
  });

// Requeue anything left unfinished, for example after the computer was switched off.
const unfinished = await db
  .select({ id: translations.id })
  .from(translations)
  .where(inArray(translations.status, ["queued", "fetching", "translating", "checking"]));
for (const t of unfinished) await send(t.id);
if (unfinished.length > 0) log(`Picked up ${unfinished.length} unfinished chapter(s).`);

await boss.work<TranslateJob>(
  TRANSLATE_QUEUE,
  { batchSize: 1, localConcurrency: 1, pollingIntervalSeconds: 2 },
  async ([job]) => {
    const outcome = await processTranslation(
      {
        db,
        config,
        log,
        makeProvider: (hooks) =>
          withFallback(
            geminiProvider(config.geminiKey, { ...hooks, log, baseUrl: process.env.GEMINI_BASE_URL }),
            config.fallback ? openAiCompatibleProvider({ ...config.fallback, log }) : null,
            { log },
          ),
        sendLater: async (id, at) => {
          await send(id, at);
        },
      },
      job.data.translationId,
      job.signal,
    );
    log(`Chapter ${outcome}.`);
  },
);

// Adding chapters from links: fetched here, one at a time, then queued for translation.
await boss.work<BatchJob>(BATCH_QUEUE, { batchSize: 1, localConcurrency: 1, pollingIntervalSeconds: 2 }, async ([job]) => {
  await processBatch(
    {
      db,
      log,
      blocked: (process.env.BLOCKED_SITES ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean),
      queueTranslation: async (id) => {
        await send(id);
      },
    },
    job.data.batchId,
    job.signal,
  );
  log("Batch finished.");
});

log(`Worker started. Standard: ${config.models.standard.name}, high: ${config.models.high.name}. Waiting for chapters.`);

// A weekly copy of everything on this computer, checked at start and every six hours.
const backUp = () =>
  backupIfDue(db)
    .then((file) => file && log(`Weekly backup saved: ${file}`))
    .catch((e: Error) => console.error(`${time()}  Backup failed: ${e.message}`));
void backUp();
setInterval(backUp, 6 * 3600 * 1000);

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    if (stopping) process.exit(1);
    stopping = true;
    log("Stopping. Unfinished chapters continue next time.");
    await boss.stop({ graceful: true, timeout: 10_000 }).catch(() => {});
    process.exit(0);
  });
}

function fail(message: string): never {
  console.error(`Stopped: ${message}`);
  process.exit(1);
}
