import { and, asc, count, desc, eq, gte, ilike, inArray, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { parseLocalDate, toLocalDateString } from "@/lib/dates";
import { formatRupiah } from "@/lib/money";
import { toBaseQty } from "@/lib/units";
import { cashEntries, customers, productUnits, products, saleItems, sales, users } from "../db/schema";
import { AppError, assertFound, parseInput } from "../errors";
import { activeCash, getStoreOffset, postCashEntry, resolveOccurredAt, voidCashBySource } from "./cash";
import { assertActiveContact } from "./contacts";
import { inTx, logActivity, type ServiceCtx } from "./context";
import { findDebtByDoc, insertDebt, voidDebtRow, voidSchema } from "./debts";
import { applyStockMovement } from "./inventory";
import { likePattern, pageOf, zDateString, zId, zMoney, zOptionalText, zPaymentMethod, zPositiveMoney, zQty, qualified } from "./shared";

export const saleItemSchema = z.object({
  productId: zId("Produk"),
  /** Name of the unit sold; the product's base unit or one of its extra units. */
  unitName: z.string().trim().min(1),
  qty: zQty(),
  unitPrice: zMoney("Harga"),
  discount: zMoney("Diskon").default(0),
});

export const saleSchema = z.object({
  items: z.array(saleItemSchema).min(1, "Tambahkan minimal 1 barang").max(200),
  discount: zMoney("Diskon transaksi").default(0),
  payments: z
    .array(z.object({ method: zPaymentMethod, amount: zPositiveMoney("Jumlah bayar") }))
    .max(3)
    .default([]),
  customerId: zId("Pelanggan").optional().nullable(),
  dueDate: zDateString,
  note: zOptionalText(300),
  occurredAt: z.string().optional().nullable(),
});

export type SaleInput = z.input<typeof saleSchema>;

/** Pure arithmetic of a cart, shared by the form preview and the server. */
export function computeSaleTotals(
  items: Array<{ qty: number; unitPrice: number; discount: number }>,
  discount: number,
  payments: Array<{ amount: number }>,
) {
  const lines = items.map((i) => i.qty * i.unitPrice - i.discount);
  const subtotal = lines.reduce((a, b) => a + b, 0);
  const total = subtotal - discount;
  const paid = payments.reduce((a, p) => a + p.amount, 0);
  return { lines, subtotal, total, paid, remaining: total - paid };
}

async function nextNumber(ctx: ServiceCtx, prefix: string, table: typeof sales, occurredAt: Date) {
  const day = toLocalDateString(occurredAt, await getStoreOffset(ctx)).replaceAll("-", "");
  const stem = `${prefix}-${day}-`;
  const [row] = await ctx.db
    .select({ max: sql<string | null>`max(${table.number})` })
    .from(table)
    .where(and(eq(table.storeId, ctx.storeId), sql`${table.number} like ${stem + "%"}`));
  const last = row?.max ? Number(row.max.slice(stem.length)) : 0;
  return `${stem}${String(last + 1).padStart(4, "0")}`;
}

export { nextNumber as nextDocNumber };

/**
 * Records a sale atomically: header, lines (with snapshot + HPP), stock out,
 * one cash entry per payment, and a receivable for whatever is unpaid.
 */
export async function createSale(ctx: ServiceCtx, rawInput: unknown, opts: { replacesSaleId?: string } = {}) {
  const input = parseInput(saleSchema, rawInput);
  return inTx(ctx, async (tx) => {
    const occurredAt = await resolveOccurredAt(tx, input.occurredAt);

    // Load products and their units in one go.
    const ids = [...new Set(input.items.map((i) => i.productId))];
    const prods = await tx.db
      .select()
      .from(products)
      .where(and(eq(products.storeId, tx.storeId), inArray(products.id, ids)));
    const units = await tx.db.select().from(productUnits).where(inArray(productUnits.productId, ids));

    const lines = input.items.map((item, idx) => {
      const p = prods.find((x) => x.id === item.productId);
      if (!p || p.deletedAt) throw new AppError(`Barang baris ${idx + 1} tidak ditemukan`);
      let factor = 1;
      if (item.unitName.toLowerCase() !== p.baseUnit.toLowerCase()) {
        const u = units.find((x) => x.productId === p.id && x.name.toLowerCase() === item.unitName.toLowerCase());
        if (!u) throw new AppError(`Satuan "${item.unitName}" tidak tersedia untuk ${p.name}`);
        factor = u.factor;
      }
      const gross = item.qty * item.unitPrice;
      if (item.discount > gross) throw new AppError(`Diskon ${p.name} melebihi harganya`);
      const baseQty = toBaseQty(item.qty, factor);
      return {
        product: p,
        unitName: factor === 1 ? p.baseUnit : item.unitName,
        unitFactor: factor,
        qty: item.qty,
        baseQty,
        unitPrice: item.unitPrice,
        discount: item.discount,
        subtotal: gross - item.discount,
        // HPP snapshot: cost per base unit × base qty, frozen now.
        costTotal: p.buyPrice * baseQty,
      };
    });

    const totals = computeSaleTotals(lines, input.discount, input.payments);
    if (totals.total < 0) throw new AppError("Diskon transaksi melebihi subtotal", { discount: "Terlalu besar" });
    if (totals.paid > totals.total) {
      throw new AppError(
        `Jumlah dibayar (${formatRupiah(totals.paid)}) melebihi total (${formatRupiah(totals.total)}). Kembalian tidak perlu dicatat.`,
        { payments: "Melebihi total" },
      );
    }
    let customer: { id: string; name: string } | null = null;
    if (input.customerId) customer = await assertActiveContact(tx, "customer", input.customerId);
    if (totals.remaining > 0 && !customer) {
      throw new AppError(`Masih kurang ${formatRupiah(totals.remaining)}. Pilih pelanggan untuk mencatatnya sebagai piutang.`, {
        customerId: "Wajib untuk penjualan bon",
      });
    }

    const number = await nextNumber(tx, "INV", sales, occurredAt);
    const [sale] = await tx.db
      .insert(sales)
      .values({
        storeId: tx.storeId,
        number,
        occurredAt,
        customerId: customer?.id ?? null,
        subtotal: totals.subtotal,
        discount: input.discount,
        total: totals.total,
        paid: totals.paid,
        note: input.note,
        replacesSaleId: opts.replacesSaleId ?? null,
        createdBy: tx.userId,
      })
      .returning();

    await tx.db.insert(saleItems).values(
      lines.map((l) => ({
        storeId: tx.storeId,
        saleId: sale.id,
        productId: l.product.id,
        productName: l.product.name,
        unitName: l.unitName,
        unitFactor: l.unitFactor,
        qty: l.qty,
        baseQty: l.baseQty,
        unitPrice: l.unitPrice,
        discount: l.discount,
        subtotal: l.subtotal,
        costTotal: l.costTotal,
      })),
    );

    // Stock out, aggregated per product so one product on two lines is one check.
    const perProduct = new Map<string, number>();
    for (const l of lines) perProduct.set(l.product.id, (perProduct.get(l.product.id) ?? 0) + l.baseQty);
    for (const [productId, qty] of perProduct) {
      await applyStockMovement(tx, {
        productId,
        change: -qty,
        type: "sale",
        reason: `Penjualan ${number}`,
        refType: "sale",
        refId: sale.id,
      });
    }

    for (const p of input.payments) {
      await postCashEntry(tx, {
        direction: "in",
        amount: p.amount,
        method: p.method,
        systemKey: "sale",
        occurredAt,
        description: `Penjualan ${number}`,
        sourceType: "sale",
        sourceId: sale.id,
      });
    }

    if (totals.remaining > 0 && customer) {
      await insertDebt(tx, "receivable", {
        contactId: customer.id,
        amount: totals.remaining,
        dueDate: input.dueDate,
        note: `Bon penjualan ${number}`,
        occurredAt,
        docId: sale.id,
      });
    }

    await logActivity(tx, {
      action: opts.replacesSaleId ? "sale.corrected" : "sale.created",
      entityType: "sale",
      entityId: sale.id,
      entityLabel: `${number} – ${formatRupiah(totals.total)}`,
      after: {
        total: totals.total,
        paid: totals.paid,
        items: lines.map((l) => `${l.product.name} × ${l.qty} ${l.unitName}`),
        replacesSaleId: opts.replacesSaleId,
      },
    });
    return sale;
  });
}

/**
 * Cancels a sale while keeping it on record: stock comes back through
 * `sale_void` movements, its cash entries and receivable are voided.
 */
export async function voidSale(ctx: ServiceCtx, id: string, rawInput: unknown, { log = true } = {}) {
  const { reason } = parseInput(voidSchema, rawInput);
  return inTx(ctx, async (tx) => {
    const [sale] = await tx.db
      .select()
      .from(sales)
      .where(and(eq(sales.id, id), eq(sales.storeId, tx.storeId)))
      .for("update");
    if (!sale) throw new AppError("Transaksi tidak ditemukan");
    if (sale.status === "voided") throw new AppError("Transaksi sudah dibatalkan");

    const debtId = await findDebtByDoc(tx, "receivable", id);
    if (debtId) await voidDebtRow(tx, "receivable", debtId, `Penjualan ${sale.number} dibatalkan`);

    const items = await tx.db.select().from(saleItems).where(eq(saleItems.saleId, id));
    const perProduct = new Map<string, number>();
    for (const i of items) perProduct.set(i.productId, (perProduct.get(i.productId) ?? 0) + i.baseQty);
    for (const [productId, qty] of perProduct) {
      await applyStockMovement(tx, {
        productId,
        change: qty,
        type: "sale_void",
        reason: `Batal ${sale.number}: ${reason}`,
        refType: "sale",
        refId: id,
      });
    }
    await voidCashBySource(tx, "sale", id);
    await tx.db
      .update(sales)
      .set({ status: "voided", voidedAt: new Date(), voidedBy: tx.userId, voidReason: reason, updatedAt: new Date() })
      .where(eq(sales.id, id));
    if (log) {
      await logActivity(tx, {
        action: "sale.voided",
        entityType: "sale",
        entityId: id,
        entityLabel: `${sale.number} – ${formatRupiah(sale.total)}`,
        before: { status: "completed" },
        after: { status: "voided", reason },
      });
    }
    return sale;
  });
}

/**
 * "Edit" of items/payments = void the original and record a corrected copy,
 * both in ONE transaction, so stock and cash never see a half-done edit.
 */
export async function correctSale(ctx: ServiceCtx, id: string, rawInput: unknown) {
  return inTx(ctx, async (tx) => {
    const old = await voidSale(tx, id, { reason: "Dikoreksi" }, { log: false });
    const input = rawInput as SaleInput;
    const created = await createSale(tx, input, { replacesSaleId: id });
    await logActivity(tx, {
      action: "sale.updated",
      entityType: "sale",
      entityId: id,
      entityLabel: `${old.number} → ${created.number}`,
      before: { number: old.number, total: old.total },
      after: { number: created.number, total: created.total },
    });
    return created;
  });
}

export async function updateSaleNote(ctx: ServiceCtx, id: string, rawInput: unknown) {
  const { note } = parseInput(z.object({ note: zOptionalText(300) }), rawInput);
  return inTx(ctx, async (tx) => {
    const sale = assertFound(
      (await tx.db.select().from(sales).where(and(eq(sales.id, id), eq(sales.storeId, tx.storeId))))[0],
      "Transaksi",
    );
    await tx.db.update(sales).set({ note, updatedAt: new Date() }).where(eq(sales.id, id));
    await logActivity(tx, {
      action: "sale.updated",
      entityType: "sale",
      entityId: id,
      entityLabel: sale.number,
      before: { note: sale.note },
      after: { note },
    });
  });
}

export async function getSale(ctx: ServiceCtx, id: string) {
  const [sale] = await ctx.db
    .select({
      id: sales.id,
      number: sales.number,
      occurredAt: sales.occurredAt,
      customerId: sales.customerId,
      customerName: customers.name,
      subtotal: sales.subtotal,
      discount: sales.discount,
      total: sales.total,
      paid: sales.paid,
      note: sales.note,
      status: sales.status,
      replacesSaleId: sales.replacesSaleId,
      voidedAt: sales.voidedAt,
      voidReason: sales.voidReason,
      createdAt: sales.createdAt,
      userName: users.name,
    })
    .from(sales)
    .leftJoin(customers, eq(customers.id, sales.customerId))
    .leftJoin(users, eq(users.id, sales.createdBy))
    .where(and(eq(sales.id, id), eq(sales.storeId, ctx.storeId)));
  if (!sale) return undefined;
  const [items, payments, replacedBy, receivableId] = await Promise.all([
    ctx.db.select().from(saleItems).where(eq(saleItems.saleId, id)).orderBy(asc(saleItems.id)),
    ctx.db
      .select({ method: cashEntries.method, amount: cashEntries.amount })
      .from(cashEntries)
      .where(and(eq(cashEntries.sourceType, "sale"), eq(cashEntries.sourceId, id), eq(cashEntries.storeId, ctx.storeId))),
    ctx.db
      .select({ id: sales.id, number: sales.number })
      .from(sales)
      .where(and(eq(sales.storeId, ctx.storeId), eq(sales.replacesSaleId, id))),
    findDebtByDoc(ctx, "receivable", id),
  ]);
  const original = sale.replacesSaleId
    ? (await ctx.db.select({ id: sales.id, number: sales.number }).from(sales).where(eq(sales.id, sale.replacesSaleId)))[0]
    : undefined;
  return { ...sale, items, payments, replacedBy: replacedBy[0], original, receivableId };
}

export const saleListSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  from: z.string().optional().catch(undefined),
  to: z.string().optional().catch(undefined),
  status: z.enum(["completed", "voided", "all"]).optional().catch(undefined),
  page: z.coerce.number().optional().catch(undefined),
});

