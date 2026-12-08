import { and, asc, count, desc, eq, ilike, inArray, isNull, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { formatQty, toBaseQty } from "@/lib/units";
import {
  inventoryMovements,
  productCategories,
  productUnits,
  products,
  users,
} from "../db/schema";
import { AppError, assertFound, parseInput } from "../errors";
import { inTx, logActivity, type ServiceCtx } from "./context";
import { likePattern, pageOf, zId, zMoney, zOptionalText } from "./shared";

type MovementType = (typeof inventoryMovements.$inferInsert)["type"];

// ───────────────────────────── Stock ledger ─────────────────────────────

export interface StockMovementInput {
  productId: string;
  /** Signed change in BASE units. */
  change: number;
  type: MovementType;
  reason?: string | null;
  refType?: string | null;
  refId?: string | null;
  /** When it happened (a sale/purchase time). Defaults to now. */
  at?: Date;
}

/**
 * The ONLY way stock changes. In one statement it applies the change if (and
 * only if) the result stays ≥ 0, then writes the ledger row with before/after.
 * Must be called inside a transaction together with whatever caused it.
 */
export async function applyStockMovement(ctx: ServiceCtx, input: StockMovementInput) {
  if (!Number.isInteger(input.change) || input.change === 0) {
    throw new AppError("Perubahan stok harus bilangan bulat dan tidak nol");
  }
  const [row] = await ctx.db
    .update(products)
    .set({ stockQty: sql`${products.stockQty} + ${input.change}`, updatedAt: new Date() })
    .where(
      and(
        eq(products.id, input.productId),
        eq(products.storeId, ctx.storeId),
        sql`${products.stockQty} + ${input.change} >= 0`,
      ),
    )
    .returning({ stockQty: products.stockQty });

  if (!row) {
    const [p] = await ctx.db
      .select({ name: products.name, stockQty: products.stockQty, baseUnit: products.baseUnit })
      .from(products)
      .where(and(eq(products.id, input.productId), eq(products.storeId, ctx.storeId)));
    if (!p) throw new AppError("Produk tidak ditemukan");
    throw new AppError(`Stok ${p.name} tidak cukup (tersisa ${formatQty(p.stockQty, p.baseUnit)})`);
  }

  await ctx.db.insert(inventoryMovements).values({
    storeId: ctx.storeId,
    productId: input.productId,
    type: input.type,
    qtyChange: input.change,
    qtyBefore: row.stockQty - input.change,
    qtyAfter: row.stockQty,
    reason: input.reason ?? null,
    refType: input.refType ?? null,
    refId: input.refId ?? null,
    createdBy: ctx.userId,
    createdAt: input.at ?? new Date(),
  });
  return { qtyAfter: row.stockQty };
}

// ───────────────────────────── Categories ─────────────────────────────

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Nama kategori wajib diisi").max(60, "Maksimal 60 karakter"),
  description: zOptionalText(300),
});

async function assertCategoryNameFree(ctx: ServiceCtx, name: string, exceptId?: string) {
  const rows = await ctx.db
    .select({ id: productCategories.id })
    .from(productCategories)
    .where(
      and(
        eq(productCategories.storeId, ctx.storeId),
        isNull(productCategories.deletedAt),
        sql`lower(${productCategories.name}) = lower(${name})`,
      ),
    );
  if (rows.some((r) => r.id !== exceptId)) {
    throw new AppError(`Kategori "${name}" sudah ada`, { name: "Nama kategori sudah dipakai" });
  }
}

export async function listCategories(ctx: ServiceCtx) {
  return ctx.db
    .select({
      id: productCategories.id,
      name: productCategories.name,
      description: productCategories.description,
      productCount: sql<number>`count(${products.id})::int`,
      outCount: sql<number>`count(${products.id}) filter (where ${products.stockQty} = 0)::int`,
      lowCount: sql<number>`count(${products.id}) filter (where ${products.stockQty} > 0 and ${products.stockQty} <= ${products.minStock})::int`,
    })
    .from(productCategories)
    .leftJoin(products, and(eq(products.categoryId, productCategories.id), isNull(products.deletedAt)))
    .where(and(eq(productCategories.storeId, ctx.storeId), isNull(productCategories.deletedAt)))
    .groupBy(productCategories.id)
    .orderBy(asc(productCategories.name));
}

