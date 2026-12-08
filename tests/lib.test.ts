import { describe, expect, it } from "vitest";
import {
  eachLocalDate,
  parseLocalDate,
  parseLocalDateTime,
  resolvePeriod,
  toLocalDateString,
  toLocalDateTimeInput,
} from "@/lib/dates";
import { formatCompactRupiah, formatRupiah, parseRupiahInput } from "@/lib/money";
import { computeSaleTotals, settleChange } from "@/lib/sale-math";
import { formatQty, stockStatus, toBaseQty } from "@/lib/units";

describe("money", () => {
  it("formats rupiah without decimals", () => {
    expect(formatRupiah(1_250_000)).toBe("Rp 1.250.000");
    expect(formatRupiah(0)).toBe("Rp 0");
  });
  it("parses typed input", () => {
    expect(parseRupiahInput("Rp 1.250.000")).toBe(1_250_000);
    expect(parseRupiahInput("")).toBe(0);
  });
  it("compacts axis labels", () => {
    expect(formatCompactRupiah(1_500_000)).toBe("1,5 jt");
    expect(formatCompactRupiah(250_000)).toBe("250 rb");
  });
});

describe("units", () => {
  it("converts to base units with integers only", () => {
    expect(toBaseQty(2, 120)).toBe(240);
    expect(() => toBaseQty(1.5, 10)).toThrow();
  });
  it("formats stock as a unit breakdown", () => {
    const units = [
      { name: "dus", factor: 120 },
      { name: "bungkus", factor: 12 },
    ];
    expect(formatQty(125, "pcs", units)).toBe("1 dus 5 pcs");
    expect(formatQty(144, "pcs", units)).toBe("1 dus 2 bungkus");
    expect(formatQty(0, "pcs", units)).toBe("0 pcs");
    expect(formatQty(155, "ons", [{ name: "kg", factor: 10 }])).toBe("15 kg 5 ons");
  });
  it("derives stock status from the minimum", () => {
    expect(stockStatus(0, 5)).toBe("out");
    expect(stockStatus(5, 5)).toBe("low");
    expect(stockStatus(6, 5)).toBe("ok");
  });
});

describe("cart arithmetic", () => {
  it("applies line and transaction discounts", () => {
    const t = computeSaleTotals(
      [
        { qty: 2, unitPrice: 10_000, discount: 1_000 },
        { qty: 1, unitPrice: 5_000, discount: 0 },
      ],
      2_000,
      [{ amount: 10_000 }],
    );
    expect(t.subtotal).toBe(24_000);
    expect(t.total).toBe(22_000);
    expect(t.remaining).toBe(12_000);
  });
  it("turns surplus cash into change instead of income", () => {
    const r = settleChange([{ method: "cash", amount: 50_000 }], 37_500);
    expect(r.change).toBe(12_500);
    expect(r.payments).toEqual([{ method: "cash", amount: 37_500 }]);
  });
  it("only cash produces change; QRIS overpayment is left for the server to reject", () => {
    const r = settleChange([{ method: "qris", amount: 50_000 }], 37_500);
    expect(r.change).toBe(0);
  });
  it("mixed payment: change comes out of the cash part", () => {
    const r = settleChange(
      [
        { method: "qris", amount: 20_000 },
        { method: "cash", amount: 20_000 },
      ],
      30_000,
    );
    expect(r.change).toBe(10_000);
    expect(r.payments).toEqual([
      { method: "qris", amount: 20_000 },
      { method: "cash", amount: 10_000 },
    ]);
  });
});

describe("dates in the store's time zone (WIB, UTC+7)", () => {
  // 2026-12-08 23:30 WIB = 2026-12-08 16:30 UTC
  const lateEvening = new Date("2026-12-08T16:30:00Z");

  it("puts a late-evening sale on the local day, not the UTC day", () => {
    expect(toLocalDateString(lateEvening, 420)).toBe("2026-12-08");
    expect(toLocalDateString(new Date("2026-12-08T17:30:00Z"), 420)).toBe("2026-12-09");
  });

  it("today runs from local midnight to local midnight", () => {
    const p = resolvePeriod("today", { now: lateEvening, offsetMin: 420 });
    expect(p.from.toISOString()).toBe("2026-12-07T17:00:00.000Z");
    expect(p.to.toISOString()).toBe("2026-12-08T17:00:00.000Z");
  });

  it("weeks start on Monday", () => {
    const p = resolvePeriod("week", { now: lateEvening, offsetMin: 420 }); // Tuesday
    expect(p.fromDate).toBe("2026-12-07");
    expect(p.toDate).toBe("2026-12-13");
    expect(eachLocalDate(p, 420)).toHaveLength(7);
  });

  it("months and years have the right bounds", () => {
    expect(resolvePeriod("month", { now: lateEvening, offsetMin: 420 }).toDate).toBe("2026-12-31");
    const feb = resolvePeriod("month", { now: new Date("2028-02-10T00:00:00Z"), offsetMin: 420 });
    expect(feb.toDate).toBe("2028-02-29"); // leap year
    expect(resolvePeriod("year", { now: lateEvening, offsetMin: 420 }).fromDate).toBe("2026-01-01");
  });

  it("custom ranges are inclusive; invalid ones fall back to this month", () => {
    const p = resolvePeriod("custom", { now: lateEvening, offsetMin: 420, from: "2026-11-01", to: "2026-11-30" });
    expect(p.fromDate).toBe("2026-11-01");
    expect(p.toDate).toBe("2026-11-30");
    expect(resolvePeriod("custom", { now: lateEvening, from: "2026-12-10", to: "2026-12-01" }).preset).toBe("month");
  });

  it("rejects impossible dates and round-trips datetime inputs", () => {
    expect(parseLocalDate("2026-02-31")).toBeNull();
    const d = parseLocalDateTime("2026-12-08T23:30", 420)!;
    expect(d.toISOString()).toBe("2026-12-08T16:30:00.000Z");
    expect(toLocalDateTimeInput(d, 420)).toBe("2026-12-08T23:30");
    expect(parseLocalDateTime("2026-12-08T24:10", 420)).toBeNull();
  });
});
