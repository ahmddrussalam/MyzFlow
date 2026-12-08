import { getTableName, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { z } from "zod";

export const MAX_MONEY = 1_000_000_000_000; // Rp 1 triliun: far above any UMKM figure, far below bigint limits.

export const zMoney = (label = "Nominal") =>
  z.coerce
    .number({ error: `${label} harus berupa angka` })
    .int(`${label} harus bilangan bulat`)
    .min(0, `${label} tidak boleh negatif`)
    .max(MAX_MONEY, `${label} terlalu besar`);

export const zPositiveMoney = (label = "Nominal") => zMoney(label).min(1, `${label} harus lebih dari 0`);

export const zQty = (label = "Jumlah") =>
  z.coerce
    .number({ error: `${label} harus berupa angka` })
    .int(`${label} harus bilangan bulat`)
    .min(1, `${label} minimal 1`)
    .max(10_000_000, `${label} terlalu besar`);

export const zId = (label = "Data") => z.uuid(`${label} tidak valid`);

/** Optional free text: trims, and turns "" into null. */
export const zOptionalText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter`)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

export const zDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal tidak valid")
  .optional()
  .nullable()
  .transform((v) => (v ? v : null));

export const zPaymentMethod = z.enum(["cash", "transfer", "qris"], { error: "Metode pembayaran tidak valid" });

export const PAGE_SIZE = 20;

export function pageOf(page: number | undefined) {
  const p = Math.max(1, Math.floor(Number(page) || 1));
  return { limit: PAGE_SIZE, offset: (p - 1) * PAGE_SIZE, page: p };
}

/** Escapes LIKE wildcards in user search input. */
export function likePattern(q: string) {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/**
 * Always-qualified column reference ("table"."column") for raw correlated
 * subqueries. Drizzle prints bare "id" when the outer query has no joins,
 * which Postgres would resolve to the INNER table: a silent wrong answer.
 */
export function qualified(col: AnyPgColumn) {
  return sql.raw(`"${getTableName(col.table)}"."${col.name}"`);
}