export async function createCategory(ctx: ServiceCtx, rawInput: unknown) {
  const input = parseInput(categorySchema, rawInput);
  return inTx(ctx, async (tx) => {
    await assertCategoryNameFree(tx, input.name);
    const [row] = await tx.db
      .insert(productCategories)
      .values({ storeId: tx.storeId, ...input })
      .returning();
    await logActivity(tx, {
      action: "category.created",
      entityType: "category",
      entityId: row.id,
      entityLabel: row.name,
      after: input,
    });
    return row;
  });
}

async function getCategoryRow(ctx: ServiceCtx, id: string) {
  const [row] = await ctx.db
    .select()
    .from(productCategories)
    .where(and(eq(productCategories.id, id), eq(productCategories.storeId, ctx.storeId)));
  return row;
}

export async function updateCategory(ctx: ServiceCtx, id: string, rawInput: unknown) {
  const input = parseInput(categorySchema, rawInput);
  return inTx(ctx, async (tx) => {
    const before = assertFound(await getCategoryRow(tx, id), "Kategori");
    if (before.deletedAt) throw new AppError("Kategori ada di Sampah");
    await assertCategoryNameFree(tx, input.name, id);
    await tx.db
      .update(productCategories)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(productCategories.id, id));
    await logActivity(tx, {
      action: "category.updated",
      entityType: "category",
      entityId: id,
      entityLabel: input.name,
      before: { name: before.name, description: before.description },
      after: input,
    });
  });
}

export async function deleteCategory(ctx: ServiceCtx, id: string) {
  return inTx(ctx, async (tx) => {
    const cat = assertFound(await getCategoryRow(tx, id), "Kategori");
    if (cat.deletedAt) return;
    const [{ n }] = await tx.db
      .select({ n: count() })
      .from(products)
      .where(and(eq(products.categoryId, id), isNull(products.deletedAt)));
    if (n > 0) {
      throw new AppError(
        `Kategori "${cat.name}" masih berisi ${n} produk. Pindahkan atau hapus produknya terlebih dahulu.`,
      );
    }
    await tx.db
      .update(productCategories)
      .set({ deletedAt: new Date(), deletedBy: tx.userId })
      .where(eq(productCategories.id, id));
    await logActivity(tx, { action: "category.deleted", entityType: "category", entityId: id, entityLabel: cat.name });
  });
}

// ───────────────────────────── Products ─────────────────────────────

const unitSchema = z.object({
  name: z.string().trim().min(1, "Nama satuan wajib diisi").max(20),
  factor: z.coerce.number().int("Isi satuan harus bilangan bulat").min(2, "Isi satuan minimal 2").max(100_000),
  sellPrice: zMoney("Harga jual satuan"),
});

const productBase = z.object({
  categoryId: zId("Kategori"),
  name: z.string().trim().min(1, "Nama produk wajib diisi").max(120),
  sku: zOptionalText(40),
  baseUnit: z.string().trim().min(1, "Satuan dasar wajib diisi").max(20),
  buyPrice: zMoney("Harga beli"),
  sellPrice: zMoney("Harga jual"),
  minStock: z.coerce.number().int().min(0, "Stok minimum tidak boleh negatif").max(10_000_000),
  description: zOptionalText(1000),
  units: z.array(unitSchema).max(5, "Maksimal 5 satuan tambahan").default([]),
});

function checkUnits<T extends z.infer<typeof productBase>>(v: T, refine: z.RefinementCtx) {
  const names = new Set<string>([v.baseUnit.toLowerCase()]);
  v.units.forEach((u, i) => {
    const key = u.name.toLowerCase();
    if (names.has(key)) {
      refine.addIssue({ code: "custom", message: `Satuan "${u.name}" dobel`, path: ["units", i, "name"] });
    }
    names.add(key);
  });
}

export const productSchema = productBase.superRefine(checkUnits);
export const createProductSchema = productBase
  .extend({
    openingStock: z.coerce.number().int().min(0, "Stok awal tidak boleh negatif").max(10_000_000).default(0),
  })
  .superRefine(checkUnits);

