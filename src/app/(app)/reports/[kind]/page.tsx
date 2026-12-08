import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { CashFlowChart, SalesChart } from "@/components/charts";
import { Money, PageHeader, StatCard } from "@/components/page";
import { PeriodFilter } from "@/components/period-filter";
import { PrintButton } from "@/components/print-button";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime, type PeriodPreset } from "@/lib/dates";
import { formatQty } from "@/lib/units";
import { formatMoney } from "@/lib/money";
import { buildQuery, cn, readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { periodFromParams } from "@/server/period";
import { getFinancialReport } from "@/server/services/reports";

import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
const kinds: Record<string, { title: string; short: string; preset: PeriodPreset }> = {
  daily: { title: "Laporan Harian", short: "Harian", preset: "today" },
  weekly: { title: "Laporan Mingguan", short: "Mingguan", preset: "week" },
  monthly: { title: "Laporan Bulanan", short: "Bulanan", preset: "month" },
  yearly: { title: "Laporan Tahunan", short: "Tahunan", preset: "year" },
  custom: { title: "Laporan Rentang Tanggal", short: "Rentang Tanggal", preset: "custom" },
};

export async function generateMetadata({ params }: { params: Promise<{ kind: string }> }): Promise<Metadata> {
  return { title: (await getT())(kinds[(await params).kind]?.title ?? "Laporan") };
}

export default async function ReportPage({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: SearchParams }) {
  const t = await getT();
  const { kind } = await params;
  const cfg = kinds[kind];
  if (!cfg) notFound();
  const auth = await requireAuth();
  const sp = await readParams(searchParams);
  const offset = auth.settings.timezoneOffsetMin;
  const period = periodFromParams({ period: cfg.preset, ...sp }, cfg.preset, offset, auth.locale);
  const r = await getFinancialReport(auth.ctx, period);
  const exportQuery = buildQuery({ period: period.preset, from: period.fromDate, to: period.toDate });

  return (
    <>
      <PageHeader
        title={t(cfg.title)}
        description={`${auth.store.name} · ${period.label}${period.preset !== "custom" && period.fromDate !== period.toDate ? ` (${period.fromDate} ${t("s/d")} ${period.toDate})` : ""}`}
        actions={
          <>
            <PeriodFilter defaultPreset={cfg.preset} fromDate={period.fromDate} toDate={period.toDate} />
            <Button asChild variant="secondary">
              <a href={`/api/export/report${exportQuery}`}>
                <Download /> CSV
              </a>
            </Button>
            <PrintButton />
          </>
        }
      />
      <nav className="no-print -mt-2 mb-4 flex gap-1 overflow-x-auto" aria-label={t("Jenis laporan")}>
        {Object.entries(kinds).map(([k, v]) => (
          <Link
            key={k}
            href={`/reports/${k}`}
            aria-current={k === kind ? "page" : undefined}
            className={cn(
              "rounded-full px-3 py-1.5 text-[13px] whitespace-nowrap",
              k === kind ? "bg-primary-soft font-medium text-primary-soft-foreground" : "text-muted-foreground hover:bg-muted",
            )}
          >
            {t(v.short)}
          </Link>
        ))}
      </nav>

      <div className="hidden print:block print:mb-4">
        <p className="text-lg font-semibold">
          {t(cfg.title)} — {auth.store.name}
        </p>
        <p className="text-sm">
          <T>{"Periode"}</T>{" "}{period.fromDate} s/d {period.toDate} {" "}<T>{"· dicetak"}</T>{" "}{formatDateTime(new Date(), offset, auth.locale)}
        </p>
      </div>

      <section data-tour="report" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={<T>{"Total penjualan (omzet)"}</T>} value={<Money value={r.omzet} />} hint={t("{n} transaksi", { n: r.salesCount })} />
        <StatCard label={<T>{"Pemasukan kas"}</T>} value={<Money value={r.cashIn} />} tone="success" />
        <StatCard label={<T>{"Pengeluaran kas"}</T>} value={<Money value={r.cashOut} />} tone="danger" />
        <StatCard label={<T>{"Selisih arus kas"}</T>} value={<Money value={r.netCash} signed />} tone={r.netCash >= 0 ? "success" : "danger"} />
        <StatCard label={<T>{"Laba kotor"}</T>} value={<Money value={r.grossProfit} />} hint={t("HPP {amount}", { amount: formatMoney(r.hpp, auth.currency) })} />
        <StatCard label={<T>{"Estimasi laba bersih"}</T>} value={<Money value={r.netProfit} signed />} tone={r.netProfit >= 0 ? "primary" : "danger"} />
        <StatCard label={<T>{"Total piutang (saat ini)"}</T>} value={<Money value={r.receivable.remaining} />} />
        <StatCard label={<T>{"Total utang (saat ini)"}</T>} value={<Money value={r.payable.remaining} />} />
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="print-plain break-inside-avoid">
          <CardHeader title={r.unit === "day" ? <T>{"Penjualan per hari"}</T> : <T>{"Penjualan per bulan"}</T>} />
          <CardBody className="pt-2">
            <SalesChart data={r.series} height={240} />
          </CardBody>
        </Card>
        <Card className="print-plain break-inside-avoid">
          <CardHeader title={<T>{"Pemasukan vs pengeluaran"}</T>} />
          <CardBody className="pt-2">
            <CashFlowChart data={r.series} height={240} />
          </CardBody>
        </Card>
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="print-plain break-inside-avoid">
          <CardHeader title={<T>{"Laba rugi sederhana"}</T>} description={<T>{"Omzet ≠ keuntungan. Modal tambahan & pembelian stok bukan pendapatan/biaya."}</T>} />
          <CardBody className="pt-3">
            <dl className="space-y-2 text-sm">
              <PL label={<T>{"Penjualan bersih (omzet)"}</T>} value={r.omzet} />
              <PL label={<T>{"Harga pokok penjualan (HPP)"}</T>} value={-r.hpp} />
              <PL label={<T>{"Laba kotor"}</T>} value={r.grossProfit} strong />
              <PL label={<T>{"Pendapatan lain"}</T>} value={r.otherRevenue} />
              <PL label={<T>{"Biaya operasional"}</T>} value={-r.operatingExpenses} />
              <PL label={<T>{"Estimasi laba bersih"}</T>} value={r.netProfit} strong />
            </dl>
            {r.discount > 0 && <p className="mt-3 text-xs text-muted-foreground"><T>{"Termasuk potongan/diskon"}</T>{" "}{formatMoney(r.discount, auth.currency)}.</p>}
            {r.unpaidSales > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                {formatMoney(r.unpaidSales, auth.currency)} {" "}<T>{"dari omzet periode ini masih berupa bon (belum jadi uang)."}</T></p>
            )}
          </CardBody>
        </Card>

        <Card className="print-plain break-inside-avoid">
          <CardHeader title={<T>{"Rincian kas per kategori"}</T>} />
          <CardBody className="grid gap-6 pt-3 sm:grid-cols-2">
            <CategoryList title={<T>{"Kas masuk"}</T>} rows={r.incomeByCategory} tone="text-success" />
            <CategoryList title={<T>{"Kas keluar"}</T>} rows={r.expenseByCategory} tone="text-danger" />
          </CardBody>
        </Card>
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="print-plain break-inside-avoid">
          <CardHeader title={<T>{"Produk terlaris"}</T>} />
          <div className="mt-3">
            {r.topProducts.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-muted-foreground"><T>{"Belum ada penjualan di periode ini."}</T></p>
            ) : (
              <Table>
                <THead>
                  <tr>
                    <TH><T>{"Barang"}</T></TH>
                    <TH className="text-right"><T>{"Terjual"}</T></TH>
                    <TH className="text-right"><T>{"Omzet"}</T></TH>
                    <TH className="text-right"><T>{"Laba kotor"}</T></TH>
                  </tr>
                </THead>
                <TBody>
                  {r.topProducts.map((p) => (
                    <TR key={p.productId}>
                      <TD className="font-medium">{p.name}</TD>
                      <TD className="text-right num">{formatQty(p.qty, p.baseUnit)}</TD>
                      <TD className="text-right">
                        <Money value={p.revenue} />
                      </TD>
                      <TD className="text-right">
                        <Money value={p.profit} />
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </div>
        </Card>
        <Card className="print-plain break-inside-avoid">
          <CardHeader title={<T>{"Produk kurang laku"}</T>} description={<T>{"Penjualan paling sedikit di periode ini"}</T>} />
          <div className="mt-3">
            <Table>
              <THead>
                <tr>
                  <TH><T>{"Barang"}</T></TH>
                  <TH className="text-right"><T>{"Terjual"}</T></TH>
                  <TH className="text-right"><T>{"Stok"}</T></TH>
                </tr>
              </THead>
              <TBody>
                {r.slowProducts.map((p) => (
                  <TR key={p.productId}>
                    <TD className="font-medium">{p.name}</TD>
                    <TD className="text-right num">{formatQty(p.qty, p.baseUnit)}</TD>
                    <TD className="text-right text-muted-foreground num">{formatQty(p.stockQty, p.baseUnit)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
        </Card>
      </section>
    </>
  );
}

function PL({ label, value, strong }: { label: React.ReactNode; value: number; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3", strong && "border-t border-border pt-2 font-semibold")}>
      <dt className={strong ? "" : "text-muted-foreground"}>{label}</dt>
      <dd>
        <Money value={value} className={value < 0 && !strong ? "text-muted-foreground" : ""} />
      </dd>
    </div>
  );
}

function CategoryList({ title, rows, tone }: { title: React.ReactNode; rows: Array<{ name: string; total: number }>; tone: string }) {
  return (
    <div>
      <p className="mb-2 text-[13px] font-medium">{title}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">—</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {rows.map((r) => (
            <li key={r.name} className="flex justify-between gap-2">
              <span className="min-w-0 text-muted-foreground"><T>{r.name}</T></span>
              <Money value={r.total} className={tone} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
