import { and, asc, eq, ilike, isNull, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { customers, payables, payablePayments, receivablePayments, receivables, suppliers } from "../db/schema";
import { AppError, assertFound, parseInput } from "../errors";
import { inTx, logActivity, type ServiceCtx } from "./context";
import { likePattern, zOptionalText, qualified } from "./shared";

export type ContactKind = "customer" | "supplier";

const tables = { customer: customers, supplier: suppliers } as const;
const kindLabel = { customer: "Pelanggan", supplier: "Supplier" } as const;

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(80),
  phone: z
    .string()
    .trim()
    .max(20)
    .regex(/^[0-9+\-\s()]*$/, "Nomor telepon hanya boleh angka, spasi, +, -")
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  note: zOptionalText(300),
});

/**
 * Contacts with their outstanding balance (unpaid receivables for customers,
 * unpaid payables for suppliers), computed from the ledgers, never stored.
 */
export async function listContacts(ctx: ServiceCtx, kind: ContactKind, q?: string) {
  const t = tables[kind];
  const where: SQL[] = [eq(t.storeId, ctx.storeId), isNull(t.deletedAt)];
  if (q?.trim()) where.push(ilike(t.name, likePattern(q.trim())));
  const outstanding =
    kind === "customer"
      ? sql<number>`coalesce((
          select sum(r.amount - coalesce((select sum(p.amount) from ${receivablePayments} p
                                          where p.receivable_id = r.id and p.voided_at is null), 0))
          from ${receivables} r where r.customer_id = ${qualified(customers.id)} and r.voided_at is null), 0)::bigint`
      : sql<number>`coalesce((
          select sum(r.amount - coalesce((select sum(p.amount) from ${payablePayments} p
                                          where p.payable_id = r.id and p.voided_at is null), 0))
          from ${payables} r where r.supplier_id = ${qualified(suppliers.id)} and r.voided_at is null), 0)::bigint`;

  const rows = await ctx.db
    .select({ id: t.id, name: t.name, phone: t.phone, note: t.note, outstanding })
    .from(t)
    .where(and(...where))
    .orderBy(asc(t.name));
  return rows.map((r) => ({ ...r, outstanding: Number(r.outstanding) }));
}

export async function listContactOptions(ctx: ServiceCtx, kind: ContactKind) {
  const t = tables[kind];
  return ctx.db
    .select({ id: t.id, name: t.name, phone: t.phone })
    .from(t)
    .where(and(eq(t.storeId, ctx.storeId), isNull(t.deletedAt)))
    .orderBy(asc(t.name));
}

export async function getContact(ctx: ServiceCtx, kind: ContactKind, id: string) {
  const t = tables[kind];
  const [row] = await ctx.db
    .select()
    .from(t)
    .where(and(eq(t.id, id), eq(t.storeId, ctx.storeId)));
  return row;
}

/** Throws unless the contact exists in this store and is not in the trash. */
export async function assertActiveContact(ctx: ServiceCtx, kind: ContactKind, id: string) {
  const row = await getContact(ctx, kind, id);
  if (!row || row.deletedAt) throw new AppError(`${kindLabel[kind]} tidak ditemukan`);
  return row;
}

export async function createContact(ctx: ServiceCtx, kind: ContactKind, rawInput: unknown) {
  const input = parseInput(contactSchema, rawInput);
  return inTx(ctx, async (tx) => {
    const t = tables[kind];
    const [row] = await tx.db
      .insert(t)
      .values({ storeId: tx.storeId, ...input })
      .returning();
    await logActivity(tx, {
      action: `${kind}.created`,
      entityType: kind,
      entityId: row.id,
      entityLabel: row.name,
      after: input,
    });
    return row;
  });
}

export async function updateContact(ctx: ServiceCtx, kind: ContactKind, id: string, rawInput: unknown) {
  const input = parseInput(contactSchema, rawInput);
  return inTx(ctx, async (tx) => {
    const t = tables[kind];
    const before = assertFound(await getContact(tx, kind, id), kindLabel[kind]);
    if (before.deletedAt) throw new AppError(`${kindLabel[kind]} ada di Sampah`);
    await tx.db
      .update(t)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(t.id, id));
    await logActivity(tx, {
      action: `${kind}.updated`,
      entityType: kind,
      entityId: id,
      entityLabel: input.name,
      before: { name: before.name, phone: before.phone, note: before.note },
      after: input,
    });
  });
}

export async function deleteContact(ctx: ServiceCtx, kind: ContactKind, id: string) {
  return inTx(ctx, async (tx) => {
    const t = tables[kind];
    const row = assertFound(await getContact(tx, kind, id), kindLabel[kind]);
    if (row.deletedAt) return;
    const [balance] = (await listContacts(tx, kind)).filter((c) => c.id === id);
    if (balance && balance.outstanding > 0) {
      throw new AppError(
        `${kindLabel[kind]} "${row.name}" masih punya ${kind === "customer" ? "piutang" : "utang"} yang belum lunas.`,
      );
    }
    await tx.db
      .update(t)
      .set({ deletedAt: new Date(), deletedBy: tx.userId })
      .where(eq(t.id, id));
    await logActivity(tx, { action: `${kind}.deleted`, entityType: kind, entityId: id, entityLabel: row.name });
  });
}
