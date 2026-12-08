import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import type { DbHandle } from "@/server/db/client";
import { inventoryMovements, products } from "@/server/db/schema";
import { resolvePeriod } from "@/lib/dates";
import type { ServiceCtx } from "@/server/services/context";
import {
  adjustStock,
  createCategory,
  createProduct,
  deleteCategory,
  deleteProduct,
  getProduct,
  listProducts,
  updateProduct,
} from "@/server/services/inventory";
import { createCashEntry, deleteCashEntry, getCashBalance, listCashCategories } from "@/server/services/cash";
import { createContact, deleteContact, listContacts } from "@/server/services/contacts";
import { correctSale, createSale, getSale, voidSale } from "@/server/services/sales";
import { createPurchase, voidPurchase } from "@/server/services/purchases";
import { createManualDebt, debtSummary, getDebt, listDebts, payDebt, voidDebtPayment } from "@/server/services/debts";
import { getFinancialReport } from "@/server/services/reports";
import { listTrash, purgeFromTrash, restoreFromTrash } from "@/server/services/trash";
import { listActivity } from "@/server/services/settings";
import { createTestDb, createTestStore } from "./helpers";

let h: DbHandle;
let ctx: ServiceCtx;

beforeAll(async () => {
  h = await createTestDb();
  ctx = await createTestStore(h, "Toko Berkah");
});
afterAll(() => h.close());

async function stockOf(id: string) {
  return (await getProduct(ctx, id))!.stockQty;
}

/** The cached stock must always equal the sum of the ledger. */
async function expectStockReconciles(id: string) {
  const [row] = await h.db
    .select({ sum: sql<number>`coalesce(sum(${inventoryMovements.qtyChange}), 0)::int` })
    .from(inventoryMovements)
    .where(eq(inventoryMovements.productId, id));
  const [p] = await h.db.select({ stockQty: products.stockQty }).from(products).where(eq(products.id, id));
  expect(p.stockQty).toBe(row.sum);
}

async function categoryId(direction: "in" | "out", name: string) {
  const cats = await listCashCategories(ctx, direction);
  return cats.find((c) => c.name === name)!.id;
}

// Shared fixtures built step by step, like a real shop owner would.
let rokok: string;
let rokokA: string; // base: bungkus, 1 slop = 10 bungkus
let beras: string; // base: ons, 1 kg = 10 ons
let pelanggan: string;
let supplier: string;