async function assertProductRefs(ctx: ServiceCtx, categoryId: string, sku: string | null, exceptId?: string) {
  const cat = await getCategoryRow(ctx, categoryId);
  if (!cat || cat.deletedAt) throw new AppError("Kategori tidak ditemukan", { categoryId: "Pilih kategori" });
  if (sku) {
    const rows = await ctx.db
      .select({ id: products.id })
      .from(products)
      .where(
        and(eq(products.storeId, ctx.storeId), isNull(products.deletedAt), sql`lower(${products.sku}) = lower(${sku})`),
      );
    if (rows.some((r) => r.id !== exceptId)) {
      throw new AppError(`Kode barang "${sku}" sudah dipakai`, { sku: "Kode sudah dipakai produk lain" });
    }
  }
}

export async function createProduct(ctx: ServiceCtx, rawInput: unknown) {
  const { units, openingStock, ...input } = parseInput(createProductSchema, rawInput);
  return inTx(ctx, async (tx) => {
    await assertProductRefs(tx, input.categoryId, input.sku);
    const [row] = await tx.db
      .insert(products)
      .values({ storeId: tx.storeId, ...input, stockQty: 0 })
      .returning();
    if (units.length) {
      await tx.db.insert(productUnits).values(units.map((u) => ({ ...u, storeId: tx.storeId, productId: row.id })));
    }
    if (openingStock > 0) {
      await applyStockMovement(tx, {
        productId: row.id,
        change: openingStock,
        type: "opening",
        reason: "Stok awal",
      });
    }
    await logActivity(tx, {
      action: "product.created",
      entityType: "product",
      entityId: row.id,
      entityLabel: row.name,
      after: { ...input, units, openingStock },
    });
    return row;
  });
}

export async function updateProduct(ctx: ServiceCtx, id: string, rawInput: unknown) {
  const { units, ...input } = parseInput(productSchema, rawInput);
  return inTx(ctx, async (tx) => {
    const before = assertFound(await getProduct(tx, id), "Produk");
    if (before.deletedAt) throw new AppError("Produk ada di Sampah");
    await assertProductRefs(tx, input.categoryId, input.sku, id);
    await tx.db
      .update(products)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(products.id, id), eq(products.storeId, tx.storeId)));
    // Sale and purchase lines snapshot unit name and factor, so units can be replaced freely.
    await tx.db.delete(productUnits).where(eq(productUnits.productId, id));
    if (units.length) {
      await tx.db.insert(productUnits).values(units.map((u) => ({ ...u, storeId: tx.storeId, productId: id })));
    }
    await logActivity(tx, {
      action: "product.updated",
      entityType: "product",
      entityId: id,
      entityLabel: input.name,
      before: pickProductFields(before),
      after: { ...input, units },
    });
  });
}

function pickProductFields(p: NonNullable<Awaited<ReturnType<typeof getProduct>>>) {
  return {
    categoryId: p.categoryId,
    name: p.name,
    sku: p.sku,
    baseUnit: p.baseUnit,
    buyPrice: p.buyPrice,
    sellPrice: p.sellPrice,
    minStock: p.minStock,
    description: p.description,
    units: p.units.map(({ name, factor, sellPrice }) => ({ name, factor, sellPrice })),
  };
}

export async function deleteProduct(ctx: ServiceCtx, id: string) {
  return inTx(ctx, async (tx) => {
    const p = assertFound(await getProduct(tx, id), "Produk");
    if (p.deletedAt) return;
    await tx.db
      .update(products)
      .set({ deletedAt: new Date(), deletedBy: tx.userId })
      .where(eq(products.id, id));
    await logActivity(tx, {
      action: "product.deleted",
      entityType: "product",
      entityId: id,
      entityLabel: p.name,
      before: { stockQty: p.stockQty },
    });
  });
}

export async function getProduct(ctx: ServiceCtx, id: string) {
  const [row] = await ctx.db
    .select({
      id: products.id,
      categoryId: products.categoryId,
      categoryName: productCategories.name,
      name: products.name,
      sku: products.sku,
      baseUnit: products.baseUnit,
      buyPrice: products.buyPrice,
      sellPrice: products.sellPrice,
      stockQty: products.stockQty,
      minStock: products.minStock,
      description: products.description,
      createdAt: products.createdAt,
      updatedAt: products.updatedAt,
      deletedAt: products.deletedAt,
    })
    .from(products)
    .innerJoin(productCategories, eq(productCategories.id, products.categoryId))
    .where(and(eq(products.id, id), eq(products.storeId, ctx.storeId)));
  if (!row) return undefined;
  const units = await ctx.db
    .select({ id: productUnits.id, name: productUnits.name, factor: productUnits.factor, sellPrice: productUnits.sellPrice })
    .from(productUnits)
    .where(eq(productUnits.productId, id))
    .orderBy(asc(productUnits.factor));
  return { ...row, units };
}

