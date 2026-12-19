// A copy of everything, kept outside Supabase. Rows travel as JSON made and read by Postgres
// itself, so every column is included, also ones added later.
import { sql } from "drizzle-orm";
import type { Database } from "./queries.ts";

/** In an order that can be put back: a row's parent always comes first. */
const TABLES = ["settings", "novels", "novel_covers", "chapters", "translations", "glossary_terms", "lore_history", "characters", "reading_log", "vocab", "bookmarks", "usage_events"] as const;
type Table = (typeof TABLES)[number];

export type Backup = { version: 1; createdAt: string; tables: Record<Table, Record<string, unknown>[]> };

async function rows(db: Database, query: ReturnType<typeof sql>): Promise<Record<string, unknown>[]> {
  const result = (await db.execute(query)) as unknown;
  return (Array.isArray(result) ? result : (result as { rows: unknown[] }).rows) as Record<string, unknown>[];
}

export async function exportAll(db: Database): Promise<Backup> {
  // One transaction at one moment, so a chapter added meanwhile can't be half included.
  return db.transaction(
    async (tx) => {
      const tables = {} as Backup["tables"];
      for (const table of TABLES) {
        const [row] = await rows(tx, sql`select coalesce(json_agg(t), '[]')::text as data from ${sql.identifier(table)} t`);
        tables[table] = JSON.parse(row.data as string);
      }
      return { version: 1 as const, createdAt: new Date().toISOString(), tables };
    },
    { isolationLevel: "repeatable read" },
  );
}

/** Put a backup into an empty database. Nothing is changed if any part fails. */
export async function restoreAll(db: Database, backup: Backup): Promise<void> {
  if (backup?.version !== 1) throw new Error("This isn't a backup this version can read.");
  await db.transaction(async (tx) => {
    const [{ n }] = await rows(tx, sql`select count(*)::int as n from novels`);
    if (n !== 0) throw new Error("The database already has novels. Restore only into an empty one, so nothing is overwritten.");
    await tx.execute(sql`delete from settings`);
    for (const table of TABLES) {
      let data = backup.tables[table] ?? [];
      // Novels and chapters point at each other, so the reading place is filled in afterwards.
      if (table === "novels") data = data.map((r) => ({ ...r, last_read_chapter_id: null }));
      if (data.length === 0) continue;
      const name = sql.identifier(table);
      await tx.execute(
        sql`insert into ${name} overriding system value select * from json_populate_recordset(null::${name}, ${JSON.stringify(data)}::text::json)`,
      );
    }
    for (const novel of backup.tables.novels) {
      if (!novel.last_read_chapter_id) continue;
      await tx.execute(sql`update novels set last_read_chapter_id = ${novel.last_read_chapter_id} where id = ${novel.id}`);
    }
    // New usage rows must be numbered after the restored ones.
    await tx.execute(
      sql`select setval(pg_get_serial_sequence('usage_events', 'id'), coalesce((select max(id) from usage_events), 0) + 1, false)`,
    );
  });
}
