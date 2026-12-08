/** UI labels shared by server and client code (no server imports here). */

export type PaymentMethod = "cash" | "transfer" | "qris";

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  cash: "Tunai",
  transfer: "Transfer",
  qris: "QRIS",
};

export const paymentMethods: PaymentMethod[] = ["cash", "transfer", "qris"];

export type MovementType = "opening" | "purchase" | "purchase_void" | "sale" | "sale_void" | "adjustment";

export const movementTypeLabel: Record<MovementType, string> = {
  opening: "Stok awal",
  purchase: "Pembelian",
  purchase_void: "Batal pembelian",
  sale: "Penjualan",
  sale_void: "Batal penjualan",
  adjustment: "Penyesuaian",
};

export type CashSource = "manual" | "sale" | "receivable_payment" | "purchase" | "payable_payment";

export const cashSourceLabel: Record<CashSource, string> = {
  manual: "Manual",
  sale: "Penjualan",
  receivable_payment: "Pembayaran piutang",
  purchase: "Pembelian",
  payable_payment: "Pembayaran utang",
};

export type DebtStatus = "paid" | "partial" | "unpaid" | "void";

export const debtStatusLabel: Record<DebtStatus, string> = {
  paid: "Lunas",
  partial: "Sebagian",
  unpaid: "Belum bayar",
  void: "Dibatalkan",
};
