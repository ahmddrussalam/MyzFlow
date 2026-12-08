import { and, asc, count, desc, eq, gte, ilike, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { parseLocalDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { toBaseQty } from "@/lib/units";
import { cashEntries, productUnits, products, purchaseItems, purchases, sales, suppliers, users } from "../db/schema";
import { AppError, parseInput } from "../errors";
import { getStoreOffset, postCashEntry, resolveOccurredAt, voidCashBySource } from "./cash";
import { assertActiveContact } from "./contacts";
import { inTx, logActivity, type ServiceCtx } from "./context";
import { findDebtByDoc, insertDebt, voidDebtRow, voidSchema } from "./debts";
import { applyStockMovement } from "./inventory";
import { nextDocNumber } from "./sales";
import { likePattern, pageOf, zDateString, zId, zMoney, zOptionalText, zPaymentMethod, zPositiveMoney, zQty, qualified } from "./shared";

export const purchaseSchema = z.object({
  supplierId: zId("Supplier").optional().nullable(),
  items: z
    .array(
      z.object({
        productId: zId("Produk"),
        unitName: z.string().trim().min(1),
        qty: zQty(),
        unitCost: zMoney("Harga beli"),
      }),
    )
    .min(1, "Tambahkan minimal 1 barang")
    .max(200),
  payments: z
    .array(z.object({ method: zPaymentMethod, amount: zPositiveMoney("Jumlah bayar") }))
    .max(3)
    .default([]),
  dueDate: zDateString,
  note: zOptionalText(300),
  occurredAt: z.string().optional().nullable(),
});

/**
 * Buying stock: stock in, product cost updated by moving weighted average,
 * cash out for what was paid, payable for the rest. One transaction.
 */
export async function createPurchase(ctx: ServiceCtx, rawInput: unknown) {
  const input = parseInput(purchaseSchema, rawInput);
  return inTx(ctx, async (tx) => {
    const occurredAt = await resolveOccurredAt(tx, input.occurredAt);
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
      return {
        product: p,
        unitName: factor === 1 ? p.baseUnit : item.unitName,
        unitFactor: factor,
        qty: item.qty,
        baseQty: toBaseQty(item.qty, factor),
        unitCost: item.unitCost,
        subtotal: item.qty * item.unitCost,
      };
    });

    const total = lines.reduce((a, l) => a + l.subtotal, 0);
    const paid = input.payments.reduce((a, p) => a + p.amount, 0);
    if (paid > total) throw new AppError("Jumlah dibayar melebihi total pembelian", { payments: "Melebihi total" });
    let supplier: { id: string; name: string } | null = null;
    if (input.supplierId) supplier = await assertActiveContact(tx, "supplier", input.supplierId);
    if (paid < total && !supplier) {
      throw new AppError(`Masih kurang ${formatMoney(total - paid, tx.currency)}. Pilih supplier untuk mencatatnya sebagai utang.`, {
        supplierId: "Wajib untuk pembelian yang belum lunas",
      });
    }

    const number = await nextDocNumber(tx, "PO", purchases as unknown as typeof sales, occurredAt);
    const [purchase] = await tx.db
      .insert(purchases)
      .values({
        storeId: tx.storeId,
        number,
        occurredAt,
        supplierId: supplier?.id ?? null,
        total,
        paid,
        note: input.note,
        createdBy: tx.userId,
      })
      .returning();

    await tx.db.insert(purchaseItems).values(
      lines.map((l) => ({
        storeId: tx.storeId,
        purchaseId: purchase.id,
        productId: l.product.id,
        productName: l.product.name,
        unitName: l.unitName,
        unitFactor: l.unitFactor,
        qty: l.qty,
        baseQty: l.baseQty,
        unitCost: l.unitCost,
        subtotal: l.subtotal,
      })),
    );

    // Per product: new average cost = (old stock × old cost + incoming value) / new stock.
    const perProduct = new Map<string, { qty: number; value: number }>();
    for (const l of lines) {
      const acc = perProduct.get(l.product.id) ?? { qty: 0, value: 0 };
      acc.qty += l.baseQty;
      acc.value += l.subtotal;
      perProduct.set(l.product.id, acc);
    }
    for (const [productId, { qty, value }] of perProduct) {
      const [locked] = await tx.db
        .select({ stockQty: products.stockQty, buyPrice: products.buyPrice })
        .from(products)
        .where(eq(products.id, productId))
        .for("update");
      const newQty = locked.stockQty + qty;
      const avgCost = Math.round((locked.stockQty * locked.buyPrice + value) / newQty);
      await tx.db.update(products).set({ buyPrice: avgCost }).where(eq(products.id, productId));
      await applyStockMovement(tx, {
        productId,
        change: qty,
        type: "purchase",
        reason: `Pembelian ${number}`,
        refType: "purchase",
        refId: purchase.id,
        at: occurredAt,
      });
    }

    for (const p of input.payments) {
      await postCashEntry(tx, {
        direction: "out",
        amount: p.amount,
        method: p.method,
        systemKey: "purchase",
        occurredAt,
        description: `Pembelian ${number}${supplier ? ` – ${supplier.name}` : ""}`,
        sourceType: "purchase",
        sourceId: purchase.id,
      });
    }

    if (paid < total && supplier) {
      await insertDebt(tx, "payable", {
        contactId: supplier.id,
        amount: total - paid,
        dueDate: input.dueDate,
        note: `Pembelian ${number}`,
        occurredAt,
        docId: purchase.id,
      });
    }

    await logActivity(tx, {
      action: "purchase.created",
      entityType: "purchase",
      entityId: purchase.id,
      entityLabel: `${number} – ${formatMoney(total, tx.currency)}`,
      after: { total, paid, supplier: supplier?.name, items: lines.map((l) => `${l.product.name} × ${l.qty} ${l.unitName}`) },
    });
    return purchase;
  });
}

