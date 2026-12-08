import { and, asc, count, desc, eq, gte, isNull, lt, sql } from "drizzle-orm";
import { eachLocalDate, toLocalDateString, type Period } from "@/lib/dates";
import {
  activityLogs,
  cashCategories,
  cashEntries,
  productCategories,
  products,
  saleItems,
  sales,
  users,
} from "../db/schema";
import { activeCash, getCashBalance, getStoreOffset } from "./cash";
import type { ServiceCtx } from "./context";
import { qualified } from "./shared";
import { debtSummary } from "./debts";

/** Local calendar bucket ("YYYY-MM-DD" or "YYYY-MM") of a timestamptz column. */
function localBucket(col: unknown, offsetMin: number, unit: "day" | "month") {
  const fmt = unit === "day" ? "YYYY-MM-DD" : "YYYY-MM";
  return sql<string>`to_char((${col} at time zone 'UTC') + make_interval(mins => ${offsetMin}::int), ${fmt})`;
}

/**
 * Every figure follows PROJECT_SPEC §4.3. Omzet (sales value) and cash are
 * reported separately: a sale on credit is omzet today and cash later.
 */
export async function getFinancialReport(ctx: ServiceCtx, period: Period) {
  const offset = await getStoreOffset(ctx);
  const inSales = and(
    eq(sales.storeId, ctx.storeId),
    eq(sales.status, "completed"),
    gte(sales.occurredAt, period.from),
    lt(sales.occurredAt, period.to),
  );
  const inCash = and(
    eq(cashEntries.storeId, ctx.storeId),
    activeCash(),
    gte(cashEntries.occurredAt, period.from),
    lt(cashEntries.occurredAt, period.to),
  );
  const spanDays = (period.to.getTime() - period.from.getTime()) / 86_400_000;
  const unit: "day" | "month" = spanDays > 62 ? "month" : "day";

  const [
    [salesAgg],
    [hppAgg],
    [cashAgg],
    salesSeries,
    cashSeries,
    topProducts,
    slowProducts,
    byCategory,
    receivable,
    payable,
  ] = await Promise.all([
    ctx.db
      .select({
        total: sql<number>`coalesce(sum(${sales.total}), 0)::bigint`,
        discount: sql<number>`coalesce(sum(${sales.discount}), 0)::bigint`,
        count: count(),
        unpaid: sql<number>`coalesce(sum(${sales.total} - ${sales.paid}), 0)::bigint`,
      })
      .from(sales)
      .where(inSales),
    ctx.db
      .select({ hpp: sql<number>`coalesce(sum(${saleItems.costTotal}), 0)::bigint` })
      .from(saleItems)
      .innerJoin(sales, eq(sales.id, saleItems.saleId))
      .where(inSales),
    ctx.db
      .select({
        cashIn: sql<number>`coalesce(sum(${cashEntries.amount}) filter (where ${cashEntries.direction} = 'in'), 0)::bigint`,
        cashOut: sql<number>`coalesce(sum(${cashEntries.amount}) filter (where ${cashEntries.direction} = 'out'), 0)::bigint`,
        otherRevenue: sql<number>`coalesce(sum(${cashEntries.amount}) filter (where ${cashEntries.direction} = 'in' and ${cashCategories.countsAsRevenue}), 0)::bigint`,
        operating: sql<number>`coalesce(sum(${cashEntries.amount}) filter (where ${cashEntries.direction} = 'out' and ${cashCategories.isOperating}), 0)::bigint`,
      })
      .from(cashEntries)
      .innerJoin(cashCategories, eq(cashCategories.id, cashEntries.categoryId))
      .where(inCash),
    ctx.db
      .select({
        bucket: localBucket(sales.occurredAt, offset, unit),
        total: sql<number>`sum(${sales.total})::bigint`,
        count: sql<number>`count(*)::int`,
      })
      .from(sales)
      .where(inSales)
      .groupBy(sql`1`),
    ctx.db
      .select({
        bucket: localBucket(cashEntries.occurredAt, offset, unit),
        cashIn: sql<number>`coalesce(sum(${cashEntries.amount}) filter (where ${cashEntries.direction} = 'in'), 0)::bigint`,
        cashOut: sql<number>`coalesce(sum(${cashEntries.amount}) filter (where ${cashEntries.direction} = 'out'), 0)::bigint`,
      })
      .from(cashEntries)
      .where(inCash)
      .groupBy(sql`1`),
    ctx.db
      .select({
        productId: saleItems.productId,
        name: products.name,
        baseUnit: products.baseUnit,
        qty: sql<number>`sum(${saleItems.baseQty})::int`,
        revenue: sql<number>`sum(${saleItems.subtotal})::bigint`,
        profit: sql<number>`sum(${saleItems.subtotal} - ${saleItems.costTotal})::bigint`,
      })
      .from(saleItems)
      .innerJoin(sales, eq(sales.id, saleItems.saleId))
      .innerJoin(products, eq(products.id, saleItems.productId))
      .where(inSales)
      .groupBy(saleItems.productId, products.name, products.baseUnit)
      .orderBy(desc(sql`sum(${saleItems.subtotal})`))
      .limit(5),
    // Least sold: active products ranked by units sold in the period, zero included.
    ctx.db
      .select({
        productId: products.id,
        name: products.name,
        baseUnit: products.baseUnit,
        stockQty: products.stockQty,
        qty: sql<number>`coalesce((
          select sum(si.base_qty) from ${saleItems} si join ${sales} s on s.id = si.sale_id
          where si.product_id = ${qualified(products.id)} and s.status = 'completed'
            and s.occurred_at >= ${period.from} and s.occurred_at < ${period.to}), 0)::int`,
      })
      .from(products)
      .where(and(eq(products.storeId, ctx.storeId), isNull(products.deletedAt)))
      .orderBy(sql`5 asc`, asc(products.name))
      .limit(5),
    ctx.db
      .select({
        direction: cashEntries.direction,
        name: cashCategories.name,
        total: sql<number>`sum(${cashEntries.amount})::bigint`,
      })
      .from(cashEntries)
      .innerJoin(cashCategories, eq(cashCategories.id, cashEntries.categoryId))
      .where(inCash)
      .groupBy(cashEntries.direction, cashCategories.name)
      .orderBy(desc(sql`sum(${cashEntries.amount})`)),
    debtSummary(ctx, "receivable"),
    debtSummary(ctx, "payable"),
  ]);

  const omzet = Number(salesAgg.total);
  const hpp = Number(hppAgg.hpp);
  const grossProfit = omzet - hpp;
  const otherRevenue = Number(cashAgg.otherRevenue);
  const operating = Number(cashAgg.operating);
  const cashIn = Number(cashAgg.cashIn);
  const cashOut = Number(cashAgg.cashOut);

  // Fill every bucket so charts have no gaps.
  // Stop at today: future days of "this month" would only draw a flat line.
  const todayLocal = toLocalDateString(new Date(), offset);
  const buckets = (unit === "day" ? eachLocalDate(period, offset) : monthsBetween(period.fromDate, period.toDate)).filter(
    (b) => b <= todayLocal.slice(0, b.length),
  );
  const salesMap = new Map(salesSeries.map((r) => [r.bucket, r]));
  const cashMap = new Map(cashSeries.map((r) => [r.bucket, r]));
  const series = buckets.map((b) => ({
    bucket: b,
    sales: Number(salesMap.get(b)?.total ?? 0),
    transactions: salesMap.get(b)?.count ?? 0,
    cashIn: Number(cashMap.get(b)?.cashIn ?? 0),
    cashOut: Number(cashMap.get(b)?.cashOut ?? 0),
  }));

  return {
    period,
    unit,
    omzet,
    discount: Number(salesAgg.discount),
    salesCount: salesAgg.count,
    unpaidSales: Number(salesAgg.unpaid),
    hpp,
    grossProfit,
    otherRevenue,
    operatingExpenses: operating,
    netProfit: grossProfit + otherRevenue - operating,
    cashIn,
    cashOut,
    netCash: cashIn - cashOut,
    series,
    topProducts: topProducts.map((p) => ({ ...p, revenue: Number(p.revenue), profit: Number(p.profit) })),
    slowProducts,
    incomeByCategory: byCategory.filter((c) => c.direction === "in").map((c) => ({ name: c.name, total: Number(c.total) })),
    expenseByCategory: byCategory.filter((c) => c.direction === "out").map((c) => ({ name: c.name, total: Number(c.total) })),
    receivable,
    payable,
  };
}

