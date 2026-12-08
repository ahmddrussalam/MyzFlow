import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowUpRight,
  HandCoins,
  Package,
  PackageX,
  ShoppingCart,
  TriangleAlert,
  Wallet,
  WalletCards,
  BellRing,
  Trophy,
  ReceiptText,
  Activity as ActivityIcon,
} from "lucide-react";
import { CashFlowChart, SalesChart } from "@/components/charts";
import { EmptyState, Money, PageHeader, StatCard } from "@/components/page";
import { PeriodFilter } from "@/components/period-filter";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { formatDate, formatDateTime, formatLocalDate } from "@/lib/dates";
import { activityLabel, paymentMethodLabel } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { formatQty } from "@/lib/units";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { periodFromParams } from "@/server/period";
import { getDashboard } from "@/server/services/reports";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const auth = await requireAuth();
  const params = await readParams(searchParams);
  const offset = auth.settings.timezoneOffsetMin;
  const period = periodFromParams(params, "month", offset);
  const { report, balance, inventory, recentSales, recentActivity } = await getDashboard(auth.ctx, period);
  const r = report;
  const dueItems = [
    ...r.receivable.dueSoon.map((d) => ({ ...d, kind: "Piutang", href: `/receivables/${d.id}` })),
    ...r.payable.dueSoon.map((d) => ({ ...d, kind: "Utang", href: `/payables/${d.id}` })),
  ].sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`${auth.store.name} · ${period.label}`}
        actions={
          <div data-tour="period">
            <PeriodFilter defaultPreset="month" fromDate={period.fromDate} toDate={period.toDate} />
          </div>
        }
      />

      <section data-tour="stats" aria-label="Ringkasan keuangan" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          label="Saldo kas"
          value={<Money value={balance.total} />}
          icon={Wallet}
          tone="primary"
          hint={`Tunai ${formatRupiah(balance.byMethod.cash)} · Non-tunai ${formatRupiah(balance.byMethod.transfer + balance.byMethod.qris)}`}
        />
        <StatCard
          label="Total penjualan"
          value={<Money value={r.omzet} />}
          icon={ShoppingCart}
          hint={`${r.salesCount} transaksi · laba kotor ${formatRupiah(r.grossProfit)}`}
          href="/sales"
        />
        <StatCard label="Total pemasukan" value={<Money value={r.cashIn} />} icon={ArrowDownLeft} tone="success" hint="Uang yang benar-benar diterima" href="/income" />
        <StatCard label="Total pengeluaran" value={<Money value={r.cashOut} />} icon={ArrowUpRight} tone="danger" hint="Uang yang benar-benar dibayar" href="/expenses" />
      </section>

      <section aria-label="Ringkasan toko" className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Total piutang" value={<Money value={r.receivable.remaining} />} icon={WalletCards} hint={`${r.receivable.count} bon belum lunas`} href="/receivables" />
        <StatCard label="Total utang" value={<Money value={r.payable.remaining} />} icon={HandCoins} hint={`${r.payable.count} tagihan supplier`} href="/payables" />
        <StatCard label="Jumlah produk" value={inventory.products} icon={Package} hint={`Nilai stok ${formatRupiah(inventory.stockValue)}`} href="/inventory/products" />
        <StatCard label="Stok menipis" value={inventory.low} icon={TriangleAlert} tone={inventory.low ? "warning" : "neutral"} href="/inventory/low-stock" />
        <StatCard label="Stok habis" value={inventory.out} icon={PackageX} tone={inventory.out ? "danger" : "neutral"} href="/inventory/out-of-stock" />
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Pemasukan & pengeluaran" description={`Arus kas bersih ${formatRupiah(r.netCash)}`} />
          <CardBody className="pt-2">
            <CashFlowChart data={r.series} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Penjualan" description={`${r.salesCount} transaksi · omzet ${formatRupiah(r.omzet)}`} />
          <CardBody className="pt-2">
            <SalesChart data={r.series} />
          </CardBody>
        </Card>
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Perlu perhatian" description="Stok menipis & jatuh tempo ≤ 3 hari" />
          <CardBody className="pt-3">
            {inventory.lowList.length === 0 && dueItems.length === 0 ? (
              <EmptyState icon={BellRing} title="Semua aman" description="Tidak ada stok menipis atau tagihan jatuh tempo." className="py-8" />
            ) : (
              <ul className="space-y-2.5 text-sm">
                {dueItems.map((d) => (
                  <li key={d.kind + d.id}>
                    <Link href={d.href} className="flex items-center justify-between gap-3 rounded-md hover:underline">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {d.kind} · {d.contactName}
                        </span>
                        <span className="text-xs text-muted-foreground">{d.dueDate ? formatLocalDate(d.dueDate) : ""}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <Money value={d.remaining} className="block text-[13px]" />
                        <Badge tone={d.overdue ? "danger" : "warning"}>{d.overdue ? "Lewat tempo" : "Segera"}</Badge>
                      </span>
                    </Link>
                  </li>
                ))}
                {inventory.lowList.map((p) => (
                  <li key={p.id}>
                    <Link href={`/inventory/products/${p.id}`} className="flex items-center justify-between gap-3 hover:underline">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{p.name}</span>
                        <span className="text-xs text-muted-foreground">{p.categoryName}</span>
                      </span>
                      <Badge tone={p.stockQty === 0 ? "danger" : "warning"} className="num">
                        {p.stockQty === 0 ? "Habis" : formatQty(p.stockQty, p.baseUnit)}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Produk terlaris" description={period.label} />
          <CardBody className="pt-3">
            {r.topProducts.length === 0 ? (
              <EmptyState icon={Trophy} title="Belum ada penjualan" className="py-8" />
            ) : (
              <ol className="space-y-3 text-sm">
                {r.topProducts.map((p, i) => (
                  <li key={p.productId} className="flex items-center gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold num">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="text-xs text-muted-foreground num">Terjual {formatQty(p.qty, p.baseUnit)}</span>
                    </span>
                    <Money value={p.revenue} className="text-[13px] font-medium" />
                  </li>
                ))}
              </ol>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Transaksi terbaru"
            action={
              <Link href="/sales" className="text-[13px] text-primary hover:underline">
                Semua
              </Link>
            }
          />
          <CardBody className="pt-3">
            {recentSales.length === 0 ? (
              <EmptyState icon={ReceiptText} title="Belum ada transaksi" className="py-8" />
            ) : (
              <ul className="space-y-3 text-sm">
                {recentSales.map((s) => (
                  <li key={s.id}>
                    <Link href={`/sales/${s.id}`} className="flex items-center justify-between gap-3 hover:underline">
                      <span className="min-w-0">
                        <span className="block truncate font-medium num">{s.number}</span>
                        <span className="text-xs text-muted-foreground">{formatDateTime(s.occurredAt, offset)}</span>
                      </span>
                      <span className="text-right">
                        <Money value={s.total} className={s.status === "voided" ? "text-muted-foreground line-through" : "font-medium"} />
                        {s.status === "voided" ? (
                          <Badge className="ml-2">Batal</Badge>
                        ) : s.paid < s.total ? (
                          <Badge tone="warning" className="ml-2">
                            Bon
                          </Badge>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </section>

      <Card className="mt-4">
        <CardHeader
          title="Aktivitas terbaru"
          action={
            <Link href="/activity" className="text-[13px] text-primary hover:underline">
              Semua
            </Link>
          }
        />
        <CardBody className="pt-3">
          {recentActivity.length === 0 ? (
            <EmptyState icon={ActivityIcon} title="Belum ada aktivitas" className="py-6" />
          ) : (
            <ul className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm md:grid-cols-2">
              {recentActivity.map((a) => (
                <li key={a.id} className="flex gap-3">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                  <span className="min-w-0">
                    <span className="block truncate">
                      <span className="font-medium">{activityLabel(a.action)}</span>
                      {a.entityLabel && <span className="text-muted-foreground"> · {a.entityLabel}</span>}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {a.userName ?? "Sistem"} · {formatDateTime(a.createdAt, offset)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
      <p className="mt-4 text-xs text-muted-foreground">
        Saldo kas per metode: {(["cash", "transfer", "qris"] as const).map((m) => `${paymentMethodLabel[m]} ${formatRupiah(balance.byMethod[m])}`).join(" · ")}. Data per {formatDate(new Date(), offset)}.
      </p>
    </>
  );
}
