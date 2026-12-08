import {
  Activity,
  BookOpen,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  CalendarRange,
  FileBarChart,
  HandCoins,
  History,
  Info,
  LayoutDashboard,
  Package,
  PackagePlus,
  PackageX,
  ReceiptText,
  Settings,
  ShoppingCart,
  Tags,
  Trash2,
  TriangleAlert,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavBadgeKey = "lowStock" | "outOfStock" | "receivableOverdue" | "payableOverdue";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: NavBadgeKey;
  /** Extra path prefixes that should also highlight this item. */
  match?: string[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const navGroups: NavGroup[] = [
  { label: "Main", items: [{ label: "Dashboard", href: "/dashboard", icon: LayoutDashboard }] },
  {
    label: "Transactions",
    items: [
      { label: "Penjualan", href: "/sales", icon: ShoppingCart },
      { label: "Pembelian", href: "/purchases", icon: PackagePlus },
      { label: "Pemasukan", href: "/income", icon: ArrowDownLeft },
      { label: "Pengeluaran", href: "/expenses", icon: ArrowUpRight },
    ],
  },
  {
    label: "Inventory",
    items: [
      { label: "Semua Barang", href: "/inventory/products", icon: Package },
      { label: "Kategori Barang", href: "/inventory/categories", icon: Tags },
      { label: "Stok Menipis", href: "/inventory/low-stock", icon: TriangleAlert, badge: "lowStock" },
      { label: "Stok Habis", href: "/inventory/out-of-stock", icon: PackageX, badge: "outOfStock" },
      { label: "Riwayat Stok", href: "/inventory/movements", icon: History },
    ],
  },
  {
    label: "Financial",
    items: [
      { label: "Utang", href: "/payables", icon: HandCoins, badge: "payableOverdue" },
      { label: "Piutang", href: "/receivables", icon: Wallet, badge: "receivableOverdue" },
    ],
  },
  {
    label: "Reports",
    items: [
      { label: "Laporan Harian", href: "/reports/daily", icon: ReceiptText },
      { label: "Laporan Mingguan", href: "/reports/weekly", icon: CalendarRange },
      { label: "Laporan Bulanan", href: "/reports/monthly", icon: CalendarDays, match: ["/reports"] },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Riwayat Aktivitas", href: "/activity", icon: Activity },
      { label: "Sampah", href: "/trash", icon: Trash2 },
      { label: "Pengaturan", href: "/settings", icon: Settings },
      { label: "Panduan", href: "/panduan", icon: BookOpen },
      { label: "About MyzFlow", href: "/about", icon: Info },
    ],
  },
];

export const mobileTabs: NavItem[] = [
  { label: "Beranda", href: "/dashboard", icon: LayoutDashboard },
  { label: "Jual", href: "/sales/new", icon: ShoppingCart },
  { label: "Barang", href: "/inventory/products", icon: Package, match: ["/inventory"] },
  { label: "Laporan", href: "/reports/daily", icon: FileBarChart, match: ["/reports"] },
];

/** The most specific nav item matching a pathname wins. */
export function isActive(item: NavItem, pathname: string, all: NavItem[]) {
  const matches = (p: string) => pathname === p || pathname.startsWith(p + "/");
  if (matches(item.href)) {
    // Don't highlight "/sales" when "/sales/new" is its own tab.
    return !all.some((o) => o !== item && o.href.startsWith(item.href + "/") && matches(o.href));
  }
  if (item.match?.some(matches)) {
    return !all.some((o) => o !== item && matches(o.href));
  }
  return false;
}