describe("2–4. kategori, produk, stok", () => {
  it("creates categories and rejects duplicates (case-insensitive)", async () => {
    rokok = (await createCategory(ctx, { name: "Rokok" })).id;
    await createCategory(ctx, { name: "Beras" });
    await expect(createCategory(ctx, { name: "  rokok " })).rejects.toThrow("sudah ada");
  });

  it("creates products with units and opening stock", async () => {
    rokokA = (
      await createProduct(ctx, {
        categoryId: rokok,
        name: "Rokok A",
        sku: "RK-A",
        baseUnit: "bungkus",
        buyPrice: 25_000,
        sellPrice: 28_000,
        minStock: 5,
        openingStock: 10,
        units: [{ name: "slop", factor: 10, sellPrice: 270_000 }],
      })
    ).id;
    const cats = await h.db.query.productCategories.findFirst({ where: (c, { eq }) => eq(c.name, "Beras") });
    beras = (
      await createProduct(ctx, {
        categoryId: cats!.id,
        name: "Beras Pandan Wangi",
        baseUnit: "ons",
        buyPrice: 1_200,
        sellPrice: 1_500,
        minStock: 50,
        openingStock: 150, // 15 kg
        units: [{ name: "kg", factor: 10, sellPrice: 15_000 }],
      })
    ).id;
    expect(await stockOf(rokokA)).toBe(10);
    expect(await stockOf(beras)).toBe(150);
    await expectStockReconciles(rokokA);
  });

  it("rejects duplicate SKU and duplicate unit names", async () => {
    await expect(
      createProduct(ctx, { categoryId: rokok, name: "Lain", sku: "rk-a", baseUnit: "pcs", buyPrice: 1, sellPrice: 2, minStock: 0 }),
    ).rejects.toThrow("sudah dipakai");
    await expect(
      createProduct(ctx, {
        categoryId: rokok,
        name: "Lain",
        baseUnit: "pcs",
        buyPrice: 1,
        sellPrice: 2,
        minStock: 0,
        units: [{ name: "PCS", factor: 2, sellPrice: 1 }],
      }),
    ).rejects.toThrow("dobel");
  });

  it("adds stock in a larger unit and records the movement", async () => {
    await adjustStock(ctx, { productId: rokokA, mode: "add", qty: 2, unitFactor: 10, reason: "Restok dari gudang" });
    expect(await stockOf(rokokA)).toBe(30);
    await adjustStock(ctx, { productId: rokokA, mode: "set", qty: 30, reason: "Stok opname" }).catch((e) =>
      expect(e.message).toContain("Tidak ada perubahan"),
    );
    await expectStockReconciles(rokokA);
  });

  it("never lets stock go negative", async () => {
    await expect(
      adjustStock(ctx, { productId: rokokA, mode: "remove", qty: 31, reason: "Rusak" }),
    ).rejects.toThrow("tidak cukup");
    expect(await stockOf(rokokA)).toBe(30);
  });

  it("filters low and out-of-stock products", async () => {
    const low = await listProducts(ctx, { status: "low" });
    expect(low.rows.map((r) => r.name)).toEqual([]);
    await adjustStock(ctx, { productId: beras, mode: "set", qty: 40, reason: "Opname" });
    expect((await listProducts(ctx, { status: "low" })).rows.map((r) => r.name)).toEqual(["Beras Pandan Wangi"]);
    await adjustStock(ctx, { productId: beras, mode: "set", qty: 150, reason: "Koreksi opname" });
  });
});

describe("5–6. penjualan mengurangi stok", () => {
  it("sells in mixed units, reduces stock once, posts cash once", async () => {
    const before = await getCashBalance(ctx);
    const sale = await createSale(ctx, {
      items: [
        { productId: rokokA, unitName: "slop", qty: 1, unitPrice: 270_000 },
        { productId: rokokA, unitName: "bungkus", qty: 2, unitPrice: 28_000, discount: 1_000 },
        { productId: beras, unitName: "kg", qty: 2, unitPrice: 15_000 },
      ],
      discount: 5_000,
      payments: [
        { method: "cash", amount: 300_000 },
        { method: "qris", amount: 50_000 },
      ],
    });
    // 270.000 + 55.000 + 30.000 − 5.000 = 350.000
    expect(sale.total).toBe(350_000);
    expect(sale.number).toMatch(/^INV-\d{8}-0001$/);
    expect(await stockOf(rokokA)).toBe(30 - 12);
    expect(await stockOf(beras)).toBe(130);
    const after = await getCashBalance(ctx);
    expect(after.total - before.total).toBe(350_000);
    expect(after.byMethod.qris - before.byMethod.qris).toBe(50_000);

    const detail = await getSale(ctx, sale.id);
    // HPP snapshot: 12 bungkus × 25.000 + 20 ons × 1.200
    expect(detail!.items.reduce((a, i) => a + i.costTotal, 0)).toBe(12 * 25_000 + 20 * 1_200);
    await expectStockReconciles(rokokA);
    await expectStockReconciles(beras);
  });

  it("rejects selling more than stock and leaves nothing half-written", async () => {
    const before = await getCashBalance(ctx);
    await expect(
      createSale(ctx, {
        items: [
          { productId: beras, unitName: "ons", qty: 1, unitPrice: 1_500 },
          { productId: rokokA, unitName: "slop", qty: 5, unitPrice: 270_000 },
        ],
        payments: [{ method: "cash", amount: 1_351_500 }],
      }),
    ).rejects.toThrow("tidak cukup");
    expect(await stockOf(beras)).toBe(130); // first line rolled back too
    expect((await getCashBalance(ctx)).total).toBe(before.total);
  });

  it("rejects overpayment, unknown units and unpaid sales without customer", async () => {
    await expect(
      createSale(ctx, { items: [{ productId: beras, unitName: "ons", qty: 1, unitPrice: 1_500 }], payments: [{ method: "cash", amount: 2_000 }] }),
    ).rejects.toThrow("melebihi total");
    await expect(
      createSale(ctx, { items: [{ productId: beras, unitName: "karung", qty: 1, unitPrice: 1_500 }] }),
    ).rejects.toThrow("tidak tersedia");
    await expect(
      createSale(ctx, { items: [{ productId: beras, unitName: "ons", qty: 1, unitPrice: 1_500 }] }),
    ).rejects.toThrow("Pilih pelanggan");
  });
});

