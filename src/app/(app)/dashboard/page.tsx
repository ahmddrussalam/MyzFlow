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
import { formatMoney } from "@/lib/money";
import { formatQty } from "@/lib/units";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { periodFromParams } from "@/server/period";
import { getDashboard } from "@/server/services/reports";

import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Dashboard") };
}

export default async function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getT();
  const auth = await requireAuth();
  const params = await readParams(searchParams);
  const offset = auth.settings.timezoneOffsetMin;
  const fm = (v: number) => formatMoney(v, auth.currency);
  const period = periodFromParams(params, "month", offset, auth.locale);
  const { report, balance, inventory, recentSales, recentActivity } = await getDashboard(auth.ctx, period);
  const r = report;
  const dueItems = [
    ...r.receivable.dueSoon.map((d) => ({ ...d, kind: "Piutang", href: `/receivables/${d.id}` })),
    ...r.payable.dueSoon.map((d) => ({ ...d, kind: "Utang", href: `/payables/${d.id}` })),
  ].sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));

  return (
    <>
      <PageHeader
        title={<T>{"Dashboard"}</T>}
        description={`${auth.store.name} · ${period.label}`}
        actions={
          <div data-tour="period">
            <PeriodFilter defaultPreset="month" fromDate={period.fromDate} toDate={period.toDate} />
          </div>
        }
      />

      <section data-tour="stats" aria-label={t("Ringkasan keuangan")} className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatCard
          label={<T>{"Saldo kas"}</T>}
          value={<Money value={balance.total} />}
          icon={Wallet}
          tone="primary"
          hint={t("Tunai {cash} · Non-tunai {other}", { cash: fm(balance.byMethod.cash), other: fm(balance.byMethod.transfer + balance.byMethod.qris) })}
        />
        <StatCard
          label={<T>{"Total penjualan"}</T>}
          value={<Money value={r.omzet} />}
          icon={ShoppingCart}
          hint={t("{n} transaksi · laba kotor {amount}", { n: r.salesCount, amount: fm(r.grossProfit) })}
          href="/sales"
        />
        <StatCard label={<T>{"Total pemasukan"}</T>} value={<Money value={r.cashIn} />} icon={ArrowDownLeft} tone="success" hint={<T>{"Uang yang benar-benar diterima"}</T>} href="/income" />
        <StatCard label={<T>{"Total pengeluaran"}</T>} value={<Money value={r.cashOut} />} icon={ArrowUpRight} tone="danger" hint={<T>{"Uang yang benar-benar dibayar"}</T>} href="/expenses" />
      </section>

      <section aria-label={t("Ringkasan toko")} className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        <StatCard label={<T>{"Total piutang"}</T>} value={<Money value={r.receivable.remaining} />} icon={WalletCards} hint={t("{n} bon belum lunas", { n: r.receivable.count })} href="/receivables" />
        <StatCard label={<T>{"Total utang"}</T>} value={<Money value={r.payable.remaining} />} icon={HandCoins} hint={t("{n} tagihan supplier", { n: r.payable.count })} href="/payables" />
        <StatCard label={<T>{"Jumlah produk"}</T>} value={inventory.products} icon={Package} hint={t("Nilai stok {amount}", { amount: fm(inventory.stockValue) })} href="/inventory/products" />
        <StatCard label={<T>{"Stok menipis"}</T>} value={inventory.low} icon={TriangleAlert} tone={inventory.low ? "warning" : "neutral"} href="/inventory/low-stock" />
        <StatCard label={<T>{"Stok habis"}</T>} value={inventory.out} icon={PackageX} tone={inventory.out ? "danger" : "neutral"} href="/inventory/out-of-stock" />
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={<T>{"Pemasukan & pengeluaran"}</T>} description={t("Arus kas bersih {amount}", { amount: fm(r.netCash) })} />
          <CardBody className="pt-2">
            <CashFlowChart data={r.series} />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={<T>{"Penjualan"}</T>} description={t("{n} transaksi · omzet {amount}", { n: r.salesCount, amount: fm(r.omzet) })} />
          <CardBody className="pt-2">
            <SalesChart data={r.series} />
          </CardBody>
        </Card>
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title={<T>{"Perlu perhatian"}</T>} description={<T>{"Stok menipis & jatuh tempo ≤ 3 hari"}</T>} />
          <CardBody className="pt-3">
            {inventory.lowList.length === 0 && dueItems.length === 0 ? (
              <EmptyState icon={BellRing} title={<T>{"Semua aman"}</T>} description={<T>{"Tidak ada stok menipis atau tagihan jatuh tempo."}</T>} className="py-8" />
            ) : (
              <ul className="space-y-2.5 text-sm">
                {dueItems.map((d) => (
                  <li key={d.kind + d.id}>
                    <Link href={d.href} className="flex items-center justify-between gap-3 rounded-md hover:underline">
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          <T>{d.kind}</T> · {d.contactName}
                        </span>
                        <span className="text-xs text-muted-foreground">{d.dueDate ? formatLocalDate(d.dueDate, auth.locale) : ""}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <Money value={d.remaining} className="block text-[13px]" />
                        <Badge tone={d.overdue ? "danger" : "warning"}>{d.overdue ? <T>{"Lewat tempo"}</T> : <T>{"Segera"}</T>}</Badge>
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
                        {p.stockQty === 0 ? <T>{"Habis"}</T> : formatQty(p.stockQty, p.baseUnit)}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title={<T>{"Produk terlaris"}</T>} description={period.label} />
          <CardBody className="pt-3">
            {r.topProducts.length === 0 ? (
              <EmptyState icon={Trophy} title={<T>{"Belum ada penjualan"}</T>} className="py-8" />
            ) : (
              <ol className="space-y-3 text-sm">
                {r.topProducts.map((p, i) => (
                  <li key={p.productId} className="flex items-center gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold num">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="text-xs text-muted-foreground num"><T>{"Terjual"}</T>{" "}{formatQty(p.qty, p.baseUnit)}</span>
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
            title={<T>{"Transaksi terbaru"}</T>}
            action={
              <Link href="/sales" className="text-[13px] text-primary hover:underline">
                <T>{"Semua"}</T></Link>
            }
          />
          <CardBody className="pt-3">
            {recentSales.length === 0 ? (
              <EmptyState icon={ReceiptText} title={<T>{"Belum ada transaksi"}</T>} className="py-8" />
            ) : (
              <ul className="space-y-3 text-sm">
                {recentSales.map((s) => (
                  <li key={s.id}>
                    <Link href={`/sales/${s.id}`} className="flex items-center justify-between gap-3 hover:underline">
                      <span className="min-w-0">
                        <span className="block truncate font-medium num">{s.number}</span>
                        <span className="text-xs text-muted-foreground">{formatDateTime(s.occurredAt, offset, auth.locale)}</span>
                      </span>
                      <span className="text-right">
                        <Money value={s.total} className={s.status === "voided" ? "text-muted-foreground line-through" : "font-medium"} />
                        {s.status === "voided" ? (
                          <Badge className="ml-2"><T>{"Batal"}</T></Badge>
                        ) : s.paid < s.total ? (
                          <Badge tone="warning" className="ml-2">
                            <T>{"Bon"}</T></Badge>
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
          title={<T>{"Aktivitas terbaru"}</T>}
          action={
            <Link href="/activity" className="text-[13px] text-primary hover:underline">
              <T>{"Semua"}</T></Link>
          }
        />
        <CardBody className="pt-3">
          {recentActivity.length === 0 ? (
            <EmptyState icon={ActivityIcon} title={<T>{"Belum ada aktivitas"}</T>} className="py-6" />
          ) : (
            <ul className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm md:grid-cols-2">
              {recentActivity.map((a) => (
                <li key={a.id} className="flex gap-3">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                  <span className="min-w-0">
                    <span className="block truncate">
                      <span className="font-medium">{activityLabel(a.action, auth.locale)}</span>
                      {a.entityLabel && <span className="text-muted-foreground"> · {a.entityLabel}</span>}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {a.userName ?? <T>{"Sistem"}</T>} · {formatDateTime(a.createdAt, offset, auth.locale)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
      <p className="mt-4 text-xs text-muted-foreground">
        {t("Saldo kas per metode:")}{" "}{(["cash", "transfer", "qris"] as const).map((m) => `${t(paymentMethodLabel[m])} ${fm(balance.byMethod[m])}`).join(" · ")}. {t("Data per {date}", { date: formatDate(new Date(), offset, auth.locale) })}.
      </p>
    </>
  );
}
