import "server-only";
import { openConfiguredDb, type Db, type DbHandle } from "./client";

export type { Db } from "./client";

const globalForDb = globalThis as unknown as { __myzflowDb?: Promise<DbHandle> };

/**
 * Process-wide database handle. Kept on globalThis so dev-server hot reloads
 * reuse one connection instead of opening a new one per edit.
 * Local PGlite databases are migrated automatically on first use.
 */
export async function getDb(): Promise<Db> {
  globalForDb.__myzflowDb ??= openConfiguredDb().catch((err) => {
    globalForDb.__myzflowDb = undefined;
    throw err;
  });
  return (await globalForDb.__myzflowDb).db;
}
