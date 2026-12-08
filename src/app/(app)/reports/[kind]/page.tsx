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
import { buildQuery, cn, readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { periodFromParams } from "@/server/period";
import { getFinancialReport } from "@/server/services/reports";

const kinds: Record<string, { title: string; preset: PeriodPreset }> = {
  daily: { title: "Laporan Harian", preset: "today" },
  weekly: { title: "Laporan Mingguan", preset: "week" },
  monthly: { title: "Laporan Bulanan", preset: "month" },
  yearly: { title: "Laporan Tahunan", preset: "year" },
  custom: { title: "Laporan Rentang Tanggal", preset: "custom" },
};

export async function generateMetadata({ params }: { params: Promise<{ kind: string }> }): Promise<Metadata> {
  return { title: kinds[(await params).kind]?.title ?? "Laporan" };
}

export default async function ReportPage({ params, searchParams }: { params: Promise<{ kind: string }>; searchParams: SearchParams }) {
  const { kind } = await params;
  const cfg = kinds[kind];
  if (!cfg) notFound();
  const auth = await requireAuth();
  const sp = await readParams(searchParams);
  const offset = auth.settings.timezoneOffsetMin;
  const period = periodFromParams({ period: cfg.preset, ...sp }, cfg.preset, offset);
  const r = await getFinancialReport(auth.ctx, period);
  const exportQuery = buildQuery({ period: period.preset, from: period.fromDate, to: period.toDate });

  return (
    <>
      <PageHeader
        title={cfg.title}
        description={`${auth.store.name} · ${period.label}${period.preset !== "custom" && period.fromDate !== period.toDate ? ` (${period.fromDate} s/d ${period.toDate})` : ""}`}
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
      <nav className="no-print -mt-2 mb-4 flex gap-1 overflow-x-auto" aria-label="Jenis laporan">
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
            {v.title.replace("Laporan ", "")}
          </Link>
        ))}
      </nav>

      <div className="hidden print:block print:mb-4">
        <p className="text-lg font-semibold">
          {cfg.title} — {auth.store.name}
        </p>
        <p className="text-sm">
          Periode {period.fromDate} s/d {period.toDate} · dicetak {formatDateTime(new Date(), offset)}
        </p>
      </div>

      <section data-tour="report" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Total penjualan (omzet)" value={<Money value={r.omzet} />} hint={`${r.salesCount} transaksi`} />
        <StatCard label="Pemasukan kas" value={<Money value={r.cashIn} />} tone="success" />
        <StatCard label="Pengeluaran kas" value={<Money value={r.cashOut} />} tone="danger" />
        <StatCard label="Selisih arus kas" value={<Money value={r.netCash} signed />} tone={r.netCash >= 0 ? "success" : "danger"} />
        <StatCard label="Laba kotor" value={<Money value={r.grossProfit} />} hint={`HPP ${new Intl.NumberFormat("id-ID").format(r.hpp)}`} />
        <StatCard label="Estimasi laba bersih" value={<Money value={r.netProfit} signed />} tone={r.netProfit >= 0 ? "primary" : "danger"} />
        <StatCard label="Total piutang (saat ini)" value={<Money value={r.receivable.remaining} />} />
        <StatCard label="Total utang (saat ini)" value={<Money value={r.payable.remaining} />} />
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="print-plain break-inside-avoid">
          <CardHeader title={r.unit === "day" ? "Penjualan per hari" : "Penjualan per bulan"} />
          <CardBody className="pt-2">
            <SalesChart data={r.series} height={240} />
          </CardBody>
        </Card>
        <Card className="print-plain break-inside-avoid">
          <CardHeader title="Pemasukan vs pengeluaran" />
          <CardBody className="pt-2">
            <CashFlowChart data={r.series} height={240} />
          </CardBody>
        </Card>
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="print-plain break-inside-avoid">
          <CardHeader title="Laba rugi sederhana" description="Omzet ≠ keuntungan. Modal tambahan & pembelian stok bukan pendapatan/biaya." />
          <CardBody className="pt-3">
            <dl className="space-y-2 text-sm">
              <PL label="Penjualan bersih (omzet)" value={r.omzet} />
              <PL label="Harga pokok penjualan (HPP)" value={-r.hpp} />
              <PL label="Laba kotor" value={r.grossProfit} strong />
              <PL label="Pendapatan lain" value={r.otherRevenue} />
              <PL label="Biaya operasional" value={-r.operatingExpenses} />
              <PL label="Estimasi laba bersih" value={r.netProfit} strong />
            </dl>
            {r.discount > 0 && <p className="mt-3 text-xs text-muted-foreground">Termasuk potongan/diskon {new Intl.NumberFormat("id-ID").format(r.discount)}.</p>}
            {r.unpaidSales > 0 && (
              <p className="mt-1 text-xs text-muted-foreground">
                {new Intl.NumberFormat("id-ID").format(r.unpaidSales)} dari omzet periode ini masih berupa bon (belum jadi uang).
              </p>
            )}
          </CardBody>
        </Card>

        <Card className="print-plain break-inside-avoid">
          <CardHeader title="Rincian kas per kategori" />
          <CardBody className="grid gap-6 pt-3 sm:grid-cols-2">
            <CategoryList title="Masuk" rows={r.incomeByCategory} tone="text-success" />
            <CategoryList title="Keluar" rows={r.expenseByCategory} tone="text-danger" />
          </CardBody>
        </Card>
      </section>

      <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="print-plain break-inside-avoid">
          <CardHeader title="Produk terlaris" />
          <div className="mt-3">
            {r.topProducts.length === 0 ? (
              <p className="px-5 pb-5 text-sm text-muted-foreground">Belum ada penjualan di periode ini.</p>
            ) : (
              <Table>
                <THead>
                  <tr>
                    <TH>Barang</TH>
                    <TH className="text-right">Terjual</TH>
                    <TH className="text-right">Omzet</TH>
                    <TH className="text-right">Laba kotor</TH>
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
          <CardHeader title="Produk kurang laku" description="Penjualan paling sedikit di periode ini" />
          <div className="mt-3">
            <Table>
              <THead>
                <tr>
                  <TH>Barang</TH>
                  <TH className="text-right">Terjual</TH>
                  <TH className="text-right">Stok</TH>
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

function PL({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3", strong && "border-t border-border pt-2 font-semibold")}>
      <dt className={strong ? "" : "text-muted-foreground"}>{label}</dt>
      <dd>
        <Money value={value} className={value < 0 && !strong ? "text-muted-foreground" : ""} />
      </dd>
    </div>
  );
}

function CategoryList({ title, rows, tone }: { title: string; rows: Array<{ name: string; total: number }>; tone: string }) {
  return (
    <div>
      <p className="mb-2 text-[13px] font-medium">{title}</p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">—</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {rows.map((r) => (
            <li key={r.name} className="flex justify-between gap-2">
              <span className="min-w-0 text-muted-foreground">{r.name}</span>
              <Money value={r.total} className={tone} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
