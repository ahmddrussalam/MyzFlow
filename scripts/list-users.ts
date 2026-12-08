/**
 * Lists the accounts in the configured database (never prints password hashes).
 *   npm run db:users
 * Stop `npm run dev` first when using the local PGlite database.
 */
import "dotenv/config";
import { asc, eq } from "drizzle-orm";
import { openConfiguredDb } from "../src/server/db/client";
import { storeMembers, stores, users } from "../src/server/db/schema";

async function main() {
  const handle = await openConfiguredDb();
  try {
    const rows = await handle.db
      .select({ email: users.email, name: users.name, store: stores.name, role: storeMembers.role, createdAt: users.createdAt })
      .from(users)
      .leftJoin(storeMembers, eq(storeMembers.userId, users.id))
      .leftJoin(stores, eq(stores.id, storeMembers.storeId))
      .orderBy(asc(users.createdAt));
    console.table(rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString().slice(0, 16).replace("T", " ") })));
    console.log(`${rows.length} akun.`);
  } finally {
    await handle.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
