import { and, asc, desc, eq, ilike, isNull, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { toLocalDateString } from "@/lib/dates";
import type { DebtStatus } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import {
  customers,
  payablePayments,
  payables,
  purchases,
  receivablePayments,
  receivables,
  sales,
  suppliers,
  users,
} from "../db/schema";
import { AppError, parseInput } from "../errors";
import { getStoreOffset, postCashEntry, resolveOccurredAt, voidCashBySource } from "./cash";
import { assertActiveContact } from "./contacts";
import { inTx, logActivity, type ServiceCtx } from "./context";
import { likePattern, pageOf, zDateString, zId, zOptionalText, zPaymentMethod, zPositiveMoney, qualified } from "./shared";

export type DebtKind = "receivable" | "payable";

/*
 * Receivables (piutang, customers owe us) and payables (utang, we owe suppliers)
 * behave identically except for direction, so both run through one implementation.
 * The config below casts payables to the receivables table type; the columns
 * used are aliased explicitly so the shapes line up.
 */
const cfg = {
  receivable: {
    table: receivables,
    pay: receivablePayments,
    payParent: receivablePayments.receivableId,
    contactCol: receivables.customerId,
    docCol: receivables.saleId,
    contacts: customers,
    docs: sales,
    contactKind: "customer" as const,
    cashDirection: "in" as const,
    systemKey: "receivable_payment" as const,
    label: "Piutang",
  },
  payable: {
    table: payables as unknown as typeof receivables,
    pay: payablePayments as unknown as typeof receivablePayments,
    payParent: payablePayments.payableId as unknown as typeof receivablePayments.receivableId,
    contactCol: payables.supplierId as unknown as typeof receivables.customerId,
    docCol: payables.purchaseId as unknown as typeof receivables.saleId,
    contacts: suppliers as unknown as typeof customers,
    docs: purchases as unknown as typeof sales,
    contactKind: "supplier" as const,
    cashDirection: "out" as const,
    systemKey: "payable_payment" as const,
    label: "Utang",
  },
};

const contactKey = { receivable: "customerId", payable: "supplierId" } as const;
const docKey = { receivable: "saleId", payable: "purchaseId" } as const;
const parentKey = { receivable: "receivableId", payable: "payableId" } as const;

function paidExpr(kind: DebtKind) {
  const c = cfg[kind];
  return sql<number>`coalesce((select sum(p.amount) from ${c.pay} p where p.${sql.raw(
    kind === "receivable" ? "receivable_id" : "payable_id",
  )} = ${qualified(c.table.id)} and p.voided_at is null), 0)::bigint`;
}

// ───────────────────────────── Create ─────────────────────────────

export interface NewDebt {
  contactId: string;
  amount: number;
  dueDate?: string | null;
  note?: string | null;
  occurredAt: Date;
  docId?: string | null;
}

/** Inserts a receivable/payable. Used by sales/purchases (with docId) and by the manual form. */
export async function insertDebt(ctx: ServiceCtx, kind: DebtKind, d: NewDebt) {
  const c = cfg[kind];
  const values = {
    storeId: ctx.storeId,
    [contactKey[kind]]: d.contactId,
    [docKey[kind]]: d.docId ?? null,
    amount: d.amount,
    dueDate: d.dueDate ?? null,
    note: d.note ?? null,
    occurredAt: d.occurredAt,
    createdBy: ctx.userId,
  } as unknown as typeof receivables.$inferInsert;
  const [row] = await ctx.db.insert(c.table).values(values).returning({ id: c.table.id });
  return row.id;
}

export const manualDebtSchema = z.object({
  contactId: zId("Kontak"),
  amount: zPositiveMoney("Jumlah"),
  dueDate: zDateString,
  note: zOptionalText(300),
  occurredAt: z.string().optional().nullable(),
});

/**
 * A debt recorded outside a sale/purchase, e.g. an old "bon" from before the
 * store used MyzFlow. It does NOT move cash or stock (see PROJECT_SPEC K16).
 */
export async function createManualDebt(ctx: ServiceCtx, kind: DebtKind, rawInput: unknown) {
  const input = parseInput(manualDebtSchema, rawInput);
  return inTx(ctx, async (tx) => {
    const contact = await assertActiveContact(tx, cfg[kind].contactKind, input.contactId);
    const occurredAt = await resolveOccurredAt(tx, input.occurredAt);
    const id = await insertDebt(tx, kind, { ...input, occurredAt });
    await logActivity(tx, {
      action: `${kind}.created`,
      entityType: kind,
      entityId: id,
      entityLabel: `${contact.name} – ${formatMoney(input.amount, tx.currency)}`,
      after: { amount: input.amount, dueDate: input.dueDate, note: input.note },
    });
    return id;
  });
}

export const updateDebtSchema = z.object({ dueDate: zDateString, note: zOptionalText(300) });

export async function updateDebt(ctx: ServiceCtx, kind: DebtKind, id: string, rawInput: unknown) {
  const input = parseInput(updateDebtSchema, rawInput);
  return inTx(ctx, async (tx) => {
    const debt = await getDebt(tx, kind, id);
    if (debt.status === "void") throw new AppError(`${cfg[kind].label} sudah dibatalkan`);
    const c = cfg[kind];
    await tx.db
      .update(c.table)
      .set({ dueDate: input.dueDate, note: input.note, updatedAt: new Date() })
      .where(eq(c.table.id, id));
    await logActivity(tx, {
      action: `${kind}.updated`,
      entityType: kind,
      entityId: id,
      entityLabel: debt.contactName,
      before: { dueDate: debt.dueDate, note: debt.note },
      after: input,
    });
  });
}

// ───────────────────────────── Read ─────────────────────────────

function statusOf(amount: number, paid: number, voided: boolean): DebtStatus {
  if (voided) return "void";
  if (paid >= amount) return "paid";
  if (paid > 0) return "partial";
  return "unpaid";
}

export const debtListSchema = z.object({
  status: z.enum(["open", "paid", "overdue", "all"]).optional().catch(undefined),
  contactId: z.uuid().optional().catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
  page: z.coerce.number().optional().catch(undefined),
});

export async function listDebts(ctx: ServiceCtx, kind: DebtKind, rawQuery: z.input<typeof debtListSchema> = {}) {
  const query = debtListSchema.parse(rawQuery);
  const c = cfg[kind];
  const { limit, offset, page } = pageOf(query.page);
  const today = toLocalDateString(new Date(), await getStoreOffset(ctx));
  const paid = paidExpr(kind);
  const where: SQL[] = [eq(c.table.storeId, ctx.storeId), isNull(c.table.voidedAt)];
  const status = query.status ?? "open";
  if (status === "open") where.push(sql`${c.table.amount} > ${paid}`);
  if (status === "paid") where.push(sql`${c.table.amount} <= ${paid}`);
  if (status === "overdue") where.push(sql`${c.table.amount} > ${paid} and ${c.table.dueDate} < ${today}`);
  if (query.contactId) where.push(eq(c.contactCol, query.contactId));
  if (query.q) where.push(ilike(c.contacts.name, likePattern(query.q)));

  const base = ctx.db
    .select({
      id: c.table.id,
      contactId: c.contactCol,
      contactName: c.contacts.name,
      amount: c.table.amount,
      paid,
      dueDate: c.table.dueDate,
      occurredAt: c.table.occurredAt,
      note: c.table.note,
      docId: c.docCol,
      docNumber: c.docs.number,
    })
    .from(c.table)
    .innerJoin(c.contacts, eq(c.contacts.id, c.contactCol))
    .leftJoin(c.docs, eq(c.docs.id, c.docCol))
    .where(and(...where));

  const [rows, [agg]] = await Promise.all([
    base
      .orderBy(sql`${c.table.dueDate} asc nulls last`, desc(c.table.occurredAt))
      .limit(limit)
      .offset(offset),
    ctx.db
      .select({
        total: sql<number>`count(*)::int`,
        remaining: sql<number>`coalesce(sum(${c.table.amount} - ${paid}), 0)::bigint`,
      })
      .from(c.table)
      .innerJoin(c.contacts, eq(c.contacts.id, c.contactCol))
      .where(and(...where)),
  ]);

  return {
    rows: rows.map((r) => {
      const paidN = Number(r.paid);
      return {
        ...r,
        paid: paidN,
        remaining: r.amount - paidN,
        status: statusOf(r.amount, paidN, false),
        overdue: r.amount > paidN && !!r.dueDate && r.dueDate < today,
      };
    }),
    total: agg.total,
    remaining: Number(agg.remaining),
    page,
    pageCount: Math.max(1, Math.ceil(agg.total / limit)),
  };
}

export async function getDebt(ctx: ServiceCtx, kind: DebtKind, id: string) {
  const c = cfg[kind];
  const [row] = await ctx.db
    .select({
      id: c.table.id,
      contactId: c.contactCol,
      contactName: c.contacts.name,
      contactPhone: c.contacts.phone,
      amount: c.table.amount,
      paid: paidExpr(kind),
      dueDate: c.table.dueDate,
      occurredAt: c.table.occurredAt,
      note: c.table.note,
      docId: c.docCol,
      docNumber: c.docs.number,
      voidedAt: c.table.voidedAt,
      voidReason: c.table.voidReason,
    })
    .from(c.table)
    .innerJoin(c.contacts, eq(c.contacts.id, c.contactCol))
    .leftJoin(c.docs, eq(c.docs.id, c.docCol))
    .where(and(eq(c.table.id, id), eq(c.table.storeId, ctx.storeId)));
  if (!row) throw new AppError(`${c.label} tidak ditemukan`);

  const payments = await ctx.db
    .select({
      id: c.pay.id,
      amount: c.pay.amount,
      method: c.pay.method,
      occurredAt: c.pay.occurredAt,
      note: c.pay.note,
      voidedAt: c.pay.voidedAt,
      voidReason: c.pay.voidReason,
      userName: users.name,
    })
    .from(c.pay)
    .leftJoin(users, eq(users.id, c.pay.createdBy))
    .where(eq(c.payParent, id))
    .orderBy(asc(c.pay.occurredAt), asc(c.pay.createdAt));

  const paid = Number(row.paid);
  const today = toLocalDateString(new Date(), await getStoreOffset(ctx));
  return {
    ...row,
    paid,
    remaining: row.amount - paid,
    status: statusOf(row.amount, paid, !!row.voidedAt),
    overdue: !row.voidedAt && row.amount > paid && !!row.dueDate && row.dueDate < today,
    payments,
  };
}

// ───────────────────────────── Payments ─────────────────────────────

export const debtPaymentSchema = z.object({
  amount: zPositiveMoney("Jumlah bayar"),
  method: zPaymentMethod,
  occurredAt: z.string().optional().nullable(),
  note: zOptionalText(300),
});

export async function payDebt(ctx: ServiceCtx, kind: DebtKind, id: string, rawInput: unknown) {
  const input = parseInput(debtPaymentSchema, rawInput);
  const c = cfg[kind];
  return inTx(ctx, async (tx) => {
    // Lock the debt so two simultaneous payments cannot both pass the "≤ remaining" check.
    const [locked] = await tx.db
      .select({ id: c.table.id })
      .from(c.table)
      .where(and(eq(c.table.id, id), eq(c.table.storeId, tx.storeId)))
      .for("update");
    if (!locked) throw new AppError(`${c.label} tidak ditemukan`);
    const debt = await getDebt(tx, kind, id);
    if (debt.status === "void") throw new AppError(`${c.label} sudah dibatalkan`);
    if (debt.remaining <= 0) throw new AppError(`${c.label} sudah lunas`);
    if (input.amount > debt.remaining) {
      throw new AppError(`Pembayaran melebihi sisa ${c.label.toLowerCase()} (${formatMoney(debt.remaining, tx.currency)})`, {
        amount: `Maksimal ${formatMoney(debt.remaining, tx.currency)}`,
      });
    }
    const occurredAt = await resolveOccurredAt(tx, input.occurredAt);
    const values = {
      storeId: tx.storeId,
      [parentKey[kind]]: id,
      amount: input.amount,
      method: input.method,
      occurredAt,
      note: input.note,
      createdBy: tx.userId,
    } as unknown as typeof receivablePayments.$inferInsert;
    const [payment] = await tx.db.insert(c.pay).values(values).returning({ id: c.pay.id });

    await postCashEntry(tx, {
      direction: c.cashDirection,
      amount: input.amount,
      method: input.method,
      systemKey: c.systemKey,
      occurredAt,
      description: `${kind === "receivable" ? "Bayar piutang" : "Bayar utang"} – ${debt.contactName}`,
      sourceType: c.systemKey,
      sourceId: payment.id,
    });

    const remainingAfter = debt.remaining - input.amount;
    await logActivity(tx, {
      action: `${kind}.paid`,
      entityType: kind,
      entityId: id,
      entityLabel: `${debt.contactName} – ${formatMoney(input.amount, tx.currency)}`,
      before: { remaining: debt.remaining },
      after: { remaining: remainingAfter, method: input.method },
    });
    return { paymentId: payment.id, remaining: remainingAfter };
  });
}

export const voidSchema = z.object({
  reason: z.string().trim().min(3, "Alasan pembatalan wajib diisi (minimal 3 karakter)").max(300),
});

export async function voidDebtPayment(ctx: ServiceCtx, kind: DebtKind, paymentId: string, rawInput: unknown) {
  const { reason } = parseInput(voidSchema, rawInput);
  const c = cfg[kind];
  return inTx(ctx, async (tx) => {
    const [p] = await tx.db
      .select({ id: c.pay.id, parentId: c.payParent, amount: c.pay.amount, voidedAt: c.pay.voidedAt })
      .from(c.pay)
      .where(and(eq(c.pay.id, paymentId), eq(c.pay.storeId, tx.storeId)))
      .for("update");
    if (!p) throw new AppError("Pembayaran tidak ditemukan");
    if (p.voidedAt) throw new AppError("Pembayaran sudah dibatalkan");
    await tx.db
      .update(c.pay)
      .set({ voidedAt: new Date(), voidedBy: tx.userId, voidReason: reason })
      .where(eq(c.pay.id, paymentId));
    await voidCashBySource(tx, c.systemKey, paymentId);
    await logActivity(tx, {
      action: `${kind}.payment_voided`,
      entityType: kind,
      entityId: p.parentId,
      entityLabel: formatMoney(p.amount, tx.currency),
      after: { reason },
    });
  });
}

/** Voids a manual debt (one not created by a sale/purchase) that has no active payments. */
export async function voidManualDebt(ctx: ServiceCtx, kind: DebtKind, id: string, rawInput: unknown) {
  const { reason } = parseInput(voidSchema, rawInput);
  return inTx(ctx, async (tx) => {
    const debt = await getDebt(tx, kind, id);
    if (debt.status === "void") return;
    if (debt.docId) {
      throw new AppError(
        `${cfg[kind].label} ini berasal dari ${kind === "receivable" ? "penjualan" : "pembelian"} ${debt.docNumber}. Batalkan transaksinya.`,
      );
    }
    await voidDebtRow(tx, kind, id, reason, debt);
  });
}

/** Shared by sale/purchase voids: refuses when money was already paid against it. */
export async function voidDebtRow(
  ctx: ServiceCtx,
  kind: DebtKind,
  id: string,
  reason: string,
  debt?: Awaited<ReturnType<typeof getDebt>>,
) {
  const c = cfg[kind];
  const d = debt ?? (await getDebt(ctx, kind, id));
  if (d.paid > 0) {
    throw new AppError(
      `${c.label} ${d.contactName} sudah dibayar ${formatMoney(d.paid, ctx.currency)}. Batalkan pembayarannya terlebih dahulu.`,
    );
  }
  await ctx.db
    .update(c.table)
    .set({ voidedAt: new Date(), voidedBy: ctx.userId, voidReason: reason })
    .where(eq(c.table.id, id));
  await logActivity(ctx, {
    action: `${kind}.voided`,
    entityType: kind,
    entityId: id,
    entityLabel: d.contactName,
    before: { amount: d.amount },
    after: { reason },
  });
}

/** Finds the debt a sale/purchase created, if any. */
export async function findDebtByDoc(ctx: ServiceCtx, kind: DebtKind, docId: string) {
  const c = cfg[kind];
  const [row] = await ctx.db
    .select({ id: c.table.id })
    .from(c.table)
    .where(and(eq(c.table.storeId, ctx.storeId), eq(c.docCol, docId), isNull(c.table.voidedAt)));
  return row?.id;
}

// ───────────────────────────── Summary ─────────────────────────────

export async function debtSummary(ctx: ServiceCtx, kind: DebtKind, reminderDays = 3) {
  const c = cfg[kind];
  const offset = await getStoreOffset(ctx);
  const today = toLocalDateString(new Date(), offset);
  const soon = toLocalDateString(new Date(Date.now() + reminderDays * 86_400_000), offset);
  const paid = paidExpr(kind);
  const open = and(eq(c.table.storeId, ctx.storeId), isNull(c.table.voidedAt), sql`${c.table.amount} > ${paid}`);

  const [[agg], due] = await Promise.all([
    ctx.db
      .select({
        remaining: sql<number>`coalesce(sum(${c.table.amount} - ${paid}), 0)::bigint`,
        count: sql<number>`count(*)::int`,
        overdue: sql<number>`count(*) filter (where ${c.table.dueDate} < ${today})::int`,
      })
      .from(c.table)
      .where(open),
    ctx.db
      .select({
        id: c.table.id,
        contactName: c.contacts.name,
        remaining: sql<number>`(${c.table.amount} - ${paid})::bigint`,
        dueDate: c.table.dueDate,
      })
      .from(c.table)
      .innerJoin(c.contacts, eq(c.contacts.id, c.contactCol))
      .where(and(open, sql`${c.table.dueDate} <= ${soon}`))
      .orderBy(asc(c.table.dueDate))
      .limit(5),
  ]);
  return {
    remaining: Number(agg.remaining),
    count: agg.count,
    overdue: agg.overdue,
    dueSoon: due.map((d) => ({ ...d, remaining: Number(d.remaining), overdue: !!d.dueDate && d.dueDate < today })),
  };
}
