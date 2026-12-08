import { NextResponse, type NextRequest } from "next/server";
import { toLocalDateString } from "@/lib/dates";
import { cashSourceLabel, paymentMethodLabel, type CashSource, type PaymentMethod } from "@/lib/labels";
import { getAuth } from "@/server/auth/session";
import { periodFromParams } from "@/server/period";
import { toCsv } from "@/server/services/backup";
import { listCashEntries } from "@/server/services/cash";
import { listProducts } from "@/server/services/inventory";
import { getFinancialReport } from "@/server/services/reports";
import { listSales } from "@/server/services/sales";

/** CSV exports. Same session check and store scoping as every page. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ resource: string }> }) {
  const auth = await getAuth();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { resource } = await params;
  const q = Object.fromEntries(req.nextUrl.searchParams.entries());
  const offset = auth.settings.timezoneOffsetMin;
  const stamp = toLocalDateString(new Date(), offset);
  let csv: string;

  switch (resource) {
    case "sales": {
      const data = await listSales(auth.ctx, q, { all: true });
      csv = toCsv(
        data.rows.map((s) => ({
          ...s,
          occurredAt: s.occurredAt.toISOString(),
          status: s.status === "voided" ? "Dibatalkan" : s.paid < s.total ? "Bon" : "Lunas",
          unpaid: s.total - s.paid,
        })),
        [
          { key: "number", label: "No. Transaksi" },
          { key: "occurredAt", label: "Waktu (UTC)" },
          { key: "customerName", label: "Pelanggan" },
          { key: "itemsSummary", label: "Barang" },
          { key: "total", label: "Total" },
          { key: "paid", label: "Dibayar" },
          { key: "unpaid", label: "Sisa" },
          { key: "status", label: "Status" },
        ],
      );
      break;
    }
    case "products": {
      const rows = [];
      for (let page = 1; ; page++) {
        const data = await listProducts(auth.ctx, { page });
        rows.push(...data.rows);
        if (page >= data.pageCount) break;
      }
      csv = toCsv(rows, [
        { key: "name", label: "Nama" },
        { key: "sku", label: "Kode" },
        { key: "categoryName", label: "Kategori" },
        { key: "baseUnit", label: "Satuan dasar" },
        { key: "buyPrice", label: "Harga beli" },
        { key: "sellPrice", label: "Harga jual" },
        { key: "stockQty", label: "Stok" },
        { key: "minStock", label: "Stok minimum" },
      ]);
      break;
    }
    case "income":
    case "expenses": {
      const rows = [];
      for (let page = 1; ; page++) {
        const data = await listCashEntries(auth.ctx, resource === "income" ? "in" : "out", { ...q, page });
        rows.push(...data.rows);
        if (page >= data.pageCount) break;
      }
      csv = toCsv(
        rows.map((r) => ({
          ...r,
          occurredAt: r.occurredAt.toISOString(),
          method: paymentMethodLabel[r.method as PaymentMethod],
          sourceType: cashSourceLabel[r.sourceType as CashSource],
        })),
        [
          { key: "occurredAt", label: "Waktu (UTC)" },
          { key: "categoryName", label: "Kategori" },
          { key: "description", label: "Keterangan" },
          { key: "method", label: "Metode" },
          { key: "amount", label: "Nominal" },
          { key: "sourceType", label: "Sumber" },
        ],
      );
      break;
    }
    case "report": {
      const period = periodFromParams(q, "month", offset);
      const r = await getFinancialReport(auth.ctx, period);
      const summary = [
        { item: "Periode", value: `${period.fromDate} s/d ${period.toDate}` },
        { item: "Omzet", value: r.omzet },
        { item: "Jumlah transaksi", value: r.salesCount },
        { item: "HPP", value: r.hpp },
        { item: "Laba kotor", value: r.grossProfit },
        { item: "Pendapatan lain", value: r.otherRevenue },
        { item: "Biaya operasional", value: r.operatingExpenses },
        { item: "Estimasi laba bersih", value: r.netProfit },
        { item: "Pemasukan kas", value: r.cashIn },
        { item: "Pengeluaran kas", value: r.cashOut },
        { item: "Selisih arus kas", value: r.netCash },
        { item: "Piutang (saat ini)", value: r.receivable.remaining },
        { item: "Utang (saat ini)", value: r.payable.remaining },
        { item: "", value: "" },
        { item: "Tanggal", value: "Penjualan | Kas masuk | Kas keluar" },
        ...r.series.map((s) => ({ item: s.bucket, value: `${s.sales} | ${s.cashIn} | ${s.cashOut}` })),
      ];
      csv = toCsv(summary, [
        { key: "item", label: "Keterangan" },
        { key: "value", label: "Nilai" },
      ]);
      break;
    }
    default:
      return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="myzflow-${resource}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
