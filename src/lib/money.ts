const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const plain = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

/** 1250000 → "Rp 1.250.000" (regular space, so it wraps and copies cleanly). */
export function formatRupiah(value: number | null | undefined): string {
  return rupiah.format(value ?? 0).replace(/ /g, " ");
}

/** Compact form for chart axes: 1.250.000 → "1,3 jt". */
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

export function formatNumber(value: number): string {
  return plain.format(value);
}

/** Parses user input like "Rp 1.250.000" or "1250000" into an integer. */
export function parseRupiahInput(input: string): number {
  const digits = input.replace(/[^\d]/g, "");
  return digits ? Number.parseInt(digits, 10) : 0;
}
