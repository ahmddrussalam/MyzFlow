import { createPgliteDb, type DbHandle } from "@/server/db/client";
import { registerUser } from "@/server/services/auth";
import type { ServiceCtx } from "@/server/services/context";

/** Fresh in-memory Postgres with all migrations applied. */
export function createTestDb(): Promise<DbHandle> {
  return createPgliteDb();
}

let counter = 0;

/** Registers a new owner + store and returns a service context for it. */
export async function createTestStore(handle: DbHandle, name = "Toko Uji"): Promise<ServiceCtx> {
  counter += 1;
  const { userId, storeId } = await registerUser(handle.db, {
    name: `Pemilik ${counter}`,
    email: `owner${counter}-${Date.now()}@test.local`,
    password: "rahasia-123",
    storeName: name,
  });
  return { db: handle.db, userId, storeId };
}
