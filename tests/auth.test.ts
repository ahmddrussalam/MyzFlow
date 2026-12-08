import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DbHandle } from "@/server/db/client";
import {
  changePassword,
  createSession,
  getUserStore,
  loginUser,
  registerUser,
  validateSession,
} from "@/server/services/auth";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { createTestDb } from "./helpers";

let h: DbHandle;
beforeAll(async () => {
  h = await createTestDb();
});
afterAll(() => h.close());

describe("password hashing", () => {
  it("verifies the right password and rejects a wrong one", async () => {
    const hash = await hashPassword("benar-sekali");
    expect(hash).not.toContain("benar-sekali");
    expect(await verifyPassword("benar-sekali", hash)).toBe(true);
    expect(await verifyPassword("salah", hash)).toBe(false);
  });
});

describe("registration and login", () => {
  it("creates user, store, settings and default cash categories", async () => {
    const { userId, storeId } = await registerUser(h.db, {
      name: "Myz",
      email: "  Myz@Example.com ",
      password: "rahasia-123",
      storeName: "Toko Myz",
    });
    const ctx = await getUserStore(h.db, userId);
    expect(ctx?.store.id).toBe(storeId);
    expect(ctx?.user.email).toBe("myz@example.com");
    expect(ctx?.settings.timezoneOffsetMin).toBe(420);
  });

  it("rejects a duplicate email", async () => {
    await expect(
      registerUser(h.db, { name: "Lain", email: "myz@example.com", password: "rahasia-123", storeName: "X Toko" }),
    ).rejects.toThrow("Email sudah terdaftar");
  });

  it("validates input", async () => {
    await expect(
      registerUser(h.db, { name: "A", email: "bukan-email", password: "123", storeName: "T" }),
    ).rejects.toThrow();
  });

  it("logs in with the right password only", async () => {
    await expect(loginUser(h.db, { email: "myz@example.com", password: "salah-salah" })).rejects.toThrow(
      "Email atau password salah",
    );
    const { userId } = await loginUser(h.db, { email: "MYZ@example.com", password: "rahasia-123" });
    expect(userId).toBeTruthy();
  });

  it("locks out after 5 failed attempts", async () => {
    await registerUser(h.db, { name: "Kunci", email: "lock@example.com", password: "rahasia-123", storeName: "Kunci" });
    for (let i = 0; i < 5; i++) {
      await expect(loginUser(h.db, { email: "lock@example.com", password: "salah" })).rejects.toThrow();
    }
    await expect(loginUser(h.db, { email: "lock@example.com", password: "rahasia-123" })).rejects.toThrow(
      "Terlalu banyak percobaan",
    );
  });
});

describe("sessions", () => {
  it("creates and validates a session; unknown tokens are rejected", async () => {
    const { userId } = await loginUser(h.db, { email: "myz@example.com", password: "rahasia-123" });
    const { token } = await createSession(h.db, userId);
    expect((await validateSession(h.db, token))?.userId).toBe(userId);
    expect(await validateSession(h.db, "token-palsu")).toBeNull();
  });

  it("changing password signs out other sessions but keeps the current one", async () => {
    const { userId } = await loginUser(h.db, { email: "myz@example.com", password: "rahasia-123" });
    const store = await getUserStore(h.db, userId);
    const current = await createSession(h.db, userId);
    const other = await createSession(h.db, userId);
    await changePassword(
      { db: h.db, userId, storeId: store!.store.id },
      { currentPassword: "rahasia-123", newPassword: "baru-banget-1", confirmPassword: "baru-banget-1" },
      current.token,
    );
    expect(await validateSession(h.db, current.token)).not.toBeNull();
    expect(await validateSession(h.db, other.token)).toBeNull();
    await expect(loginUser(h.db, { email: "myz@example.com", password: "baru-banget-1" })).resolves.toBeTruthy();
  });
});
