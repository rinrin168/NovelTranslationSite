// Server-only helpers: database, queue and today's request counts.
import "server-only";
import { PgBoss } from "pg-boss";
import { createDb, requestsSince, type Db } from "@nt/db";
import { BATCH_QUEUE, pacificDay, TRANSLATE_QUEUE, WORKER_INSTANCE, type BatchJob, type TranslateJob } from "@nt/shared";

const globals = globalThis as unknown as { __db?: Db; __boss?: Promise<PgBoss> };

/** One small connection pool per server instance. */
export function db(): Db {
  globals.__db ??= createDb(process.env.DATABASE_URL, { max: 3 });
  return globals.__db;
}

/**
 * pg-boss, used only to send jobs. The worker owns the queue's maintenance, so the
 * website starts it without supervision, scheduling or migrations.
 */
function boss(): Promise<PgBoss> {
  globals.__boss ??= (async () => {
    const b = new PgBoss({
      connectionString: process.env.DATABASE_URL,
      max: 2,
      supervise: false,
      schedule: false,
      migrate: false,
      registerInstance: false,
    });
    b.on("error", (e) => console.error("Queue error:", e.message));
    await b.start();
    return b;
  })().catch((e) => {
    globals.__boss = undefined;
    throw e;
  });
  return globals.__boss;
}

/** Queue a translation for the worker. The same translation is never queued twice at once. */
export async function queueTranslation(translationId: string) {
  const b = await boss();
  await b.send(TRANSLATE_QUEUE, { translationId } satisfies TranslateJob, { singletonKey: translationId });
}

/** Queue a batch of links for the worker to fetch. */
export async function queueBatch(batchId: string) {
  const b = await boss();
  await b.send(BATCH_QUEUE, { batchId } satisfies BatchJob, { singletonKey: batchId });
}

let workerCheck: { at: number; online: boolean } | null = null;

/** Is the worker running? Read from its pg-boss heartbeat, at most every 10 seconds. */
export async function workerOnline(): Promise<boolean> {
  if (workerCheck && Date.now() - workerCheck.at < 10_000) return workerCheck.online;
  let online = false;
  try {
    const instances = await (await boss()).getInstances();
    online = instances.some((i) => i.name === WORKER_INSTANCE && i.live && !i.stoppedOn);
  } catch (e) {
    // If the queue cannot be read, say nothing rather than a wrong warning.
    console.error("Could not check the worker:", (e as Error).message);
    online = true;
  }
  workerCheck = { at: Date.now(), online };
  return online;
}

export function models() {
  return {
    standard: {
      name: process.env.MODEL_STANDARD || "gemini-3.5-flash-lite",
      perDay: Number(process.env.REQUESTS_PER_DAY_STANDARD) || 450,
    },
    high: {
      name: process.env.MODEL_HIGH || "gemini-3.8-flash",
      perDay: Number(process.env.REQUESTS_PER_DAY_HIGH) || 18,
    },
  };
}

/** Requests used today for each quality, and when Google's day resets. */
export async function usageToday() {
  const { start, reset } = pacificDay();
  const m = models();
  const [standard, high] = await Promise.all([
    requestsSince(db(), m.standard.name, start),
    requestsSince(db(), m.high.name, start),
  ]);
  return {
    resetAt: reset.toISOString(),
    standard: { used: standard, limit: m.standard.perDay },
    high: { used: high, limit: m.high.perDay },
  };
}
