import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/** Any Drizzle Postgres database or transaction bound to MyzFlow's schema. */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface DbHandle {
  db: Db;
  close: () => Promise<void>;
}

const migrationsFolder = path.join(process.cwd(), "drizzle");

/**
 * Embedded Postgres (PGlite). Used for local development (persisted to a
 * folder) and for tests (in memory when `dataDir` is omitted).
 */
export async function createPgliteDb(dataDir?: string, { migrate = true } = {}): Promise<DbHandle> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  if (dataDir) {
    const { mkdirSync } = await import("node:fs");
    mkdirSync(dataDir, { recursive: true });
  }
  const client = dataDir ? new PGlite(dataDir) : new PGlite();
  const db = drizzle(client, { schema });
  if (migrate) {
    const { migrate: runMigrations } = await import("drizzle-orm/pglite/migrator");
    await runMigrations(db, { migrationsFolder });
  }
  return { db: db as unknown as Db, close: () => client.close() };
}

/** A real Postgres server (Neon, Supabase, RDS, Docker…) via DATABASE_URL. */
export async function createPostgresDb(url: string, { migrate = false } = {}): Promise<DbHandle> {
  const { Pool } = await import("pg");
  const { drizzle } = await import("drizzle-orm/node-postgres");
  const pool = new Pool({ connectionString: url, max: Number(process.env.DATABASE_POOL_MAX ?? 5) });
  const db = drizzle(pool, { schema });
  if (migrate) {
    const { migrate: runMigrations } = await import("drizzle-orm/node-postgres/migrator");
    await runMigrations(db, { migrationsFolder });
  }
  return { db: db as unknown as Db, close: () => pool.end() };
}

export function pgliteDataDir() {
  return process.env.PGLITE_DIR || path.join(process.cwd(), ".data", "pglite");
}

/** Opens the database configured by the environment. */
export function openConfiguredDb(opts: { migrate?: boolean } = {}) {
  // Migrations prefer a direct (unpooled) connection when the host provides one (e.g. Neon on Vercel).
  const url = (opts.migrate && process.env.DATABASE_URL_UNPOOLED) || process.env.DATABASE_URL;
  if (url) return createPostgresDb(url, opts);
  if (process.env.VERCEL) {
    // PGlite writes to local disk, which serverless hosts throw away: refuse instead of losing data.
    throw new Error("DATABASE_URL belum diatur. Hubungkan database Postgres (mis. Neon) di pengaturan Vercel.");
  }
  return createPgliteDb(pgliteDataDir(), { migrate: opts.migrate ?? true });
}
