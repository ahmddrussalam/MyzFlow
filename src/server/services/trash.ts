import { and, count, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { formatMoney } from "@/lib/money";
import {
  cashCategories,
  cashEntries,
  customers,
  inventoryMovements,
  payables,
  productCategories,
  productUnits,
  products,
  purchaseItems,
  purchases,
  receivables,
  saleItems,
  sales,
  suppliers,
  users,
} from "../db/schema";
import { AppError, parseInput } from "../errors";
import { inTx, logActivity, type ServiceCtx } from "./context";

/*
 * The trash holds master data and manual cash entries: things whose removal
 * has no knock-on effect on stock or money. Sales and purchases are voided
 * instead (see PROJECT_SPEC K5), so they never appear here.
 */
export const trashTypes = ["category", "product", "customer", "supplier", "income", "expense"] as const;
export type TrashType = (typeof trashTypes)[number];

export const trashTypeLabel: Record<TrashType, string> = {
  category: "Kategori",
  product: "Produk",
  customer: "Pelanggan",
  supplier: "Supplier",
  income: "Pemasukan",
  expense: "Pengeluaran",
};

export interface TrashItem {
  type: TrashType;
  id: string;
  label: string;
  detail: string | null;
  deletedAt: Date;
  deletedBy: string | null;
}

export async function listTrash(ctx: ServiceCtx, type?: TrashType): Promise<TrashItem[]> {
  const want = (t: TrashType) => !type || type === t;
  const tasks: Array<Promise<TrashItem[]>> = [];
  const deletedBy = users.name;

  if (want("category")) {
    tasks.push(
      ctx.db
        .select({ id: productCategories.id, label: productCategories.name, deletedAt: productCategories.deletedAt, deletedBy })
        .from(productCategories)
        .leftJoin(users, eq(users.id, productCategories.deletedBy))
        .where(and(eq(productCategories.storeId, ctx.storeId), isNotNull(productCategories.deletedAt)))
        .then((rows) => rows.map((r) => ({ ...r, type: "category" as const, detail: null, deletedAt: r.deletedAt! }))),
    );
  }
  if (want("product")) {
    tasks.push(
      ctx.db
        .select({
          id: products.id,
          label: products.name,
          detail: sql<string>`'Stok ' || ${products.stockQty} || ' ' || ${products.baseUnit}`,
          deletedAt: products.deletedAt,
          deletedBy,
        })
        .from(products)
        .leftJoin(users, eq(users.id, products.deletedBy))
        .where(and(eq(products.storeId, ctx.storeId), isNotNull(products.deletedAt)))
        .then((rows) => rows.map((r) => ({ ...r, type: "product" as const, deletedAt: r.deletedAt! }))),
    );
  }
  for (const [t, table] of [
    ["customer", customers],
    ["supplier", suppliers],
  ] as const) {
    if (!want(t)) continue;
    tasks.push(
      ctx.db
        .select({ id: table.id, label: table.name, detail: table.phone, deletedAt: table.deletedAt, deletedBy })
        .from(table)
        .leftJoin(users, eq(users.id, table.deletedBy))
        .where(and(eq(table.storeId, ctx.storeId), isNotNull(table.deletedAt)))
        .then((rows) => rows.map((r) => ({ ...r, type: t, deletedAt: r.deletedAt! }))),
    );
  }
  if (want("income") || want("expense")) {
    tasks.push(
      ctx.db
        .select({
          id: cashEntries.id,
          direction: cashEntries.direction,
          label: cashCategories.name,
          amount: cashEntries.amount,
          description: cashEntries.description,
          deletedAt: cashEntries.deletedAt,
          deletedBy,
        })
        .from(cashEntries)
        .innerJoin(cashCategories, eq(cashCategories.id, cashEntries.categoryId))
        .leftJoin(users, eq(users.id, cashEntries.deletedBy))
        .where(and(eq(cashEntries.storeId, ctx.storeId), isNotNull(cashEntries.deletedAt)))
        .then((rows) =>
          rows
            .map((r) => ({
              type: (r.direction === "in" ? "income" : "expense") as TrashType,
              id: r.id,
              label: `${r.label} – ${formatMoney(r.amount, ctx.currency)}`,
              detail: r.description,
              deletedAt: r.deletedAt!,
              deletedBy: r.deletedBy,
            }))
            .filter((r) => want(r.type)),
        ),
    );
  }

  const all = (await Promise.all(tasks)).flat();
  return all.sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime());
}

