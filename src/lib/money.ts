/*
 * Money is stored as an integer in the currency's MINOR unit:
 *   IDR → whole rupiah (no decimals in practice), USD → cents.
 * So arithmetic is always integer and never drifts; only display divides.
 * A store picks its currency once (see services/settings.ts).
 */

export type Currency = "IDR" | "USD";
export const currencies: Currency[] = ["IDR", "USD"];

export const currencyMeta: Record<Currency, { decimals: number; locale: string; symbol: string; name: string }> = {
  IDR: { decimals: 0, locale: "id-ID", symbol: "Rp", name: "Rupiah (IDR)" },
  USD: { decimals: 2, locale: "en-US", symbol: "$", name: "US Dollar (USD)" },
};

export function isCurrency(value: unknown): value is Currency {
  return value === "IDR" || value === "USD";
}

const factor = (c: Currency) => 10 ** currencyMeta[c].decimals;

const formatters = new Map<string, Intl.NumberFormat>();
function numberFormat(c: Currency) {
  let f = formatters.get(c);
  if (!f) {
    const m = currencyMeta[c];
    f = new Intl.NumberFormat(m.locale, { minimumFractionDigits: m.decimals, maximumFractionDigits: m.decimals });
    formatters.set(c, f);
  }
  return f;
}

/** 1250000 IDR → "Rp 1.250.000"; 125050 USD → "$1,250.50". */
export function formatMoney(minor: number | null | undefined, currency: Currency = "IDR", opts: { symbol?: boolean } = {}): string {
  const value = (minor ?? 0) / factor(currency);
  const body = numberFormat(currency).format(Math.abs(value));
  const sign = value < 0 ? "-" : "";
  if (opts.symbol === false) return sign + body;
  return currency === "IDR" ? `${sign}Rp ${body}` : `${sign}$${body}`;
}

/** Kept for existing call sites and tests: always Rupiah. */
export function formatRupiah(value: number | null | undefined): string {
  return formatMoney(value, "IDR");
}

/** Compact axis labels: IDR 1.500.000 → "1,5 jt"; USD 150000 (cents) → "$1.5K". */
export function formatCompactMoney(minor: number, currency: Currency = "IDR"): string {
  if (currency === "USD") {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 }).format(minor / 100);
  }
  return formatCompactRupiah(minor);
}

export function formatCompactRupiah(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}${trim(abs / 1_000_000_000)} M`;
  if (abs >= 1_000_000) return `${sign}${trim(abs / 1_000_000)} jt`;
  if (abs >= 1_000) return `${sign}${trim(abs / 1_000)} rb`;
  return `${sign}${abs}`;
}

function trim(n: number) {
  return n.toLocaleString("id-ID", { maximumFractionDigits: 1 });
}

const plain = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
export function formatNumber(value: number): string {
  return plain.format(value);
}

/** Major-unit number for CSV/Excel: 125050 USD → 1250.5, 15000 IDR → 15000. */
export function toMajor(minor: number, currency: Currency): number {
  return minor / factor(currency);
}

/** What a money input shows while typing: IDR "1.250.000", USD "1,250.5". */
export function formatMoneyInput(minor: number, currency: Currency): string {
  if (!minor) return "";
  if (currency === "IDR") return numberFormat("IDR").format(minor);
  const whole = Math.floor(minor / 100);
  const cents = minor % 100;
  return `${new Intl.NumberFormat("en-US").format(whole)}.${String(cents).padStart(2, "0")}`;
}

/**
 * Parses what the user typed into minor units.
 * IDR: digits only ("Rp 1.250.000" → 1250000).
 * USD: "1,250.5" → 125050; at most two decimals; commas are thousands separators.
 */
export function parseMoneyInput(input: string, currency: Currency): number {
  if (currency === "IDR") {
    const digits = input.replace(/[^\d]/g, "");
    return digits ? Number.parseInt(digits, 10) : 0;
  }
  const clean = input.replace(/[^\d.]/g, "");
  if (!clean) return 0;
  const [whole, frac = ""] = clean.split(".");
  const cents = (frac + "00").slice(0, 2);
  return Number.parseInt(whole || "0", 10) * 100 + Number.parseInt(cents, 10);
}

/** Kept for existing callers. */
export function parseRupiahInput(input: string): number {
  return parseMoneyInput(input, "IDR");
}
