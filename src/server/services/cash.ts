import { and, asc, count, desc, eq, gte, ilike, isNull, lt, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { parseLocalDate, parseLocalDateTime } from "@/lib/dates";
import type { CashSource, PaymentMethod } from "@/lib/labels";
import { cashCategories, cashEntries, payablePayments, receivablePayments, storeSettings, users } from "../db/schema";
import { AppError, assertFound, parseInput } from "../errors";
import { inTx, logActivity, type ServiceCtx } from "./context";
import { likePattern, pageOf, qualified, zId, zOptionalText, zPaymentMethod, zPositiveMoney } from "./shared";

export type Direction = "in" | "out";
export type SystemCategoryKey = "sale" | "receivable_payment" | "purchase" | "payable_payment";

/** Entries that count: not voided (by their source) and not in the trash. */
export const activeCash = () => and(isNull(cashEntries.voidedAt), isNull(cashEntries.deletedAt))!;

export async function getStoreOffset(ctx: ServiceCtx): Promise<number> {
  const [row] = await ctx.db
    .select({ offset: storeSettings.timezoneOffsetMin })
    .from(storeSettings)
    .where(eq(storeSettings.storeId, ctx.storeId));
  return row?.offset ?? 420;
}

/** Parses an optional "YYYY-MM-DDTHH:mm" (store-local) into a UTC Date; defaults to now. */
export async function resolveOccurredAt(ctx: ServiceCtx, value: string | null | undefined): Promise<Date> {
  if (!value) return new Date();
  const date = parseLocalDateTime(value, await getStoreOffset(ctx));
  if (!date) throw new AppError("Tanggal & waktu tidak valid", { occurredAt: "Tanggal tidak valid" });
  if (date.getTime() > Date.now() + 86_400_000) {
    throw new AppError("Tanggal tidak boleh lebih dari besok", { occurredAt: "Tanggal terlalu jauh di depan" });
  }
  return date;
}

// ───────────────────────────── Categories ─────────────────────────────

export async function listCashCategories(ctx: ServiceCtx, direction?: Direction) {
  const where: SQL[] = [eq(cashCategories.storeId, ctx.storeId), isNull(cashCategories.deletedAt)];
  if (direction) where.push(eq(cashCategories.direction, direction));
  return ctx.db
    .select({
      id: cashCategories.id,
      direction: cashCategories.direction,
      name: cashCategories.name,
      systemKey: cashCategories.systemKey,
      countsAsRevenue: cashCategories.countsAsRevenue,
      isOperating: cashCategories.isOperating,
    })
    .from(cashCategories)
    .where(and(...where))
    .orderBy(asc(cashCategories.direction), sql`${cashCategories.systemKey} is null`, asc(cashCategories.name));
}

async function systemCategoryId(ctx: ServiceCtx, key: SystemCategoryKey) {
  const [row] = await ctx.db
    .select({ id: cashCategories.id })
    .from(cashCategories)
    .where(and(eq(cashCategories.storeId, ctx.storeId), eq(cashCategories.systemKey, key)));
  if (!row) throw new AppError(`Kategori kas sistem "${key}" tidak ditemukan`);
  return row.id;
}

export const cashCategorySchema = z.object({
  direction: z.enum(["in", "out"]),
  name: z.string().trim().min(1, "Nama kategori wajib diisi").max(60),
  countsAsRevenue: z.coerce.boolean().default(false),
  isOperating: z.coerce.boolean().default(false),
});

async function assertCashCategoryNameFree(ctx: ServiceCtx, direction: Direction, name: string, exceptId?: string) {
  const rows = await ctx.db
    .select({ id: cashCategories.id })
    .from(cashCategories)
    .where(
      and(
        eq(cashCategories.storeId, ctx.storeId),
        eq(cashCategories.direction, direction),
        isNull(cashCategories.deletedAt),
        sql`lower(${cashCategories.name}) = lower(${name})`,
      ),
    );
  if (rows.some((r) => r.id !== exceptId)) throw new AppError(`Kategori "${name}" sudah ada`, { name: "Sudah ada" });
}

export async function createCashCategory(ctx: ServiceCtx, rawInput: unknown) {
  const input = parseInput(cashCategorySchema, rawInput);
  return inTx(ctx, async (tx) => {
    await assertCashCategoryNameFree(tx, input.direction, input.name);
    const [row] = await tx.db
      .insert(cashCategories)
      .values({
        storeId: tx.storeId,
        direction: input.direction,
        name: input.name,
        // A flag only makes sense on its own side of the cash book.
        countsAsRevenue: input.direction === "in" && input.countsAsRevenue,
        isOperating: input.direction === "out" && input.isOperating,
      })
      .returning();
    await logActivity(tx, {
      action: "cash_category.created",
      entityType: "cash_category",
      entityId: row.id,
      entityLabel: row.name,
      after: input,
    });
    return row;
  });
}

async function getCashCategory(ctx: ServiceCtx, id: string) {
  const [row] = await ctx.db
    .select()
    .from(cashCategories)
    .where(and(eq(cashCategories.id, id), eq(cashCategories.storeId, ctx.storeId)));
  return row;
}

export async function updateCashCategory(ctx: ServiceCtx, id: string, rawInput: unknown) {
  const input = parseInput(cashCategorySchema.omit({ direction: true }), rawInput);
  return inTx(ctx, async (tx) => {
    const before = assertFound(await getCashCategory(tx, id), "Kategori");
    if (before.deletedAt) throw new AppError("Kategori ada di Sampah");
    if (before.systemKey) throw new AppError("Kategori sistem tidak bisa diubah");
    await assertCashCategoryNameFree(tx, before.direction, input.name, id);
    const after = {
      name: input.name,
      countsAsRevenue: before.direction === "in" && input.countsAsRevenue,
      isOperating: before.direction === "out" && input.isOperating,
    };
    await tx.db.update(cashCategories).set(after).where(eq(cashCategories.id, id));
    await logActivity(tx, {
      action: "cash_category.updated",
      entityType: "cash_category",
      entityId: id,
      entityLabel: input.name,
      before: { name: before.name, countsAsRevenue: before.countsAsRevenue, isOperating: before.isOperating },
      after,
    });
  });
}

export async function deleteCashCategory(ctx: ServiceCtx, id: string) {
  return inTx(ctx, async (tx) => {
    const cat = assertFound(await getCashCategory(tx, id), "Kategori");
    if (cat.systemKey) throw new AppError("Kategori sistem tidak bisa dihapus");
    if (cat.deletedAt) return;
    // Existing entries keep pointing at it (and keep its name); it just can't be picked anymore.
    await tx.db
      .update(cashCategories)
      .set({ deletedAt: new Date(), deletedBy: tx.userId })
      .where(eq(cashCategories.id, id));
    await logActivity(tx, { action: "cash_category.deleted", entityType: "cash_category", entityId: id, entityLabel: cat.name });
  });
}

// ───────────────────────────── Automatic postings ─────────────────────────────

export interface PostCashInput {
  direction: Direction;
  amount: number;
  method: PaymentMethod;
  systemKey: SystemCategoryKey;
  occurredAt: Date;
  description: string;
  sourceType: Exclude<CashSource, "manual">;
  sourceId: string;
}

/** Called by sales, purchases and debt payments, inside their transaction. */
export async function postCashEntry(ctx: ServiceCtx, input: PostCashInput) {
  if (input.amount <= 0) return;
  await ctx.db.insert(cashEntries).values({
    storeId: ctx.storeId,
    direction: input.direction,
    amount: input.amount,
    method: input.method,
    categoryId: await systemCategoryId(ctx, input.systemKey),
    occurredAt: input.occurredAt,
    description: input.description,
    sourceType: input.sourceType,
    sourceId: input.sourceId,
    createdBy: ctx.userId,
  });
}

/** Marks every cash entry produced by a source as void (when the source is voided). */
export async function voidCashBySource(ctx: ServiceCtx, sourceType: Exclude<CashSource, "manual">, sourceId: string) {
  await ctx.db
    .update(cashEntries)
    .set({ voidedAt: new Date(), voidedBy: ctx.userId })
    .where(
      and(
        eq(cashEntries.storeId, ctx.storeId),
        eq(cashEntries.sourceType, sourceType),
        eq(cashEntries.sourceId, sourceId),
        isNull(cashEntries.voidedAt),
      ),
    );
}

// ───────────────────────────── Manual entries ─────────────────────────────

export const cashEntrySchema = z.object({
  amount: zPositiveMoney("Nominal"),
  categoryId: zId("Kategori"),
  method: zPaymentMethod,
  occurredAt: z.string().optional().nullable(),
  description: zOptionalText(300),
});

async function assertManualCategory(ctx: ServiceCtx, direction: Direction, categoryId: string) {
  const cat = await getCashCategory(ctx, categoryId);
  if (!cat || cat.deletedAt || cat.direction !== direction) {
    throw new AppError("Kategori tidak valid", { categoryId: "Pilih kategori" });
  }
  if (cat.systemKey) {
    const hint =
      cat.systemKey === "purchase"
        ? "Gunakan menu Pembelian agar stok dan utang ikut tercatat."
        : "Kategori ini diisi otomatis oleh sistem.";
    throw new AppError(`Kategori "${cat.name}" tidak bisa dipakai di catatan manual. ${hint}`, {
      categoryId: hint,
    });
  }
  return cat;
}

export async function createCashEntry(ctx: ServiceCtx, direction: Direction, rawInput: unknown) {
  const input = parseInput(cashEntrySchema, rawInput);
  return inTx(ctx, async (tx) => {
    const cat = await assertManualCategory(tx, direction, input.categoryId);
    const occurredAt = await resolveOccurredAt(tx, input.occurredAt);
    const [row] = await tx.db
      .insert(cashEntries)
      .values({
        storeId: tx.storeId,
        direction,
        amount: input.amount,
        method: input.method,
        categoryId: cat.id,
        occurredAt,
        description: input.description,
        sourceType: "manual",
        createdBy: tx.userId,
      })
      .returning();
    await logActivity(tx, {
      action: direction === "in" ? "income.created" : "expense.created",
      entityType: direction === "in" ? "income" : "expense",
      entityId: row.id,
      entityLabel: `${cat.name}${input.description ? ` – ${input.description}` : ""}`,
      after: { amount: input.amount, category: cat.name, method: input.method, description: input.description },
    });
    return row;
  });
}

async function getManualEntry(ctx: ServiceCtx, id: string) {
  const [row] = await ctx.db
    .select()
    .from(cashEntries)
    .where(and(eq(cashEntries.id, id), eq(cashEntries.storeId, ctx.storeId)));
  if (!row) throw new AppError("Catatan tidak ditemukan");
  if (row.sourceType !== "manual") {
    throw new AppError("Catatan ini dibuat otomatis. Ubah atau batalkan dari transaksi asalnya.");
  }
  return row;
}

export async function updateCashEntry(ctx: ServiceCtx, id: string, rawInput: unknown) {
  const input = parseInput(cashEntrySchema, rawInput);
  return inTx(ctx, async (tx) => {
    const before = await getManualEntry(tx, id);
    if (before.deletedAt) throw new AppError("Catatan ada di Sampah");
    const cat = await assertManualCategory(tx, before.direction, input.categoryId);
    const occurredAt = await resolveOccurredAt(tx, input.occurredAt);
    await tx.db
      .update(cashEntries)
      .set({
        amount: input.amount,
        method: input.method,
        categoryId: cat.id,
        occurredAt,
        description: input.description,
        updatedAt: new Date(),
      })
      .where(eq(cashEntries.id, id));
    await logActivity(tx, {
      action: before.direction === "in" ? "income.updated" : "expense.updated",
      entityType: before.direction === "in" ? "income" : "expense",
      entityId: id,
      entityLabel: cat.name,
      before: {
        amount: before.amount,
        method: before.method,
        occurredAt: before.occurredAt,
        description: before.description,
      },
      after: { amount: input.amount, method: input.method, occurredAt, description: input.description },
    });
  });
}

export async function deleteCashEntry(ctx: ServiceCtx, id: string) {
  return inTx(ctx, async (tx) => {
    const row = await getManualEntry(tx, id);
    if (row.deletedAt) return;
    await tx.db
      .update(cashEntries)
      .set({ deletedAt: new Date(), deletedBy: tx.userId })
      .where(eq(cashEntries.id, id));
    await logActivity(tx, {
      action: row.direction === "in" ? "income.deleted" : "expense.deleted",
      entityType: row.direction === "in" ? "income" : "expense",
      entityId: id,
      entityLabel: row.description ?? undefined,
      before: { amount: row.amount },
    });
  });
}

export async function getCashEntry(ctx: ServiceCtx, id: string) {
  const [row] = await ctx.db
    .select()
    .from(cashEntries)
    .where(and(eq(cashEntries.id, id), eq(cashEntries.storeId, ctx.storeId)));
  return row;
}

export const cashListSchema = z.object({
  categoryId: z.uuid().optional().catch(undefined),
  method: zPaymentMethod.optional().catch(undefined),
  from: z.string().optional().catch(undefined),
  to: z.string().optional().catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
  page: z.coerce.number().optional().catch(undefined),
});

export async function listCashEntries(
  ctx: ServiceCtx,
  direction: Direction,
  rawQuery: z.input<typeof cashListSchema> = {},
) {
  const query = cashListSchema.parse(rawQuery);
  const offset = await getStoreOffset(ctx);
  const { limit, offset: skip, page } = pageOf(query.page);
  const where: SQL[] = [eq(cashEntries.storeId, ctx.storeId), eq(cashEntries.direction, direction), activeCash()];
  if (query.categoryId) where.push(eq(cashEntries.categoryId, query.categoryId));
  if (query.method) where.push(eq(cashEntries.method, query.method));
  const from = query.from ? parseLocalDate(query.from, offset) : null;
  const to = query.to ? parseLocalDate(query.to, offset) : null;
  if (from) where.push(gte(cashEntries.occurredAt, from));
  if (to) where.push(lt(cashEntries.occurredAt, new Date(to.getTime() + 86_400_000)));
  if (query.q) where.push(ilike(cashEntries.description, likePattern(query.q)));

  const [rows, [agg]] = await Promise.all([
    ctx.db
      .select({
        id: cashEntries.id,
        amount: cashEntries.amount,
        method: cashEntries.method,
        occurredAt: cashEntries.occurredAt,
        description: cashEntries.description,
        sourceType: cashEntries.sourceType,
        sourceId: cashEntries.sourceId,
        // For debt payments, the receivable/payable they belong to (for linking).
        sourceParentId: sql<string | null>`case ${cashEntries.sourceType}
          when 'receivable_payment' then (select rp.receivable_id from ${receivablePayments} rp where rp.id = ${qualified(cashEntries.sourceId)})
          when 'payable_payment' then (select pp.payable_id from ${payablePayments} pp where pp.id = ${qualified(cashEntries.sourceId)})
          end`,
        categoryId: cashEntries.categoryId,
        categoryName: cashCategories.name,
        userName: users.name,
      })
      .from(cashEntries)
      .innerJoin(cashCategories, eq(cashCategories.id, cashEntries.categoryId))
      .leftJoin(users, eq(users.id, cashEntries.createdBy))
      .where(and(...where))
      .orderBy(desc(cashEntries.occurredAt), desc(cashEntries.id))
      .limit(limit)
      .offset(skip),
    ctx.db
      .select({ total: count(), sum: sql<number>`coalesce(sum(${cashEntries.amount}), 0)::bigint` })
      .from(cashEntries)
      .where(and(...where)),
  ]);
  return {
    rows,
    total: agg.total,
    sum: Number(agg.sum),
    page,
    pageCount: Math.max(1, Math.ceil(agg.total / limit)),
  };
}

/** Cash balance = Σ in − Σ out of active entries, overall and per payment method. */
export async function getCashBalance(ctx: ServiceCtx, until?: Date) {
  const where: SQL[] = [eq(cashEntries.storeId, ctx.storeId), activeCash()];
  if (until) where.push(lt(cashEntries.occurredAt, until));
  const rows = await ctx.db
    .select({
      method: cashEntries.method,
      balance: sql<number>`coalesce(sum(case when ${cashEntries.direction} = 'in' then ${cashEntries.amount} else -${cashEntries.amount} end), 0)::bigint`,
    })
    .from(cashEntries)
    .where(and(...where))
    .groupBy(cashEntries.method);
  const byMethod: Record<PaymentMethod, number> = { cash: 0, transfer: 0, qris: 0 };
  for (const r of rows) byMethod[r.method] = Number(r.balance);
  return { total: byMethod.cash + byMethod.transfer + byMethod.qris, byMethod };
}
