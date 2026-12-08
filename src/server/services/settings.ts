import { and, desc, eq, type SQL, count } from "drizzle-orm";
import { z } from "zod";
import { activityLogs, cashEntries, payables, products, purchases, receivables, sales, storeSettings, stores, users } from "../db/schema";
import { AppError, parseInput } from "../errors";
import { inTx, logActivity, type ServiceCtx } from "./context";
import { pageOf, zOptionalText } from "./shared";

export const storeProfileSchema = z.object({
  name: z.string().trim().min(2, "Nama toko minimal 2 karakter").max(80),
  address: zOptionalText(300),
  phone: zOptionalText(20),
});

export async function updateStoreProfile(ctx: ServiceCtx, rawInput: unknown) {
  const input = parseInput(storeProfileSchema, rawInput);
  return inTx(ctx, async (tx) => {
    const [before] = await tx.db
      .select({ name: stores.name, address: stores.address, phone: stores.phone })
      .from(stores)
      .where(eq(stores.id, tx.storeId));
    await tx.db
      .update(stores)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(stores.id, tx.storeId));
    await logActivity(tx, {
      action: "settings.store_updated",
      entityType: "settings",
      entityId: tx.storeId,
      entityLabel: input.name,
      before,
      after: input,
    });
  });
}

export const preferencesSchema = z.object({
  currency: z.enum(["IDR", "USD"], { error: "Mata uang tidak valid" }).optional(),
  timezoneOffsetMin: z.coerce.number().refine((v) => [420, 480, 540].includes(v), "Zona waktu tidak valid"),
  dateFormat: z.enum(["dd/MM/yyyy", "yyyy-MM-dd", "d MMM yyyy"]),
  defaultMinStock: z.coerce.number().int().min(0).max(1_000_000),
  receiptFooter: zOptionalText(200),
});

export async function updatePreferences(ctx: ServiceCtx, rawInput: unknown) {
  const input = parseInput(preferencesSchema, rawInput);
  return inTx(ctx, async (tx) => {
    const [before] = await tx.db.select().from(storeSettings).where(eq(storeSettings.storeId, tx.storeId));
    if (input.currency && input.currency !== before.currency) {
      // Amounts are stored as integers in the currency's minor unit, so switching
      // currency on existing data would silently change every price and balance.
      if (await storeHasMoneyData(tx)) {
        throw new AppError(
          "Mata uang tidak bisa diganti karena toko sudah punya barang atau transaksi. Pilih mata uang saat toko masih kosong.",
          { currency: "Sudah ada data" },
          "currency_locked",
        );
      }
    }
    await tx.db
      .update(storeSettings)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(storeSettings.storeId, tx.storeId));
    await logActivity(tx, {
      action: "settings.preferences_updated",
      entityType: "settings",
      entityId: tx.storeId,
      entityLabel: "Preferensi",
      before: {
        timezoneOffsetMin: before.timezoneOffsetMin,
        dateFormat: before.dateFormat,
        defaultMinStock: before.defaultMinStock,
        receiptFooter: before.receiptFooter,
        currency: before.currency,
      },
      after: input,
    });
  });
}

/** True once the store has anything priced: products or any money record. */
export async function storeHasMoneyData(ctx: ServiceCtx) {
  const s = ctx.storeId;
  for (const table of [products, sales, purchases, cashEntries, receivables, payables] as const) {
    const [{ n }] = await ctx.db.select({ n: count() }).from(table).where(eq(table.storeId, s));
    if (n > 0) return true;
  }
  return false;
}

export const activityListSchema = z.object({
  entityType: z.string().max(40).optional().catch(undefined),
  page: z.coerce.number().optional().catch(undefined),
});

export async function listActivity(ctx: ServiceCtx, rawQuery: z.input<typeof activityListSchema> = {}) {
  const query = activityListSchema.parse(rawQuery);
  const { limit, offset, page } = pageOf(query.page);
  const where: SQL[] = [eq(activityLogs.storeId, ctx.storeId)];
  if (query.entityType) where.push(eq(activityLogs.entityType, query.entityType));
  const [rows, [{ total }]] = await Promise.all([
    ctx.db
      .select({
        id: activityLogs.id,
        action: activityLogs.action,
        entityType: activityLogs.entityType,
        entityId: activityLogs.entityId,
        entityLabel: activityLogs.entityLabel,
        before: activityLogs.before,
        after: activityLogs.after,
        createdAt: activityLogs.createdAt,
        userName: users.name,
      })
      .from(activityLogs)
      .leftJoin(users, eq(users.id, activityLogs.userId))
      .where(and(...where))
      .orderBy(desc(activityLogs.createdAt), desc(activityLogs.id))
      .limit(limit)
      .offset(offset),
    ctx.db.select({ total: count() }).from(activityLogs).where(and(...where)),
  ]);
  return { rows, total, page, pageCount: Math.max(1, Math.ceil(total / limit)) };
}
