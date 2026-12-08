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

const entityLabel: Record<string, string> = {
  store: "Toko",
  category: "Kategori",
  product: "Produk",
  customer: "Pelanggan",
  supplier: "Supplier",
  sale: "Penjualan",
  purchase: "Pembelian",
  income: "Pemasukan",
  expense: "Pengeluaran",
  receivable: "Piutang",
  payable: "Utang",
  cash_category: "Kategori kas",
  settings: "Pengaturan",
  user: "Akun",
};

export const activityEntityOptions = Object.entries(entityLabel).map(([value, label]) => ({ value, label }));

const verbLabel: Record<string, string> = {
  created: "ditambahkan",
  updated: "diubah",
  deleted: "dihapus (ke Sampah)",
  restored: "dipulihkan",
  purged: "dihapus permanen",
  voided: "dibatalkan",
  corrected: "dibuat (koreksi)",
  paid: "dibayar",
  payment_voided: "pembayaran dibatalkan",
  increased: "bertambah",
  decreased: "berkurang",
  password_changed: "password diganti",
  store_updated: "profil toko diubah",
  preferences_updated: "preferensi diubah",
  backup_downloaded: "backup diunduh",
};

/** "sale.voided" → "Penjualan dibatalkan", "stock.increased" → "Stok bertambah". */
export function activityLabel(action: string): string {
  const [entity, verb] = action.split(".");
  const subject = entity === "stock" ? "Stok" : entity === "account" ? "Akun" : entityLabel[entity] ?? entity;
  if (entity === "settings") return `Pengaturan: ${verbLabel[verb] ?? verb}`;
  return `${subject} ${verbLabel[verb] ?? verb}`;
}

export type DebtStatus = "paid" | "partial" | "unpaid" | "void";

export const debtStatusLabel: Record<DebtStatus, string> = {
  paid: "Lunas",
  partial: "Sebagian",
  unpaid: "Belum bayar",
  void: "Dibatalkan",
};