export type FinancialReport = Awaited<ReturnType<typeof getFinancialReport>>;

function monthsBetween(fromDate: string, toDate: string) {
  const out: string[] = [];
  let [y, m] = fromDate.split("-").map(Number);
  const [ty, tm] = toDate.split("-").map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

export async function getInventorySummary(ctx: ServiceCtx) {
  const active = and(eq(products.storeId, ctx.storeId), isNull(products.deletedAt));
  const [[agg], lowList] = await Promise.all([
    ctx.db
      .select({
        products: count(),
        low: sql<number>`count(*) filter (where ${products.stockQty} > 0 and ${products.stockQty} <= ${products.minStock})::int`,
        out: sql<number>`count(*) filter (where ${products.stockQty} = 0)::int`,
        stockValue: sql<number>`coalesce(sum(${products.stockQty}::bigint * ${products.buyPrice}), 0)::bigint`,
      })
      .from(products)
      .where(active),
    ctx.db
      .select({
        id: products.id,
        name: products.name,
        categoryName: productCategories.name,
        stockQty: products.stockQty,
        minStock: products.minStock,
        baseUnit: products.baseUnit,
      })
      .from(products)
      .innerJoin(productCategories, eq(productCategories.id, products.categoryId))
      .where(and(active, sql`${products.stockQty} <= ${products.minStock}`))
      .orderBy(asc(products.stockQty), asc(products.name))
      .limit(6),
  ]);
  return { ...agg, stockValue: Number(agg.stockValue), lowList };
}

export async function getDashboard(ctx: ServiceCtx, period: Period) {
  const [report, balance, inventory, recentSales, recentActivity] = await Promise.all([
    getFinancialReport(ctx, period),
    getCashBalance(ctx),
    getInventorySummary(ctx),
    ctx.db
      .select({
        id: sales.id,
        number: sales.number,
        occurredAt: sales.occurredAt,
        total: sales.total,
        paid: sales.paid,
        status: sales.status,
      })
      .from(sales)
      .where(eq(sales.storeId, ctx.storeId))
      .orderBy(desc(sales.occurredAt))
      .limit(6),
    ctx.db
      .select({
        id: activityLogs.id,
        action: activityLogs.action,
        entityType: activityLogs.entityType,
        entityLabel: activityLogs.entityLabel,
        createdAt: activityLogs.createdAt,
        userName: users.name,
      })
      .from(activityLogs)
      .leftJoin(users, eq(users.id, activityLogs.userId))
      .where(eq(activityLogs.storeId, ctx.storeId))
      .orderBy(desc(activityLogs.createdAt))
      .limit(6),
  ]);
  return { report, balance, inventory, recentSales, recentActivity };
}