export async function listSales(ctx: ServiceCtx, rawQuery: z.input<typeof saleListSchema> = {}, { all = false } = {}) {
  const query = saleListSchema.parse(rawQuery);
  const offset = await getStoreOffset(ctx);
  const { limit, offset: skip, page } = pageOf(query.page);
  const where: SQL[] = [eq(sales.storeId, ctx.storeId)];
  const status = query.status ?? "completed";
  if (status !== "all") where.push(eq(sales.status, status));
  const from = query.from ? parseLocalDate(query.from, offset) : null;
  const to = query.to ? parseLocalDate(query.to, offset) : null;
  if (from) where.push(gte(sales.occurredAt, from));
  if (to) where.push(lt(sales.occurredAt, new Date(to.getTime() + 86_400_000)));
  if (query.q) {
    const pattern = likePattern(query.q);
    where.push(
      or(
        ilike(sales.number, pattern),
        ilike(customers.name, pattern),
        sql`exists (select 1 from ${saleItems} si where si.sale_id = ${qualified(sales.id)} and si.product_name ilike ${pattern})`,
      )!,
    );
  }

  const q = ctx.db
    .select({
      id: sales.id,
      number: sales.number,
      occurredAt: sales.occurredAt,
      customerName: customers.name,
      total: sales.total,
      paid: sales.paid,
      status: sales.status,
      itemCount: sql<number>`(select count(*)::int from ${saleItems} si where si.sale_id = ${qualified(sales.id)})`,
      itemsSummary: sql<string>`(select string_agg(si.product_name || ' ×' || si.qty, ', ' order by si.id) from ${saleItems} si where si.sale_id = ${qualified(sales.id)})`,
    })
    .from(sales)
    .leftJoin(customers, eq(customers.id, sales.customerId))
    .where(and(...where))
    .orderBy(desc(sales.occurredAt), desc(sales.number));

  const [rows, [agg]] = await Promise.all([
    all ? q.limit(10_000) : q.limit(limit).offset(skip),
    ctx.db
      .select({ total: count(), sum: sql<number>`coalesce(sum(${sales.total}), 0)::bigint` })
      .from(sales)
      .leftJoin(customers, eq(customers.id, sales.customerId))
      .where(and(...where)),
  ]);
  return { rows, total: agg.total, sum: Number(agg.sum), page, pageCount: Math.max(1, Math.ceil(agg.total / limit)) };
}

/** Cash received by a sale, for reconciliation tests. */
export async function cashForSale(ctx: ServiceCtx, saleId: string) {
  const [row] = await ctx.db
    .select({ sum: sql<number>`coalesce(sum(${cashEntries.amount}), 0)::bigint` })
    .from(cashEntries)
    .where(and(eq(cashEntries.sourceType, "sale"), eq(cashEntries.sourceId, saleId), activeCash()));
  return Number(row.sum);
}