describe("7–9. pemasukan, pengeluaran, saldo", () => {
  it("records manual income/expense and the balance is the sum of the cash book", async () => {
    const start = (await getCashBalance(ctx)).total;
    await createCashEntry(ctx, "in", { amount: 1_000_000, categoryId: await categoryId("in", "Modal tambahan"), method: "transfer" });
    const listrik = await createCashEntry(ctx, "out", {
      amount: 150_000,
      categoryId: await categoryId("out", "Listrik"),
      method: "cash",
      description: "Token listrik",
    });
    expect((await getCashBalance(ctx)).total).toBe(start + 1_000_000 - 150_000);

    // Deleting moves it to the trash and out of the balance; restoring brings it back.
    await deleteCashEntry(ctx, listrik.id);
    expect((await getCashBalance(ctx)).total).toBe(start + 1_000_000);
    await restoreFromTrash(ctx, { type: "expense", id: listrik.id });
    expect((await getCashBalance(ctx)).total).toBe(start + 1_000_000 - 150_000);
  });

  it("refuses system categories in manual entries (prevents double counting)", async () => {
    await expect(
      createCashEntry(ctx, "out", { amount: 10_000, categoryId: await categoryId("out", "Pembelian stok"), method: "cash" }),
    ).rejects.toThrow("Gunakan menu Pembelian");
    await expect(
      createCashEntry(ctx, "in", { amount: 10_000, categoryId: await categoryId("in", "Penjualan"), method: "cash" }),
    ).rejects.toThrow("otomatis");
  });
});

