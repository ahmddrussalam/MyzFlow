/**
 * Demo data: a small grocery shop ("Toko Berkah Jaya") with ~60 days of
 * realistic activity. Everything goes through the real services, so stock,
 * cash, receivables and payables are exactly as consistent as in production.
 *
 *   npm run db:seed            → creates the demo store if it does not exist
 *   npm run db:seed -- --reset → deletes the demo account first, then reseeds
 *
 * Stop `npm run dev` first when using the local PGlite database.
 */
import "dotenv/config";
import { eq } from "drizzle-orm";
import { openConfiguredDb } from "../src/server/db/client";
import { stores, storeMembers, users } from "../src/server/db/schema";
import { registerUser } from "../src/server/services/auth";
import { listCashCategories, createCashEntry } from "../src/server/services/cash";
import { createContact } from "../src/server/services/contacts";
import type { ServiceCtx } from "../src/server/services/context";
import { listDebts, payDebt } from "../src/server/services/debts";
import { adjustStock, createCategory, createProduct, getProduct } from "../src/server/services/inventory";
import { createPurchase } from "../src/server/services/purchases";
import { createSale, voidSale } from "../src/server/services/sales";
import { updatePreferences, updateStoreProfile } from "../src/server/services/settings";
import { resolvePeriod, toLocalDateTimeInput } from "../src/lib/dates";

const DEMO_EMAIL = process.env.DEMO_EMAIL ?? "demo@myzflow.app";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? "demo12345";
const DAYS = 60;
const OFFSET = 420;

// Deterministic randomness: the same demo every time.
let state = 20261208;
function rand() {
  state |= 0;
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];

const today = resolvePeriod("today", { offsetMin: OFFSET }).from.getTime();
/** Store-local "YYYY-MM-DDTHH:mm" for `daysAgo` days back at hour:minute. */
function at(daysAgo: number, hour: number, minute = int(0, 59)) {
  const t = new Date(today - daysAgo * 86_400_000 + (hour * 60 + minute) * 60_000);
  return toLocalDateTimeInput(t, OFFSET);
}
const isoDate = (daysFromNow: number) => toLocalDateTimeInput(new Date(today + daysFromNow * 86_400_000), OFFSET).slice(0, 10);

interface Spec {
  cat: string;
  name: string;
  sku: string;
  base: string;
  buy: number;
  sell: number;
  min: number;
  units?: Array<{ name: string; factor: number; sellPrice: number }>;
  start: number;
  popularity: number;
  restock?: boolean;
}

