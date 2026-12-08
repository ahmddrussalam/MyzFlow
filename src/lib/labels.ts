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

const entityLabelEn: Record<string, string> = {
  store: "Store",
  category: "Category",
  product: "Product",
  customer: "Customer",
  supplier: "Supplier",
  sale: "Sale",
  purchase: "Purchase",
  income: "Income",
  expense: "Expense",
  receivable: "Receivable",
  payable: "Payable",
  cash_category: "Cash category",
  settings: "Settings",
  user: "Account",
};

const verbLabelEn: Record<string, string> = {
  created: "created",
  updated: "updated",
  deleted: "deleted (moved to Trash)",
  restored: "restored",
  purged: "permanently deleted",
  voided: "voided",
  corrected: "created (correction)",
  paid: "paid",
  payment_voided: "payment voided",
  increased: "increased",
  decreased: "decreased",
  password_changed: "password changed",
  store_updated: "store profile updated",
  preferences_updated: "preferences updated",
  backup_downloaded: "backup downloaded",
};

/** "sale.voided" → "Penjualan dibatalkan" / "Sale voided". */
export function activityLabel(action: string, locale: "id" | "en" = "id"): string {
  const [entity, verb] = action.split(".");
  const en = locale === "en";
  const entities = en ? entityLabelEn : entityLabel;
  const verbs = en ? verbLabelEn : verbLabel;
  const subject =
    entity === "stock" ? (en ? "Stock" : "Stok") : entity === "account" ? (en ? "Account" : "Akun") : entities[entity] ?? entity;
  if (entity === "settings") return `${en ? "Settings" : "Pengaturan"}: ${verbs[verb] ?? verb}`;
  return `${subject} ${verbs[verb] ?? verb}`;
}

export function activityEntityOptionsFor(locale: "id" | "en") {
  const table = locale === "en" ? entityLabelEn : entityLabel;
  return Object.entries(table).map(([value, label]) => ({ value, label }));
}

export type DebtStatus = "paid" | "partial" | "unpaid" | "void";

export const debtStatusLabel: Record<DebtStatus, string> = {
  paid: "Lunas",
  partial: "Sebagian",
  unpaid: "Belum bayar",
  void: "Dibatalkan",
};