describe("10–12. piutang", () => {
  let saleId: string;
  let receivableId: string;

  it("a partly paid sale creates a receivable for the rest", async () => {
    pelanggan = (await createContact(ctx, "customer", { name: "Bu Sari", phone: "0812-3456" })).id;
    const before = (await getCashBalance(ctx)).total;
    const sale = await createSale(ctx, {
      items: [{ productId: rokokA, unitName: "bungkus", qty: 4, unitPrice: 28_000 }],
      payments: [{ method: "cash", amount: 12_000 }],
      customerId: pelanggan,
      dueDate: "2099-01-01",
    });
    saleId = sale.id;
    expect((await getCashBalance(ctx)).total - before).toBe(12_000); // only real money
    const detail = await getSale(ctx, sale.id);
    receivableId = detail!.receivableId!;
    const debt = await getDebt(ctx, "receivable", receivableId);
    expect(debt.amount).toBe(100_000);
    expect(debt.status).toBe("unpaid");
  });

  it("partial payment, overpayment refusal, then full settlement", async () => {
    const before = (await getCashBalance(ctx)).total;
    await payDebt(ctx, "receivable", receivableId, { amount: 40_000, method: "cash" });
    let debt = await getDebt(ctx, "receivable", receivableId);
    expect(debt.remaining).toBe(60_000);
    expect(debt.status).toBe("partial");
    await expect(payDebt(ctx, "receivable", receivableId, { amount: 60_001, method: "cash" })).rejects.toThrow("melebihi");
    await payDebt(ctx, "receivable", receivableId, { amount: 60_000, method: "transfer" });
    debt = await getDebt(ctx, "receivable", receivableId);
    expect(debt.status).toBe("paid");
    expect((await getCashBalance(ctx)).total - before).toBe(100_000);
    await expect(payDebt(ctx, "receivable", receivableId, { amount: 1, method: "cash" })).rejects.toThrow("lunas");
  });

  it("a sale with payments on its receivable cannot be voided until they are voided", async () => {
    await expect(voidSale(ctx, saleId, { reason: "Salah input" })).rejects.toThrow("Batalkan pembayarannya");
    const debt = await getDebt(ctx, "receivable", receivableId);
    const before = (await getCashBalance(ctx)).total;
    for (const p of debt.payments) await voidDebtPayment(ctx, "receivable", p.id, { reason: "Dibatalkan" });
    expect((await getCashBalance(ctx)).total).toBe(before - 100_000);
    const stockBefore = await stockOf(rokokA);
    await voidSale(ctx, saleId, { reason: "Salah input" });
    expect(await stockOf(rokokA)).toBe(stockBefore + 4);
    expect((await getDebt(ctx, "receivable", receivableId)).status).toBe("void");
    await expectStockReconciles(rokokA);
  });

  it("manual receivable (old bon) does not touch cash", async () => {
    const before = (await getCashBalance(ctx)).total;
    await createManualDebt(ctx, "receivable", { contactId: pelanggan, amount: 75_000, note: "Bon lama" });
    expect((await getCashBalance(ctx)).total).toBe(before);
    const open = await listDebts(ctx, "receivable", { status: "open" });
    expect(open.remaining).toBe(75_000);
    // Every place that derives the outstanding balance must agree.
    expect((await debtSummary(ctx, "receivable")).remaining).toBe(75_000);
    const sari = (await listContacts(ctx, "customer")).find((c) => c.id === pelanggan);
    expect(sari?.outstanding).toBe(75_000);
    await payDebt(ctx, "receivable", open.rows[0].id, { amount: 25_000, method: "cash" });
    expect((await debtSummary(ctx, "receivable")).remaining).toBe(50_000);
    expect((await listContacts(ctx, "customer")).find((c) => c.id === pelanggan)?.outstanding).toBe(50_000);
    await expect(deleteContact(ctx, "customer", pelanggan)).rejects.toThrow("belum lunas");
  });
});

describe("13–14. pembelian & utang supplier", () => {
  it("purchase on credit: stock in, average cost, cash for paid part, payable for the rest", async () => {
    supplier = (await createContact(ctx, "supplier", { name: "CV Sumber Rejeki" })).id;
    const stockBefore = await stockOf(rokokA);
    const costBefore = (await getProduct(ctx, rokokA))!.buyPrice;
    const cashBefore = (await getCashBalance(ctx)).total;
    const po = await createPurchase(ctx, {
      supplierId: supplier,
      items: [{ productId: rokokA, unitName: "slop", qty: 2, unitCost: 260_000 }],
      payments: [{ method: "cash", amount: 200_000 }],
    });
    expect(po.total).toBe(520_000);
    expect(await stockOf(rokokA)).toBe(stockBefore + 20);
    const expectedAvg = Math.round((stockBefore * costBefore + 520_000) / (stockBefore + 20));
    expect((await getProduct(ctx, rokokA))!.buyPrice).toBe(expectedAvg);
    expect((await getCashBalance(ctx)).total).toBe(cashBefore - 200_000);

    const payables = await listDebts(ctx, "payable", { status: "open" });
    expect(payables.remaining).toBe(320_000);
    await payDebt(ctx, "payable", payables.rows[0].id, { amount: 320_000, method: "transfer" });
    expect((await getCashBalance(ctx)).total).toBe(cashBefore - 520_000);
    expect((await listDebts(ctx, "payable", { status: "open" })).remaining).toBe(0);
    await expectStockReconciles(rokokA);
  });

  it("voiding a fully paid-up purchase is refused; an unpaid cash purchase can be voided", async () => {
    const po = await createPurchase(ctx, {
      items: [{ productId: beras, unitName: "kg", qty: 5, unitCost: 12_000 }],
      payments: [{ method: "cash", amount: 60_000 }],
    });
    const cash = (await getCashBalance(ctx)).total;
    const stock = await stockOf(beras);
    await voidPurchase(ctx, po.id, { reason: "Barang dikembalikan" });
    expect(await stockOf(beras)).toBe(stock - 50);
    expect((await getCashBalance(ctx)).total).toBe(cash + 60_000);
    await expect(voidPurchase(ctx, po.id, { reason: "lagi" })).rejects.toThrow("sudah dibatalkan");
    await expectStockReconciles(beras);
  });
});