/**
 * Cancels a purchase: stock goes back out (refused if it was already sold),
 * cash entries and the payable are voided. The average cost is not rewound
 * (documented limitation, PROJECT_SPEC §4.5).
 */
export async function voidPurchase(ctx: ServiceCtx, id: string, rawInput: unknown) {
  const { reason } = parseInput(voidSchema, rawInput);
  return inTx(ctx, async (tx) => {
    const [purchase] = await tx.db
      .select()
      .from(purchases)
      .where(and(eq(purchases.id, id), eq(purchases.storeId, tx.storeId)))
      .for("update");
    if (!purchase) throw new AppError("Pembelian tidak ditemukan");
    if (purchase.status === "voided") throw new AppError("Pembelian sudah dibatalkan");

    const debtId = await findDebtByDoc(tx, "payable", id);
    if (debtId) await voidDebtRow(tx, "payable", debtId, `Pembelian ${purchase.number} dibatalkan`);

    const items = await tx.db.select().from(purchaseItems).where(eq(purchaseItems.purchaseId, id));
    const perProduct = new Map<string, number>();
    for (const i of items) perProduct.set(i.productId, (perProduct.get(i.productId) ?? 0) + i.baseQty);
    for (const [productId, qty] of perProduct) {
      await applyStockMovement(tx, {
        productId,
        change: -qty,
        type: "purchase_void",
        reason: `Batal ${purchase.number}: ${reason}`,
        refType: "purchase",
        refId: id,
      });
    }
    await voidCashBySource(tx, "purchase", id);
    await tx.db
      .update(purchases)
      .set({ status: "voided", voidedAt: new Date(), voidedBy: tx.userId, voidReason: reason, updatedAt: new Date() })
      .where(eq(purchases.id, id));
    await logActivity(tx, {
      action: "purchase.voided",
      entityType: "purchase",
      entityId: id,
      entityLabel: `${purchase.number} – ${formatMoney(purchase.total, tx.currency)}`,
      after: { reason },
    });
  });
}