const catalog: Spec[] = [
  { cat: "Rokok", name: "Rokok Kretek Filter 16", sku: "RK-KF16", base: "bungkus", buy: 27_500, sell: 30_000, min: 10, units: [{ name: "slop", factor: 10, sellPrice: 292_000 }], start: 60, popularity: 9 },
  { cat: "Rokok", name: "Rokok Mild 16", sku: "RK-MD16", base: "bungkus", buy: 31_000, sell: 33_500, min: 10, units: [{ name: "slop", factor: 10, sellPrice: 327_000 }], start: 50, popularity: 8 },
  { cat: "Rokok", name: "Rokok Kretek 12", sku: "RK-KR12", base: "bungkus", buy: 19_000, sell: 21_000, min: 8, units: [{ name: "slop", factor: 10, sellPrice: 205_000 }], start: 30, popularity: 5 },
  { cat: "Beras", name: "Beras Pandan Wangi", sku: "BR-PW", base: "ons", buy: 1_350, sell: 1_600, min: 100, units: [{ name: "kg", factor: 10, sellPrice: 15_500 }, { name: "karung 5kg", factor: 50, sellPrice: 76_000 }], start: 1_000, popularity: 7 },
  { cat: "Beras", name: "Beras Medium", sku: "BR-MD", base: "ons", buy: 1_150, sell: 1_350, min: 100, units: [{ name: "kg", factor: 10, sellPrice: 13_000 }], start: 800, popularity: 6 },
  { cat: "Minyak Goreng", name: "Minyak Goreng 1L", sku: "MG-1L", base: "pouch", buy: 16_500, sell: 18_500, min: 12, units: [{ name: "dus", factor: 12, sellPrice: 216_000 }], start: 48, popularity: 6 },
  { cat: "Minyak Goreng", name: "Minyak Goreng 2L", sku: "MG-2L", base: "pouch", buy: 32_000, sell: 35_500, min: 6, start: 24, popularity: 3 },
  { cat: "Mie Instan", name: "Mie Goreng Instan", sku: "MI-GR", base: "bungkus", buy: 2_850, sell: 3_500, min: 40, units: [{ name: "dus", factor: 40, sellPrice: 128_000 }], start: 200, popularity: 10 },
  { cat: "Mie Instan", name: "Mie Kuah Ayam Bawang", sku: "MI-AB", base: "bungkus", buy: 2_700, sell: 3_300, min: 40, units: [{ name: "dus", factor: 40, sellPrice: 120_000 }], start: 160, popularity: 7 },
  { cat: "Minuman", name: "Air Mineral 600ml", sku: "AM-600", base: "botol", buy: 2_200, sell: 3_500, min: 24, units: [{ name: "dus", factor: 24, sellPrice: 60_000 }], start: 96, popularity: 8 },
  { cat: "Minuman", name: "Teh Botol 350ml", sku: "TB-350", base: "botol", buy: 3_800, sell: 5_000, min: 12, units: [{ name: "krat", factor: 24, sellPrice: 108_000 }], start: 48, popularity: 5 },
  { cat: "Minuman", name: "Kopi Sachet Susu", sku: "KS-SS", base: "sachet", buy: 1_250, sell: 2_000, min: 20, units: [{ name: "renceng", factor: 10, sellPrice: 15_000 }], start: 120, popularity: 7 },
  { cat: "Gula & Bumbu", name: "Gula Pasir", sku: "GL-PS", base: "ons", buy: 1_650, sell: 1_900, min: 50, units: [{ name: "kg", factor: 10, sellPrice: 18_000 }], start: 300, popularity: 5 },
  { cat: "Gula & Bumbu", name: "Garam Dapur 250g", sku: "GR-250", base: "bungkus", buy: 2_500, sell: 3_500, min: 10, start: 40, popularity: 2 },
  { cat: "Gula & Bumbu", name: "Kecap Manis 135ml", sku: "KC-135", base: "botol", buy: 6_200, sell: 7_500, min: 6, start: 24, popularity: 3 },
  { cat: "Sabun & Deterjen", name: "Deterjen Bubuk 800g", sku: "DT-800", base: "bungkus", buy: 19_000, sell: 22_000, min: 6, start: 24, popularity: 3 },
  { cat: "Sabun & Deterjen", name: "Sabun Mandi Batang", sku: "SB-BT", base: "pcs", buy: 3_200, sell: 4_000, min: 12, units: [{ name: "pak", factor: 4, sellPrice: 15_000 }], start: 48, popularity: 3 },
  { cat: "Sabun & Deterjen", name: "Sabun Cuci Piring 400ml", sku: "SC-400", base: "pouch", buy: 9_500, sell: 11_500, min: 6, start: 18, popularity: 2, restock: false },
  { cat: "Telur & Susu", name: "Telur Ayam", sku: "TL-AY", base: "butir", buy: 1_900, sell: 2_300, min: 30, units: [{ name: "kg (±16)", factor: 16, sellPrice: 35_000 }, { name: "tray", factor: 30, sellPrice: 66_000 }], start: 300, popularity: 6 },
  { cat: "Telur & Susu", name: "Susu Kental Manis Kaleng", sku: "SKM-370", base: "kaleng", buy: 11_500, sell: 13_500, min: 6, start: 12, popularity: 2, restock: false },
  { cat: "Gas & Lainnya", name: "Korek Api Gas", sku: "KR-GAS", base: "pcs", buy: 1_800, sell: 3_000, min: 10, units: [{ name: "slop", factor: 50, sellPrice: 120_000 }], start: 50, popularity: 3 },
];