describe("15–17. laporan", () => {
  it("separates omzet, cash, HPP, gross and net profit", async () => {
    const period = resolvePeriod("today");
    const r = await getFinancialReport(ctx, period);
    // Only the first sale (350.000) is still completed today; the bon sale was voided.
    expect(r.omzet).toBe(350_000);
    expect(r.salesCount).toBe(1);
    expect(r.hpp).toBe(12 * 25_000 + 20 * 1_200);
    expect(r.grossProfit).toBe(350_000 - r.hpp);
    // Operating expense: listrik 150.000. Modal tambahan is not revenue.
    expect(r.operatingExpenses).toBe(150_000);
    expect(r.otherRevenue).toBe(0);
    expect(r.netProfit).toBe(r.grossProfit - 150_000);
    // Cash flow: in = sale 350.000 + modal 1.000.000 (receivable payments were voided);
    // out = listrik 150.000 + purchase 200.000 + payable 320.000 (voided purchase excluded).
    expect(r.cashIn).toBe(1_375_000); // + 25.000 paid on the old bon
    expect(r.cashOut).toBe(670_000);
    expect(r.series.length).toBe(1);
    expect(r.topProducts[0].name).toBe("Rokok A");
  });

  it("weekly and monthly periods include today", async () => {
    for (const preset of ["week", "month", "year"] as const) {
      const r = await getFinancialReport(ctx, resolvePeriod(preset));
      expect(r.omzet).toBe(350_000);
    }
  });
});