export async function getPurchase(ctx: ServiceCtx, id: string) {
  const [row] = await ctx.db
    .select({
      id: purchases.id,
      number: purchases.number,
      occurredAt: purchases.occurredAt,
      supplierId: purchases.supplierId,
      supplierName: suppliers.name,
      total: purchases.total,
      paid: purchases.paid,
      note: purchases.note,
      status: purchases.status,
      voidedAt: purchases.voidedAt,
      voidReason: purchases.voidReason,
      userName: users.name,
    })
    .from(purchases)
    .leftJoin(suppliers, eq(suppliers.id, purchases.supplierId))
    .leftJoin(users, eq(users.id, purchases.createdBy))
    .where(and(eq(purchases.id, id), eq(purchases.storeId, ctx.storeId)));
  if (!row) return undefined;
  const [items, payments, payableId] = await Promise.all([
    ctx.db.select().from(purchaseItems).where(eq(purchaseItems.purchaseId, id)).orderBy(asc(purchaseItems.id)),
    ctx.db
      .select({ method: cashEntries.method, amount: cashEntries.amount })
      .from(cashEntries)
      .where(and(eq(cashEntries.sourceType, "purchase"), eq(cashEntries.sourceId, id), eq(cashEntries.storeId, ctx.storeId))),
    findDebtByDoc(ctx, "payable", id),
  ]);
  return { ...row, items, payments, payableId };
}

export const purchaseListSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  from: z.string().optional().catch(undefined),
  to: z.string().optional().catch(undefined),
  status: z.enum(["completed", "voided", "all"]).optional().catch(undefined),
  page: z.coerce.number().optional().catch(undefined),
});

export async function listPurchases(ctx: ServiceCtx, rawQuery: z.input<typeof purchaseListSchema> = {}) {
  const query = purchaseListSchema.parse(rawQuery);
  const offset = await getStoreOffset(ctx);
  const { limit, offset: skip, page } = pageOf(query.page);
  const where: SQL[] = [eq(purchases.storeId, ctx.storeId)];
  const status = query.status ?? "completed";
  if (status !== "all") where.push(eq(purchases.status, status));
  const from = query.from ? parseLocalDate(query.from, offset) : null;
  const to = query.to ? parseLocalDate(query.to, offset) : null;
  if (from) where.push(gte(purchases.occurredAt, from));
  if (to) where.push(lt(purchases.occurredAt, new Date(to.getTime() + 86_400_000)));
  if (query.q) {
    const pattern = likePattern(query.q);
    where.push(or(ilike(purchases.number, pattern), ilike(suppliers.name, pattern))!);
  }
  const [rows, [agg]] = await Promise.all([
    ctx.db
      .select({
        id: purchases.id,
        number: purchases.number,
        occurredAt: purchases.occurredAt,
        supplierName: suppliers.name,
        total: purchases.total,
        paid: purchases.paid,
        status: purchases.status,
        itemsSummary: sql<string>`(select string_agg(pi.product_name || ' ×' || pi.qty, ', ' order by pi.id) from ${purchaseItems} pi where pi.purchase_id = ${qualified(purchases.id)})`,
      })
      .from(purchases)
      .leftJoin(suppliers, eq(suppliers.id, purchases.supplierId))
      .where(and(...where))
      .orderBy(desc(purchases.occurredAt), desc(purchases.number))
      .limit(limit)
      .offset(skip),
    ctx.db
      .select({ total: count(), sum: sql<number>`coalesce(sum(${purchases.total}), 0)::bigint` })
      .from(purchases)
      .leftJoin(suppliers, eq(suppliers.id, purchases.supplierId))
      .where(and(...where)),
  ]);
  return { rows, total: agg.total, sum: Number(agg.sum), page, pageCount: Math.max(1, Math.ceil(agg.total / limit)) };
}
