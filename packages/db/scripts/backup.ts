// Save a backup now. Run from the main folder: pnpm backup
// With --check it also restores the file into a throwaway database in memory and compares.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { createDb } from "../src/index.ts";
import { exportAll, restoreAll } from "../src/backup.ts";
import { readBackup, writeBackup } from "../src/backup-file.ts";
import * as schema from "../src/schema.ts";
import type { Database } from "../src/queries.ts";

const db = createDb();
try {
  const { file, backup } = await writeBackup(db);
  const counts = (tables: typeof backup.tables) =>
    Object.entries(tables).map(([name, rows]) => `${rows.length} ${name}`).join(", ");
  console.log(`Saved ${file}\n${counts(backup.tables)}`);

  if (process.argv.includes("--check")) {
    const sqlDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "sql");
    const trial = new PGlite();
    for (const f of fs.readdirSync(sqlDir).sort()) await trial.exec(fs.readFileSync(path.join(sqlDir, f), "utf8"));
    const copy = drizzle(trial, { schema }) as unknown as Database;
    await restoreAll(copy, readBackup(file));
    const restored = (await exportAll(copy)).tables;
    const sorted = (tables: typeof backup.tables) =>
      JSON.stringify(Object.values(tables).map((rows) => rows.map((r) => JSON.stringify(r)).sort()));
    if (sorted(restored) !== sorted(backup.tables)) throw new Error("The trial restore does not match the backup.");
    console.log("Trial restore into a throwaway database matched.");
    await trial.close();
  }
} finally {
  await db.$client.end();
}
