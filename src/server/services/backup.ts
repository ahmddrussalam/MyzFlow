import { eq } from "drizzle-orm";
import {
  activityLogs,
  cashCategories,
  cashEntries,
  customers,
  inventoryMovements,
  payablePayments,
  payables,
  productCategories,
  productUnits,
  products,
  purchaseItems,
  purchases,
  receivablePayments,
  receivables,
  saleItems,
  sales,
  storeSettings,
  stores,
  suppliers,
} from "../db/schema";
import type { ServiceCtx } from "./context";

export const BACKUP_VERSION = 1;

/**
 * Full JSON snapshot of one store. Account data (password hashes, sessions)
 * is deliberately excluded.
 */
export async function exportStoreData(ctx: ServiceCtx) {
  const s = ctx.storeId;
  const tables = {
    store: stores,
    settings: storeSettings,
    productCategories,
    products,
    productUnits,
    inventoryMovements,
    customers,
    suppliers,
    sales,
    saleItems,
    purchases,
    purchaseItems,
    receivables,
    receivablePayments,
    payables,
    payablePayments,
    cashCategories,
    cashEntries,
    activityLogs,
  } as const;

  const data: Record<string, unknown[]> = {};
  for (const [key, table] of Object.entries(tables)) {
    const col = "storeId" in table ? table.storeId : (table as typeof stores).id;
    data[key] = await ctx.db.select().from(table as typeof products).where(eq(col as typeof products.storeId, s));
  }
  return { app: "MyzFlow", version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data };
}

/**
 * RFC 4180 CSV with a UTF-8 BOM so Excel shows Indonesian text correctly.
 * Text starting with = + - @ (or a tab/CR) gets a leading ' so spreadsheets
 * treat it as text, not a formula (CSV/formula injection). Numbers are untouched.
 */
export function toCsv<T extends Record<string, unknown>>(rows: T[], columns: Array<{ key: keyof T; label: string }>) {
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return "";
    let s = v instanceof Date ? v.toISOString() : String(v);
    if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [columns.map((c) => esc(c.label)).join(",")];
  for (const row of rows) lines.push(columns.map((c) => esc(row[c.key])).join(","));
  return "﻿" + lines.join("\r\n");
}
