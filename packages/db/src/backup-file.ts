// Backup files on this computer. Imported only by the worker and the scripts.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import { exportAll, type Backup } from "./backup.ts";
import type { Database } from "./queries.ts";

const WEEK = 7 * 24 * 3600 * 1000;
const KEEP = 8;
const NAME = /^backup-.*\.json\.gz$/;

/** BACKUP_DIR, or the backups folder in the project. */
export const backupDir = () =>
  process.env.BACKUP_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), "../../../backups");

const saved = (dir: string) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => NAME.test(f)).sort() : []);

export async function writeBackup(db: Database, dir = backupDir()) {
  const backup = await exportAll(db);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `backup-${backup.createdAt.replace(/[:.]/g, "-")}.json.gz`);
  // Written under another name first, so a stopped computer can't leave half a backup behind.
  fs.writeFileSync(`${file}.tmp`, gzipSync(JSON.stringify(backup)));
  fs.renameSync(`${file}.tmp`, file);
  for (const old of saved(dir).slice(0, -KEEP)) fs.rmSync(path.join(dir, old));
  return { file, backup };
}

export const readBackup = (file: string): Backup => JSON.parse(gunzipSync(fs.readFileSync(file)).toString("utf8"));

/** A new backup when the newest is over a week old. Returns its path, or null. */
export async function backupIfDue(db: Database, dir = backupDir()) {
  const newest = saved(dir).at(-1);
  if (newest && Date.now() - fs.statSync(path.join(dir, newest)).mtimeMs < WEEK) return null;
  return (await writeBackup(db, dir)).file;
}
