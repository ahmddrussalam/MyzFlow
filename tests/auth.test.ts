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
      "Password salah",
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

describe("account flow: daftar → masuk", () => {
  it("cannot log in before signing up, and is told to register", async () => {
    const err = await loginUser(h.db, { email: "baru@toko.test", password: "apa-saja-123" }).catch((e) => e);
    expect(err.message).toContain("tidak ditemukan");
    expect(err.message).toContain("daftar");
    expect(err.code).toBe("account_not_found");
  });

  it("after signing up, the right password works and a wrong one does not", async () => {
    await registerUser(h.db, { name: "Pemilik Baru", email: "baru@toko.test", password: "benar-123", storeName: "Toko Baru" });
    await expect(loginUser(h.db, { email: "baru@toko.test", password: "benar-123" })).resolves.toHaveProperty("userId");
    const err = await loginUser(h.db, { email: "baru@toko.test", password: "salah-456" }).catch((e) => e);
    expect(err.code).toBe("wrong_password");
  });

  it("emails never collide: same address in any case, or two sign-ups at once, yields one account", async () => {
    await expect(
      registerUser(h.db, { name: "Kembar", email: "BARU@Toko.Test", password: "lain-lain-1", storeName: "Toko Kembar" }),
    ).rejects.toThrow("sudah terdaftar");
    const results = await Promise.allSettled(
      [1, 2].map((i) =>
        registerUser(h.db, { name: `Balapan ${i}`, email: "balapan@toko.test", password: "balapan-123", storeName: `Toko ${i}` }),
      ),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(rejected.reason.message).toContain("sudah terdaftar");
  });

  it("each account gets its own separate store", async () => {
    const a = await loginUser(h.db, { email: "baru@toko.test", password: "benar-123" });
    const b = await loginUser(h.db, { email: "balapan@toko.test", password: "balapan-123" });
    const sa = await getUserStore(h.db, a.userId);
    const sb = await getUserStore(h.db, b.userId);
    expect(sa!.store.id).not.toBe(sb!.store.id);
  });
});
