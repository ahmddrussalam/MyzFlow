/** Pure cart arithmetic, shared by the sale form preview and the server. */
export function computeSaleTotals(
  items: Array<{ qty: number; unitPrice: number; discount: number }>,
  discount: number,
  payments: Array<{ amount: number }>,
) {
  const lines = items.map((i) => i.qty * i.unitPrice - i.discount);
  const subtotal = lines.reduce((a, b) => a + b, 0);
  const total = subtotal - discount;
  const paid = payments.reduce((a, p) => a + p.amount, 0);
  return { lines, subtotal, total, paid, remaining: total - paid };
}

/**
 * The customer hands over more cash than owed: the surplus is change
 * (kembalian), not income. Caps the cash payment so only what was owed is
 * recorded. Non-cash overpayment is left as-is (and rejected by the server).
 */
export function settleChange<P extends { method: string; amount: number }>(payments: P[], total: number) {
  const paid = payments.reduce((a, p) => a + p.amount, 0);
  const surplus = paid - total;
  if (surplus <= 0) return { payments, change: 0 };
  const cashIdx = payments.findIndex((p) => p.method === "cash");
  if (cashIdx < 0 || payments[cashIdx].amount < surplus) return { payments, change: 0 };
  const adjusted = payments
    .map((p, i) => (i === cashIdx ? { ...p, amount: p.amount - surplus } : p))
    .filter((p) => p.amount > 0);
  return { payments: adjusted, change: surplus };
}