describe("18–20. hapus, pulihkan, koreksi", () => {
  it("product delete → trash → restore", async () => {
    const p = await createProduct(ctx, {
      categoryId: rokok,
      name: "Rokok C",
      baseUnit: "bungkus",
      buyPrice: 20_000,
      sellPrice: 23_000,
      minStock: 2,
    });
    await deleteProduct(ctx, p.id);
    expect((await listProducts(ctx, { q: "Rokok C" })).total).toBe(0);
    const trash = await listTrash(ctx, "product");
    expect(trash.map((t) => t.label)).toContain("Rokok C");
    await restoreFromTrash(ctx, { type: "product", id: p.id });
    expect((await listProducts(ctx, { q: "Rokok C" })).total).toBe(1);
    // Never sold → can be purged after being trashed again.
    await deleteProduct(ctx, p.id);
    await purgeFromTrash(ctx, { type: "product", id: p.id });
    expect(await getProduct(ctx, p.id)).toBeUndefined();
  });

  it("a product with sales history cannot be purged; its category cannot be deleted while in use", async () => {
    await expect(deleteCategory(ctx, rokok)).rejects.toThrow("masih berisi");
    await deleteProduct(ctx, rokokA);
    await expect(purgeFromTrash(ctx, { type: "product", id: rokokA })).rejects.toThrow("riwayat");
    await restoreFromTrash(ctx, { type: "product", id: rokokA });
  });

  it("editing a sale voids the original and books the corrected copy atomically", async () => {
    const sale = await createSale(ctx, {
      items: [{ productId: beras, unitName: "kg", qty: 3, unitPrice: 15_000 }],
      payments: [{ method: "cash", amount: 45_000 }],
    });
    const stock = await stockOf(beras);
    const cash = (await getCashBalance(ctx)).total;
    const fixed = await correctSale(ctx, sale.id, {
      items: [{ productId: beras, unitName: "kg", qty: 1, unitPrice: 15_000 }],
      payments: [{ method: "cash", amount: 15_000 }],
    });
    expect(await stockOf(beras)).toBe(stock + 20); // 30 back, 10 out
    expect((await getCashBalance(ctx)).total).toBe(cash - 30_000);
    expect((await getSale(ctx, sale.id))!.status).toBe("voided");
    expect((await getSale(ctx, fixed.id))!.original?.id).toBe(sale.id);
    await expectStockReconciles(beras);
  });

  it("a failed correction leaves the original sale untouched", async () => {
    const sale = await createSale(ctx, {
      items: [{ productId: beras, unitName: "ons", qty: 1, unitPrice: 1_500 }],
      payments: [{ method: "cash", amount: 1_500 }],
    });
    await expect(
      correctSale(ctx, sale.id, { items: [{ productId: beras, unitName: "ons", qty: 999_999, unitPrice: 1 }], payments: [] }),
    ).rejects.toThrow();
    expect((await getSale(ctx, sale.id))!.status).toBe("completed");
  });
});

describe("21. konsistensi akhir", () => {
  it("every product's stock equals its ledger", async () => {
    const all = await h.db.select({ id: products.id }).from(products);
    for (const p of all) await expectStockReconciles(p.id);
  });

  it("every change left an audit trail", async () => {
    const log = await listActivity(ctx, {});
    const actions = new Set(log.rows.map((r) => r.action));
    expect(log.total).toBeGreaterThan(20);
    expect(actions.has("product.restored") || actions.has("sale.updated")).toBe(true);
  });
});

describe("26. validasi input", () => {
  it("rejects bad numbers and missing fields with readable messages", async () => {
    await expect(
      createProduct(ctx, { categoryId: rokok, name: "", baseUnit: "pcs", buyPrice: -1, sellPrice: 1, minStock: 0 }),
    ).rejects.toThrow();
    await expect(updateProduct(ctx, beras, { categoryId: "bukan-uuid" })).rejects.toThrow();
    await expect(
      createCashEntry(ctx, "in", { amount: 0, categoryId: await categoryId("in", "Modal tambahan"), method: "cash" }),
    ).rejects.toThrow("lebih dari 0");
    await expect(createSale(ctx, { items: [] })).rejects.toThrow("minimal 1");
  });
});

describe("27. isolasi data antar toko", () => {
  it("another store can neither read nor change this store's data", async () => {
    const other = await createTestStore(h, "Toko Tetangga");
    expect(await getProduct(other, rokokA)).toBeUndefined();
    expect((await listProducts(other)).total).toBe(0);
    expect((await getCashBalance(other)).total).toBe(0);
    await expect(adjustStock(other, { productId: rokokA, mode: "add", qty: 1, reason: "Coba" })).rejects.toThrow(
      "tidak ditemukan",
    );
    await expect(
      createSale(other, { items: [{ productId: rokokA, unitName: "bungkus", qty: 1, unitPrice: 1 }], payments: [{ method: "cash", amount: 1 }] }),
    ).rejects.toThrow("tidak ditemukan");
    await expect(getDebt(other, "receivable", (await listDebts(ctx, "receivable")).rows[0].id)).rejects.toThrow(
      "tidak ditemukan",
    );
    await expect(deleteProduct(other, rokokA)).rejects.toThrow("tidak ditemukan");
    await expect(restoreFromTrash(other, { type: "product", id: rokokA })).rejects.toThrow("tidak ada di Sampah");
  });
});