export const productListSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  categoryId: z.uuid().optional().catch(undefined),
  status: z.enum(["all", "ok", "low", "out"]).optional().catch(undefined),
  sort: z.enum(["name", "-name", "stock", "-stock", "price", "-price", "-updated"]).optional().catch(undefined),
  page: z.coerce.number().optional().catch(undefined),
});

export type ProductListQuery = z.input<typeof productListSchema>;

export async function listProducts(ctx: ServiceCtx, rawQuery: ProductListQuery = {}) {
  const query = productListSchema.parse(rawQuery);
  const { limit, offset, page } = pageOf(query.page);
  const where: SQL[] = [eq(products.storeId, ctx.storeId), isNull(products.deletedAt)];
  if (query.q) {
    const pattern = likePattern(query.q);
    where.push(or(ilike(products.name, pattern), ilike(products.sku, pattern))!);
  }
  if (query.categoryId) where.push(eq(products.categoryId, query.categoryId));
  if (query.status === "out") where.push(eq(products.stockQty, 0));
  if (query.status === "low") where.push(sql`${products.stockQty} > 0 and ${products.stockQty} <= ${products.minStock}`);
  if (query.status === "ok") where.push(sql`${products.stockQty} > ${products.minStock}`);

  const order = {
    name: asc(products.name),
    "-name": desc(products.name),
    stock: asc(products.stockQty),
    "-stock": desc(products.stockQty),
    price: asc(products.sellPrice),
    "-price": desc(products.sellPrice),
    "-updated": desc(products.updatedAt),
  }[query.sort ?? "name"];

  const [rows, [{ total }]] = await Promise.all([
    ctx.db
      .select({
        id: products.id,
        name: products.name,
        sku: products.sku,
        categoryId: products.categoryId,
        categoryName: productCategories.name,
        baseUnit: products.baseUnit,
        buyPrice: products.buyPrice,
        sellPrice: products.sellPrice,
        stockQty: products.stockQty,
        minStock: products.minStock,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .innerJoin(productCategories, eq(productCategories.id, products.categoryId))
      .where(and(...where))
      .orderBy(order, asc(products.id))
      .limit(limit)
      .offset(offset),
    ctx.db.select({ total: count() }).from(products).where(and(...where)),
  ]);

  const unitsByProduct = await getUnitsFor(ctx, rows.map((r) => r.id));
  return {
    rows: rows.map((r) => ({ ...r, units: unitsByProduct.get(r.id) ?? [] })),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getUnitsFor(ctx: ServiceCtx, productIds: string[]) {
  const map = new Map<string, Array<{ name: string; factor: number; sellPrice: number }>>();
  if (!productIds.length) return map;
  const units = await ctx.db
    .select({
      productId: productUnits.productId,
      name: productUnits.name,
      factor: productUnits.factor,
      sellPrice: productUnits.sellPrice,
    })
    .from(productUnits)
    .where(and(eq(productUnits.storeId, ctx.storeId), inArray(productUnits.productId, productIds)))
    .orderBy(asc(productUnits.factor));
  for (const u of units) {
    const list = map.get(u.productId) ?? [];
    list.push({ name: u.name, factor: u.factor, sellPrice: u.sellPrice });
    map.set(u.productId, list);
  }
  return map;
}

/** Lightweight list for pickers (sales / purchase forms). */
export async function listProductOptions(ctx: ServiceCtx) {
  const rows = await ctx.db
    .select({
      id: products.id,
      name: products.name,
      sku: products.sku,
      categoryName: productCategories.name,
      baseUnit: products.baseUnit,
      buyPrice: products.buyPrice,
      sellPrice: products.sellPrice,
      stockQty: products.stockQty,
    })
    .from(products)
    .innerJoin(productCategories, eq(productCategories.id, products.categoryId))
    .where(and(eq(products.storeId, ctx.storeId), isNull(products.deletedAt)))
    .orderBy(asc(products.name));
  const units = await getUnitsFor(ctx, rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, units: units.get(r.id) ?? [] }));
}

export type ProductOption = Awaited<ReturnType<typeof listProductOptions>>[number];

// ───────────────────────────── Manual adjustments ─────────────────────────────

export const adjustStockSchema = z.object({
  productId: zId("Produk"),
  mode: z.enum(["add", "remove", "set"], { error: "Jenis penyesuaian tidak valid" }),
  qty: z.coerce.number().int("Jumlah harus bilangan bulat").min(0, "Jumlah tidak boleh negatif").max(10_000_000),
  unitFactor: z.coerce.number().int().min(1).default(1),
  reason: z.string().trim().min(3, "Alasan wajib diisi (minimal 3 karakter)").max(300),
});

export async function adjustStock(ctx: ServiceCtx, rawInput: unknown) {
  const input = parseInput(adjustStockSchema, rawInput);
  return inTx(ctx, async (tx) => {
    const product = assertFound(await getProduct(tx, input.productId), "Produk");
    if (product.deletedAt) throw new AppError("Produk ada di Sampah");
    if (input.unitFactor !== 1 && !product.units.some((u) => u.factor === input.unitFactor)) {
      throw new AppError("Satuan tidak valid untuk produk ini");
    }
    const qtyBase = toBaseQty(input.qty, input.unitFactor);
    // Lock the row so a concurrent sale cannot slip between read and write for "set".
    const [locked] = await tx.db
      .select({ stockQty: products.stockQty })
      .from(products)
      .where(eq(products.id, product.id))
      .for("update");
    const change =
      input.mode === "add" ? qtyBase : input.mode === "remove" ? -qtyBase : qtyBase - locked.stockQty;
    if (change === 0) throw new AppError("Tidak ada perubahan stok");
    const result = await applyStockMovement(tx, {
      productId: product.id,
      change,
      type: "adjustment",
      reason: input.reason,
    });
    await logActivity(tx, {
      action: change > 0 ? "stock.increased" : "stock.decreased",
      entityType: "product",
      entityId: product.id,
      entityLabel: product.name,
      before: { stockQty: locked.stockQty },
      after: { stockQty: result.qtyAfter, reason: input.reason },
    });
    return result;
  });
}

export const movementListSchema = z.object({
  productId: z.uuid().optional().catch(undefined),
  type: z.enum(["opening", "purchase", "purchase_void", "sale", "sale_void", "adjustment"]).optional().catch(undefined),
  page: z.coerce.number().optional().catch(undefined),
});

export async function listMovements(ctx: ServiceCtx, rawQuery: z.input<typeof movementListSchema> = {}) {
  const query = movementListSchema.parse(rawQuery);
  const { limit, offset, page } = pageOf(query.page);
  const where: SQL[] = [eq(inventoryMovements.storeId, ctx.storeId)];
  if (query.productId) where.push(eq(inventoryMovements.productId, query.productId));
  if (query.type) where.push(eq(inventoryMovements.type, query.type));
  const [rows, [{ total }]] = await Promise.all([
    ctx.db
      .select({
        id: inventoryMovements.id,
        productId: inventoryMovements.productId,
        productName: products.name,
        baseUnit: products.baseUnit,
        type: inventoryMovements.type,
        qtyChange: inventoryMovements.qtyChange,
        qtyBefore: inventoryMovements.qtyBefore,
        qtyAfter: inventoryMovements.qtyAfter,
        reason: inventoryMovements.reason,
        refType: inventoryMovements.refType,
        refId: inventoryMovements.refId,
        createdAt: inventoryMovements.createdAt,
        userName: users.name,
      })
      .from(inventoryMovements)
      .innerJoin(products, eq(products.id, inventoryMovements.productId))
      .leftJoin(users, eq(users.id, inventoryMovements.createdBy))
      .where(and(...where))
      .orderBy(desc(inventoryMovements.createdAt), desc(inventoryMovements.id))
      .limit(limit)
      .offset(offset),
    ctx.db.select({ total: count() }).from(inventoryMovements).where(and(...where)),
  ]);
  return { rows, total, page, pageCount: Math.max(1, Math.ceil(total / limit)) };
}