const itemSchema = z.object({ type: z.enum(trashTypes), id: z.uuid() });

export async function restoreFromTrash(ctx: ServiceCtx, rawInput: unknown) {
  const { type, id } = parseInput(itemSchema, rawInput);
  return inTx(ctx, async (tx) => {
    const s = tx.storeId;
    let label = "";
    switch (type) {
      case "category": {
        const [c] = await tx.db
          .select()
          .from(productCategories)
          .where(and(eq(productCategories.id, id), eq(productCategories.storeId, s), isNotNull(productCategories.deletedAt)));
        if (!c) throw new AppError("Data tidak ada di Sampah");
        const [{ n }] = await tx.db
          .select({ n: count() })
          .from(productCategories)
          .where(
            and(
              eq(productCategories.storeId, s),
              isNull(productCategories.deletedAt),
              sql`lower(${productCategories.name}) = lower(${c.name})`,
            ),
          );
        if (n > 0) throw new AppError(`Sudah ada kategori aktif bernama "${c.name}". Ganti namanya dulu.`);
        await tx.db.update(productCategories).set({ deletedAt: null, deletedBy: null }).where(eq(productCategories.id, id));
        label = c.name;
        break;
      }
      case "product": {
        const [p] = await tx.db
          .select({ name: products.name, sku: products.sku, catDeleted: productCategories.deletedAt, catName: productCategories.name })
          .from(products)
          .innerJoin(productCategories, eq(productCategories.id, products.categoryId))
          .where(and(eq(products.id, id), eq(products.storeId, s), isNotNull(products.deletedAt)));
        if (!p) throw new AppError("Data tidak ada di Sampah");
        if (p.catDeleted) throw new AppError(`Kategori "${p.catName}" masih di Sampah. Pulihkan kategorinya terlebih dahulu.`);
        if (p.sku) {
          const [{ n }] = await tx.db
            .select({ n: count() })
            .from(products)
            .where(and(eq(products.storeId, s), isNull(products.deletedAt), sql`lower(${products.sku}) = lower(${p.sku})`));
          if (n > 0) throw new AppError(`Kode barang "${p.sku}" sudah dipakai produk lain.`);
        }
        await tx.db.update(products).set({ deletedAt: null, deletedBy: null }).where(eq(products.id, id));
        label = p.name;
        break;
      }
      case "customer":
      case "supplier": {
        const table = type === "customer" ? customers : suppliers;
        const [row] = await tx.db
          .update(table)
          .set({ deletedAt: null, deletedBy: null })
          .where(and(eq(table.id, id), eq(table.storeId, s), isNotNull(table.deletedAt)))
          .returning({ name: table.name });
        if (!row) throw new AppError("Data tidak ada di Sampah");
        label = row.name;
        break;
      }
      case "income":
      case "expense": {
        const [row] = await tx.db
          .update(cashEntries)
          .set({ deletedAt: null, deletedBy: null })
          .where(
            and(
              eq(cashEntries.id, id),
              eq(cashEntries.storeId, s),
              eq(cashEntries.direction, type === "income" ? "in" : "out"),
              isNotNull(cashEntries.deletedAt),
            ),
          )
          .returning({ amount: cashEntries.amount });
        if (!row) throw new AppError("Data tidak ada di Sampah");
        label = formatMoney(row.amount, tx.currency);
        break;
      }
    }
    await logActivity(tx, { action: `${type}.restored`, entityType: type, entityId: id, entityLabel: label });
  });
}

/**
 * Permanent delete. Refused for anything a transaction still points at, so
 * history and reports never lose rows they depend on.
 */
