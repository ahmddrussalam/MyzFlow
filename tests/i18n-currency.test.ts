import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DbHandle } from "@/server/db/client";
import { translate } from "@/i18n/translate";
import { formatCompactMoney, formatMoney, formatMoneyInput, parseMoneyInput, toMajor } from "@/lib/money";
import { getUserStore, registerUser } from "@/server/services/auth";
import { createCategory, createProduct } from "@/server/services/inventory";
import { updatePreferences } from "@/server/services/settings";
import { createSale } from "@/server/services/sales";
import { createTestDb } from "./helpers";
import { eq } from "drizzle-orm";
import { cashCategories } from "@/server/db/schema";

describe("money in IDR and USD", () => {
  it("formats minor units per currency", () => {
    expect(formatMoney(1_250_000, "IDR")).toBe("Rp 1.250.000");
    expect(formatMoney(125_050, "USD")).toBe("$1,250.50");
    expect(formatMoney(-500, "USD")).toBe("-$5.00");
    expect(formatMoney(15_000, "IDR", { symbol: false })).toBe("15.000");
    expect(formatCompactMoney(150_000, "USD")).toBe("$1.5K");
  });

  it("parses what people type", () => {
    expect(parseMoneyInput("Rp 1.250.000", "IDR")).toBe(1_250_000);
    expect(parseMoneyInput("1,250.5", "USD")).toBe(125_050);
    expect(parseMoneyInput("12", "USD")).toBe(1200);
    expect(parseMoneyInput("0.99", "USD")).toBe(99);
    expect(parseMoneyInput("3.999", "USD")).toBe(399); // extra decimals are ignored, never rounded up
    expect(formatMoneyInput(125_050, "USD")).toBe("1,250.50");
    expect(toMajor(125_050, "USD")).toBe(1250.5);
  });
});

describe("translation", () => {
  it("translates UI text and fills placeholders", () => {
    expect(translate("en", "Simpan barang")).toBe("Save product");
    expect(translate("en", "Keranjang ({n})", { n: 3 })).toBe("Cart (3)");
    expect(translate("id", "Keranjang ({n})", { n: 3 })).toBe("Keranjang (3)");
  });

  it("translates dynamic server messages through patterns", () => {
    expect(translate("en", "Stok Beras tidak cukup (tersisa 3 kg)")).toBe("Not enough stock for Beras (3 kg left)");
    expect(translate("en", "Harga beli tidak boleh negatif")).toBe("Cost price can't be negative");
    expect(translate("en", 'Kategori "Rokok" sudah ada')).toBe('Category "Rokok" already exists');
  });

  it("translates text the system writes into the ledgers, but leaves user text alone", () => {
    expect(translate("en", "Penjualan INV-20261208-0001")).toBe("Sale INV-20261208-0001");
    expect(translate("en", "Pembelian PO-20261208-0001 – CV Maju")).toBe("Purchase PO-20261208-0001 – CV Maju");
    expect(translate("en", "Bayar piutang – Bu Sari")).toBe("Receivable payment – Bu Sari");
    expect(translate("en", "Batal INV-1: Dikoreksi")).toBe("Void INV-1: Corrected");
    expect(translate("en", "Listrik – Rp 50.000")).toBe("Electricity – Rp 50.000");
    expect(translate("en", "{n} catatan", { n: 4 })).toBe("4 records");
    expect(translate("en", "Penjualan kemarin sore")).toBe("Penjualan kemarin sore");
  });

  it("falls back to Indonesian instead of showing nothing", () => {
    expect(translate("en", "Teks yang belum diterjemahkan")).toBe("Teks yang belum diterjemahkan");
  });
});

describe("store currency", () => {
  let h: DbHandle;
  beforeAll(async () => {
    h = await createTestDb();
  });
  afterAll(() => h.close());

  it("a USD store keeps amounts in cents and shows dollars in messages", async () => {
    const { userId, storeId } = await registerUser(h.db, {
      name: "Jane",
      email: "jane@shop.test",
      password: "secret-123",
      storeName: "Jane's Shop",
      currency: "USD",
    });
    expect((await getUserStore(h.db, userId))!.settings.currency).toBe("USD");
    const ctx = { db: h.db, userId, storeId, currency: "USD" as const };
    const cat = await createCategory(ctx, { name: "Drinks" });
    const cola = await createProduct(ctx, { categoryId: cat.id, name: "Cola", baseUnit: "can", buyPrice: 45, sellPrice: 125, minStock: 0, openingStock: 10 });
    const sale = await createSale(ctx, {
      items: [{ productId: cola.id, unitName: "can", qty: 3, unitPrice: 125 }],
      payments: [{ method: "cash", amount: 375 }],
    });
    expect(sale.total).toBe(375); // $3.75
    await expect(
      createSale(ctx, { items: [{ productId: cola.id, unitName: "can", qty: 1, unitPrice: 125 }], payments: [{ method: "cash", amount: 500 }] }),
    ).rejects.toThrow("($5.00) melebihi total ($1.25)");
  });

  it("an English sign-up gets English default cash categories; system ones stay translatable", async () => {
    const { storeId } = await registerUser(h.db, { name: "Ann", email: "ann@shop.test", password: "secret-123", storeName: "Ann's", locale: "en" });
    const names = (await h.db.select({ name: cashCategories.name }).from(cashCategories).where(eq(cashCategories.storeId, storeId))).map((r) => r.name);
    expect(names).toContain("Electricity");
    expect(names).toContain("Penjualan"); // system category: stored once, shown via t()
    expect(names).not.toContain("Listrik");
  });

  it("currency can change while the store is empty, and is locked once there is data", async () => {
    const { userId, storeId } = await registerUser(h.db, { name: "Budi", email: "budi@toko.test", password: "rahasia-123", storeName: "Toko Budi" });
    const ctx = { db: h.db, userId, storeId };
    const prefs = { timezoneOffsetMin: 420, dateFormat: "dd/MM/yyyy" as const, defaultMinStock: 5, receiptFooter: null };
    await updatePreferences(ctx, { ...prefs, currency: "USD" });
    expect((await getUserStore(h.db, userId))!.settings.currency).toBe("USD");
    await updatePreferences(ctx, { ...prefs, currency: "IDR" });
    const cat = await createCategory(ctx, { name: "Beras" });
    await createProduct(ctx, { categoryId: cat.id, name: "Beras", baseUnit: "kg", buyPrice: 12_000, sellPrice: 14_000, minStock: 0 });
    await expect(updatePreferences(ctx, { ...prefs, currency: "USD" })).rejects.toThrow("tidak bisa diganti");
    // Saving other preferences with the same currency still works.
    await expect(updatePreferences(ctx, { ...prefs, currency: "IDR", defaultMinStock: 7 })).resolves.toBeUndefined();
  });
});
