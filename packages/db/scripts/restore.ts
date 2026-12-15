// Put a backup into an empty database. Run from the main folder:
//   pnpm db:migrate        (creates the tables)
//   pnpm restore <file>
import path from "node:path";
import { createDb } from "../src/index.ts";
import { restoreAll } from "../src/backup.ts";
import { readBackup } from "../src/backup-file.ts";

const file = process.argv[2];
if (!file) {
  console.error("Name the backup file: pnpm restore backups/backup-….json.gz");
  process.exit(1);
}

const db = createDb();
try {
  // Paths are typed from the main folder, not from this package.
  await restoreAll(db, readBackup(path.resolve(process.env.INIT_CWD ?? process.cwd(), file)));
  console.log("Restored.");
} finally {
  await db.$client.end();
}
