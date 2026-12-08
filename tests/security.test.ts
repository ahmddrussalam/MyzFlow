import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import type { DbHandle } from "@/server/db/client";
import { sessions, users } from "@/server/db/schema";
import {
  assertCanRegister,
  createSession,
  loginUser,
  recordRegistration,
  registerUser,
} from "@/server/services/auth";
import { toCsv } from "@/server/services/backup";
import { createCashEntry, listCashCategories, updateCashEntry } from "@/server/services/cash";
import { createContact, updateContact } from "@/server/services/contacts";
import type { ServiceCtx } from "@/server/services/context";
import { createManualDebt, payDebt } from "@/server/services/debts";
import { createCategory, createProduct, updateCategory, updateProduct } from "@/server/services/inventory";
import { createSale, getSale, voidSale } from "@/server/services/sales";
import { purgeFromTrash } from "@/server/services/trash";
import { createTestDb, createTestStore } from "./helpers";

let h: DbHandle;
beforeAll(async () => {
  h = await createTestDb();
});
afterAll(() => h.close());

describe("CSV export", () => {
  it("neutralises spreadsheet formulas in text but keeps numbers", () => {
    const csv = toCsv(
      [{ name: '=HYPERLINK("http://evil","klik")', note: "+62 812", qty: -5, plain: "Beras" }],
      [
        { key: "name", label: "Nama" },
        { key: "note", label: "Catatan" },
        { key: "qty", label: "Qty" },
        { key: "plain", label: "Biasa" },
      ],
    );
    const row = csv.split("\r\n")[1];
    expect(row.startsWith(`"'=HYPERLINK`)).toBe(true);
    expect(row).toContain("'+62 812");
    expect(row).toContain(",-5,");
    expect(row.endsWith(",Beras")).toBe(true);
  });
});

describe("brute force protection", () => {
  it("locks an address after many failures across different emails (password spraying)", async () => {
    const ip = "203.0.113.7";
    for (let i = 0; i < 30; i++) {
      await expect(loginUser(h.db, { email: `korban${i}@test.local`, password: "tebak-tebak" }, { ip })).rejects.toThrow(
        "tidak ditemukan",
      );
    }
    await expect(loginUser(h.db, { email: "lain@test.local", password: "x" }, { ip })).rejects.toThrow("jaringan ini");
    // A different address is not affected.
    await expect(loginUser(h.db, { email: "lain@test.local", password: "x" }, { ip: "198.51.100.1" })).rejects.toThrow(
      "tidak ditemukan",
    );
  });

  it("limits sign-ups per address", async () => {
    const ip = "203.0.113.9";
    for (let i = 0; i < 5; i++) {
      await assertCanRegister(h.db, ip);
      await recordRegistration(h.db, ip);
    }
    await expect(assertCanRegister(h.db, ip)).rejects.toThrow("Terlalu banyak pendaftaran");
  });
});

describe("credentials at rest", () => {
  it("stores neither the password nor the session token in plain text", async () => {
    const { userId } = await registerUser(h.db, {
      name: "Rahasia",
      email: "rahasia@test.local",
      password: "kata-sandi-unik-123",
      storeName: "Toko Rahasia",
    });
    const [u] = await h.db.select().from(users).where(eq(users.id, userId));
    expect(u.passwordHash).not.toContain("kata-sandi-unik-123");
    expect(u.passwordHash.startsWith("scrypt$")).toBe(true);
    const { token } = await createSession(h.db, userId);
    const rows = await h.db.select().from(sessions).where(eq(sessions.userId, userId));
    expect(rows.some((r) => r.id === token)).toBe(false);
  });
});

describe("one store cannot touch another store's records", () => {
  let owner: ServiceCtx;
  let intruder: ServiceCtx;
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    owner = await createTestStore(h, "Toko Pemilik");
    intruder = await createTestStore(h, "Toko Penyusup");
    ids.category = (await createCategory(owner, { name: "Minuman" })).id;
    ids.product = (
      await createProduct(owner, { categoryId: ids.category, name: "Teh", baseUnit: "botol", buyPrice: 3000, sellPrice: 5000, minStock: 1, openingStock: 10 })
    ).id;
    ids.customer = (await createContact(owner, "customer", { name: "Bu Ani" })).id;
    const modal = (await listCashCategories(owner, "in")).find((c) => c.name === "Modal tambahan")!.id;
    ids.modal = modal;
    ids.entry = (await createCashEntry(owner, "in", { amount: 100_000, categoryId: modal, method: "cash" })).id;
    ids.debt = await createManualDebt(owner, "receivable", { contactId: ids.customer, amount: 20_000 });
    ids.sale = (await createSale(owner, { items: [{ productId: ids.product, unitName: "botol", qty: 1, unitPrice: 5000 }], payments: [{ method: "cash", amount: 5000 }] })).id;
  });

  it("refuses every write path", async () => {
    await expect(updateCategory(intruder, ids.category, { name: "Diretas" })).rejects.toThrow("tidak ditemukan");
    await expect(
      updateProduct(intruder, ids.product, { categoryId: ids.category, name: "Diretas", baseUnit: "botol", buyPrice: 0, sellPrice: 0, minStock: 0 }),
    ).rejects.toThrow("tidak ditemukan");
    await expect(updateContact(intruder, "customer", ids.customer, { name: "Diretas" })).rejects.toThrow("tidak ditemukan");
    await expect(updateCashEntry(intruder, ids.entry, { amount: 1, categoryId: ids.modal, method: "cash" })).rejects.toThrow("tidak ditemukan");
    await expect(payDebt(intruder, "receivable", ids.debt, { amount: 1000, method: "cash" })).rejects.toThrow("tidak ditemukan");
    await expect(voidSale(intruder, ids.sale, { reason: "Iseng" })).rejects.toThrow("tidak ditemukan");
    await expect(purgeFromTrash(intruder, { type: "product", id: ids.product })).rejects.toThrow();
    // A product of another store cannot be sold, even with a valid id.
    await expect(
      createSale(intruder, { items: [{ productId: ids.product, unitName: "botol", qty: 1, unitPrice: 1 }], payments: [{ method: "cash", amount: 1 }] }),
    ).rejects.toThrow("tidak ditemukan");
  });

  it("refuses every read path and leaves the owner's data unchanged", async () => {
    expect(await getSale(intruder, ids.sale)).toBeUndefined();
    const sale = await getSale(owner, ids.sale);
    expect(sale?.status).toBe("completed");
  });
});