async function main() {
  const reset = process.argv.includes("--reset");
  const handle = await openConfiguredDb({ migrate: true });
  const db = handle.db;
  try {
    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, DEMO_EMAIL));
    if (existing && !reset) {
      console.log(`Akun demo ${DEMO_EMAIL} sudah ada. Jalankan "npm run db:seed -- --reset" untuk membuat ulang.`);
      return;
    }
    if (existing) {
      const memberships = await db.select({ storeId: storeMembers.storeId }).from(storeMembers).where(eq(storeMembers.userId, existing.id));
      for (const m of memberships) await db.delete(stores).where(eq(stores.id, m.storeId));
      await db.delete(users).where(eq(users.id, existing.id));
      console.log("→ Akun demo lama dihapus.");
    }

    console.log("→ Membuat toko demo…");
    const { userId, storeId } = await registerUser(db, {
      name: "Siti Rahma",
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      storeName: "Toko Berkah Jaya",
    });
    const ctx: ServiceCtx = { db, userId, storeId };
    await updateStoreProfile(ctx, { name: "Toko Berkah Jaya", address: "Jl. Melati No. 12, Sleman, Yogyakarta", phone: "0812-2777-1208" });
    await updatePreferences(ctx, { timezoneOffsetMin: OFFSET, dateFormat: "dd/MM/yyyy", defaultMinStock: 5, receiptFooter: "Terima kasih, semoga berkah!" });

    const cats = await listCashCategories(ctx);
    const cat = (direction: "in" | "out", name: string) => cats.find((c) => c.direction === direction && c.name === name)!.id;

    // Opening capital before the first stock purchase.
    await createCashEntry(ctx, "in", { amount: 30_000_000, categoryId: cat("in", "Modal tambahan"), method: "transfer", occurredAt: at(DAYS + 1, 8), description: "Modal awal dari pemilik (rekening)" });
    await createCashEntry(ctx, "in", { amount: 3_000_000, categoryId: cat("in", "Modal tambahan"), method: "cash", occurredAt: at(DAYS + 1, 8), description: "Modal awal laci kasir" });

    const categoryIds = new Map<string, string>();
    for (const name of [...new Set(catalog.map((c) => c.cat))]) {
      categoryIds.set(name, (await createCategory(ctx, { name })).id);
    }
    const products: Array<Spec & { id: string }> = [];
    for (const s of catalog) {
      const p = await createProduct(ctx, {
        categoryId: categoryIds.get(s.cat)!,
        name: s.name,
        sku: s.sku,
        baseUnit: s.base,
        buyPrice: s.buy,
        sellPrice: s.sell,
        minStock: s.min,
        units: s.units ?? [],
      });
      products.push({ ...s, id: p.id });
    }

    const supplierNames = ["CV Sumber Rejeki", "UD Tani Makmur", "PT Distribusi Nusantara", "Agen Sembako Pak Darto"];
    const suppliers: string[] = [];
    for (const name of supplierNames) suppliers.push((await createContact(ctx, "supplier", { name, phone: `0274-${int(500000, 899999)}` })).id);
    const customerNames = ["Bu Sari", "Pak Joko", "Mbak Rina", "Warung Bu Tini", "Pak RT Slamet", "Mas Andi", "Bu Wati"];
    const customers: string[] = [];
    for (const name of customerNames) customers.push((await createContact(ctx, "customer", { name, phone: `08${int(1100000000, 1399999999)}` })).id);

    // Initial stock from suppliers, cash paid.
    console.log("→ Pembelian stok awal…");
    for (let i = 0; i < products.length; i += 6) {
      const batch = products.slice(i, i + 6);
      await createPurchase(ctx, {
        supplierId: suppliers[(i / 6) % suppliers.length],
        items: batch.map((p) => ({ productId: p.id, unitName: p.base, qty: p.start, unitCost: p.buy })),
        payments: [{ method: "transfer", amount: batch.reduce((a, p) => a + p.start * p.buy, 0) }],
        occurredAt: at(DAYS, 9),
        note: "Stok awal toko",
      });
    }

    console.log(`→ ${DAYS} hari transaksi…`);
    const weighted = products.flatMap((p) => Array(p.popularity).fill(p) as typeof products);
    let saleCount = 0;
    let lastSaleId: string | null = null;

    for (let d = DAYS - 1; d >= 0; d--) {
      // Restock every 7 days for anything at or under its minimum.
      if (d % 7 === 3) {
        const low = [];
        for (const p of products) {
          if (p.restock === false) continue;
          const now = (await getProduct(ctx, p.id))!;
          if (now.stockQty <= p.min * 2) low.push({ p, qty: Math.max(p.start, p.min * 4) });
        }
        if (low.length) {
          const items = low.map((l) => ({ productId: l.p.id, unitName: l.p.base, qty: l.qty, unitCost: l.p.buy + int(-1, 2) * 50 }));
          const total = items.reduce((a, i) => a + i.qty * i.unitCost, 0);
          const credit = d === 10 || d === 24;
          await createPurchase(ctx, {
            supplierId: pick(suppliers),
            items,
            // Kulakan is paid mostly from the cash drawer (where daily sales land), the rest by bank transfer.
            payments: credit
              ? [{ method: "cash", amount: Math.round(total * 0.4) }]
              : [
                  { method: "cash", amount: Math.round(total * 0.6) },
                  { method: "transfer", amount: total - Math.round(total * 0.6) },
                ],
            dueDate: credit ? isoDate(d === 24 ? -3 : 9) : null,
            occurredAt: at(d, 8, 15),
            note: credit ? "Bayar sebagian, sisa tempo" : null,
          });
        }
      }

      const salesToday = int(12, 20);
      for (let s = 0; s < salesToday; s++) {
        const lines = new Map<string, { productId: string; unitName: string; qty: number; unitPrice: number }>();
        for (let k = int(1, 4); k > 0; k--) {
          const p = pick(weighted);
          const useUnit = p.units && rand() < 0.12 ? p.units[0] : null;
          const qty = useUnit ? 1 : p.base === "ons" ? pick([5, 10, 10, 20, 50]) : int(1, 3);
          const key = p.id + (useUnit?.name ?? p.base);
          if (lines.has(key)) continue;
          lines.set(key, { productId: p.id, unitName: useUnit?.name ?? p.base, qty, unitPrice: useUnit?.sellPrice ?? p.sell });
        }
        const items = [...lines.values()];
        const total = items.reduce((a, i) => a + i.qty * i.unitPrice, 0);
        const isBon = rand() < 0.07;
        const method = rand() < 0.68 ? "cash" : rand() < 0.6 ? "qris" : "transfer";
        const paid = isBon ? Math.floor((total * int(0, 5)) / 10 / 500) * 500 : total;
        try {
          const sale = await createSale(ctx, {
            items,
            payments: paid > 0 ? [{ method, amount: paid }] : [],
            customerId: isBon ? pick(customers) : null,
            dueDate: isBon ? isoDate(int(-6, 14) - d) : null,
            occurredAt: at(d, int(7, 21)),
          });
          saleCount++;
          lastSaleId = sale.id;
        } catch {
          // Out of stock for this combination: the cashier would just pick something else.
        }
      }

      // Recurring expenses.
      if (d % 30 === 5) {
        await createCashEntry(ctx, "out", { amount: int(380, 520) * 1_000, categoryId: cat("out", "Listrik"), method: "transfer", occurredAt: at(d, 10), description: "Token listrik" });
        await createCashEntry(ctx, "out", { amount: int(60, 95) * 1_000, categoryId: cat("out", "Air"), method: "transfer", occurredAt: at(d, 10), description: "Tagihan PDAM" });
        await createCashEntry(ctx, "out", { amount: 330_000, categoryId: cat("out", "Internet"), method: "transfer", occurredAt: at(d, 10), description: "Wifi toko" });
      }
      if (d % 7 === 0) {
        await createCashEntry(ctx, "out", { amount: 250_000, categoryId: cat("out", "Gaji"), method: "cash", occurredAt: at(d, 20), description: "Upah mingguan penjaga toko (paruh waktu)" });
      }
      if (rand() < 0.25) {
        await createCashEntry(ctx, "out", { amount: int(15, 60) * 1_000, categoryId: cat("out", "Transportasi"), method: "cash", occurredAt: at(d, 13), description: pick(["Bensin ambil barang", "Ongkir kulakan", "Parkir pasar"]) });
      }
      if (d % 14 === 9) {
        await createCashEntry(ctx, "out", { amount: int(40, 120) * 1_000, categoryId: cat("out", "Operasional"), method: "cash", occurredAt: at(d, 16), description: pick(["Plastik kresek", "Kertas struk", "Alat kebersihan"]) });
      }
      if (d % 15 === 2) {
        await createCashEntry(ctx, "out", { amount: 500_000, categoryId: cat("out", "Pengambilan pribadi (prive)"), method: "cash", occurredAt: at(d, 21), description: "Kebutuhan rumah tangga" });
      }
      if (d === 20) {
        await createCashEntry(ctx, "in", { amount: 150_000, categoryId: cat("in", "Pendapatan lainnya"), method: "cash", occurredAt: at(d, 12), description: "Sewa etalase titipan kue" });
      }
    }

    console.log("→ Pembayaran bon & utang…");
    const openReceivables = await listDebts(ctx, "receivable", { status: "open" });
    for (const [i, r] of openReceivables.rows.entries()) {
      if (i % 3 === 0) await payDebt(ctx, "receivable", r.id, { amount: r.remaining, method: "cash" });
      else if (i % 3 === 1) await payDebt(ctx, "receivable", r.id, { amount: Math.max(1_000, Math.floor(r.remaining / 2 / 500) * 500), method: "qris" });
    }
    const openPayables = await listDebts(ctx, "payable", { status: "open" });
    if (openPayables.rows[0]) {
      await payDebt(ctx, "payable", openPayables.rows[0].id, { amount: Math.floor(openPayables.rows[0].remaining / 2), method: "transfer" });
    }

    // A few realistic corrections for the audit trail.
    if (lastSaleId) await voidSale(ctx, lastSaleId, { reason: "Pelanggan batal membeli" });
    const condensed = products.find((p) => p.sku === "SKM-370")!;
    const skm = (await getProduct(ctx, condensed.id))!;
    if (skm.stockQty > 0) await adjustStock(ctx, { productId: condensed.id, mode: "set", qty: 0, reason: "Kaleng penyok, dikembalikan ke sales" });

    console.log(`✓ Selesai: ${products.length} barang, ${saleCount} penjualan.`);
    console.log(`  Login demo → ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  } finally {
    await handle.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
