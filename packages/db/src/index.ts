import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";

export * from "./schema.ts";
export * from "./queries.ts";
export { schema };
// Re-exported so apps use the same drizzle-orm copy as these queries.
export { and, asc, desc, eq, inArray, sql } from "drizzle-orm";

export type Db = ReturnType<typeof createDb>;

/**
 * Connect with DATABASE_URL. Use Supabase's session pooler (port 5432), not the
 * transaction pooler, because pg-boss shares the same database.
 */
export function createDb(url = process.env.DATABASE_URL, options: { max?: number } = {}) {
  if (!url) throw new Error("DATABASE_URL is missing. Copy .env.example to .env and fill it in.");
  // DATABASE_POOL_MAX caps connections per process (Supabase's free plan allows only a few).
  const max = Number(process.env.DATABASE_POOL_MAX) || options.max || 5;
  const client = postgres(url, { max, prepare: false, idle_timeout: 20, max_lifetime: 300, connect_timeout: 10,
    // Supabase's transaction pooler stalls when queries are sent down one connection back to back.
    max_pipeline: 1, onnotice: () => {} });
  return drizzle(client, { schema });
}
export { exportAll, restoreAll, type Backup } from "./backup.ts";