export async function purgeFromTrash(ctx: ServiceCtx, rawInput: unknown) {
  const { type, id } = parseInput(itemSchema, rawInput);
  return inTx(ctx, async (tx) => {
    const s = tx.storeId;
    const used = async (q: Promise<Array<{ n: number }>>) => (await q)[0].n > 0;
    let label = "";
    switch (type) {
      case "category": {
        const [c] = await tx.db
          .select()
          .from(productCategories)
          .where(and(eq(productCategories.id, id), eq(productCategories.storeId, s), isNotNull(productCategories.deletedAt)));
        if (!c) throw new AppError("Data tidak ada di Sampah");
        if (await used(tx.db.select({ n: count() }).from(products).where(eq(products.categoryId, id)))) {
          throw new AppError("Kategori masih dipakai produk (termasuk yang di Sampah). Hapus permanen produknya dulu.");
        }
        await tx.db.delete(productCategories).where(eq(productCategories.id, id));
        label = c.name;
        break;
      }
      case "product": {
        const [p] = await tx.db
          .select()
          .from(products)
          .where(and(eq(products.id, id), eq(products.storeId, s), isNotNull(products.deletedAt)));
        if (!p) throw new AppError("Data tidak ada di Sampah");
        if (
          (await used(tx.db.select({ n: count() }).from(saleItems).where(eq(saleItems.productId, id)))) ||
          (await used(tx.db.select({ n: count() }).from(purchaseItems).where(eq(purchaseItems.productId, id))))
        ) {
          throw new AppError(
            "Produk ini ada di riwayat penjualan/pembelian, jadi tidak bisa dihapus permanen. Biarkan di Sampah agar laporan tetap utuh.",
          );
        }
        await tx.db.delete(inventoryMovements).where(eq(inventoryMovements.productId, id));
        await tx.db.delete(productUnits).where(eq(productUnits.productId, id));
        await tx.db.delete(products).where(eq(products.id, id));
        label = p.name;
        break;
      }
      case "customer": {
        const [c] = await tx.db
          .select()
          .from(customers)
          .where(and(eq(customers.id, id), eq(customers.storeId, s), isNotNull(customers.deletedAt)));
        if (!c) throw new AppError("Data tidak ada di Sampah");
        if (
          (await used(tx.db.select({ n: count() }).from(sales).where(eq(sales.customerId, id)))) ||
          (await used(tx.db.select({ n: count() }).from(receivables).where(eq(receivables.customerId, id))))
        ) {
          throw new AppError("Pelanggan ini ada di riwayat transaksi, jadi tidak bisa dihapus permanen.");
        }
        await tx.db.delete(customers).where(eq(customers.id, id));
        label = c.name;
        break;
      }
      case "supplier": {
        const [c] = await tx.db
          .select()
          .from(suppliers)
          .where(and(eq(suppliers.id, id), eq(suppliers.storeId, s), isNotNull(suppliers.deletedAt)));
        if (!c) throw new AppError("Data tidak ada di Sampah");
        if (
          (await used(tx.db.select({ n: count() }).from(purchases).where(eq(purchases.supplierId, id)))) ||
          (await used(tx.db.select({ n: count() }).from(payables).where(eq(payables.supplierId, id))))
        ) {
          throw new AppError("Supplier ini ada di riwayat transaksi, jadi tidak bisa dihapus permanen.");
        }
        await tx.db.delete(suppliers).where(eq(suppliers.id, id));
        label = c.name;
        break;
      }
      case "income":
      case "expense": {
        const [row] = await tx.db
          .delete(cashEntries)
          .where(
            and(
              eq(cashEntries.id, id),
              eq(cashEntries.storeId, s),
              eq(cashEntries.sourceType, "manual"),
              eq(cashEntries.direction, type === "income" ? "in" : "out"),
              isNotNull(cashEntries.deletedAt),
            ),
          )
          .returning({ amount: cashEntries.amount });
        if (!row) throw new AppError("Data tidak ada di Sampah");
        label = formatMoney(row.amount, tx.currency);
        break;
      }
    }
    await logActivity(tx, { action: `${type}.purged`, entityType: type, entityId: id, entityLabel: label });
  });
}
