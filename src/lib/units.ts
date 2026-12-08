export interface UnitDef {
  name: string;
  /** Base units contained in one of this unit. The base unit itself is 1. */
  factor: number;
}

/** Converts a quantity in some unit into base units. Integers only, so stock never drifts. */
export function toBaseQty(qty: number, factor: number): number {
  if (!Number.isInteger(qty) || !Number.isInteger(factor) || factor < 1) {
    throw new Error("Jumlah dan faktor satuan harus bilangan bulat");
  }
  const result = qty * factor;
  if (!Number.isSafeInteger(result)) throw new Error("Jumlah terlalu besar");
  return result;
}

/**
 * Human readable stock: 125 base pcs with dus=120 and bungkus=12 → "1 dus 5 pcs".
 * Falls back to "<n> <base unit>" when there are no larger units.
 */
export function formatQty(baseQty: number, baseUnit: string, units: UnitDef[] = []): string {
  const sorted = [...units].filter((u) => u.factor > 1).sort((a, b) => b.factor - a.factor);
  if (baseQty <= 0 || sorted.length === 0) return `${baseQty.toLocaleString("id-ID")} ${baseUnit}`;
  const parts: string[] = [];
  let rest = baseQty;
  for (const unit of sorted) {
    const count = Math.floor(rest / unit.factor);
    if (count > 0) {
      parts.push(`${count.toLocaleString("id-ID")} ${unit.name}`);
      rest -= count * unit.factor;
    }
  }
  if (rest > 0 || parts.length === 0) parts.push(`${rest.toLocaleString("id-ID")} ${baseUnit}`);
  return parts.join(" ");
}

export type StockStatus = "out" | "low" | "ok";

export function stockStatus(stockQty: number, minStock: number): StockStatus {
  if (stockQty <= 0) return "out";
  if (stockQty <= minStock) return "low";
  return "ok";
}

export const stockStatusLabel: Record<StockStatus, string> = {
  ok: "Tersedia",
  low: "Stok menipis",
  out: "Habis",
};
