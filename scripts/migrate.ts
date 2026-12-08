/**
 * Applies pending migrations to the configured database
 * (DATABASE_URL, or the local PGlite folder when it is not set).
 */
import "dotenv/config";
import { openConfiguredDb } from "../src/server/db/client";

async function main() {
  const target = process.env.DATABASE_URL ? "PostgreSQL (DATABASE_URL)" : "PGlite lokal (.data/pglite)";
  console.log(`→ Migrasi ${target}…`);
  const handle = await openConfiguredDb({ migrate: true });
  await handle.close();
  console.log("✓ Skema database terbaru sudah terpasang.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
