import type { Metadata } from "next";
import Link from "next/link";
import { Download, Plus, ShoppingCart } from "lucide-react";
import { FilterBar } from "@/components/forms";
import { EmptyState, ListRow, Money, PageHeader, Pagination } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form-controls";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime } from "@/lib/dates";
import { buildQuery, readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { listSales } from "@/server/services/sales";

import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Penjualan") };
}

function SaleStatus({ status, paid, total }: { status: string; paid: number; total: number }) {
  if (status === "voided") return <Badge><T>{"Dibatalkan"}</T></Badge>;
  if (paid < total) return <Badge tone="warning"><T>{"Bon"}</T></Badge>;
  return <Badge tone="success"><T>{"Lunas"}</T></Badge>;
}

export default async function SalesPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getT();
  const auth = await requireAuth();
  const params = await readParams(searchParams);
  const data = await listSales(auth.ctx, params as Parameters<typeof listSales>[1]);
  const offset = auth.settings.timezoneOffsetMin;

  return (
    <>
      <PageHeader
        title={<T>{"Penjualan"}</T>}
        description={<T>{"Riwayat transaksi penjualan. Pembatalan tetap tersimpan sebagai jejak audit."}</T>}
        actions={
          <>
            <Button asChild variant="secondary">
              <a href={`/api/export/sales${buildQuery({ from: params.from, to: params.to, status: params.status, q: params.q })}`}>
                <Download /> {" "}<T>{"Ekspor CSV"}</T></a>
            </Button>
            <Button asChild>
              <Link href="/sales/new">
                <Plus /> {" "}<T>{"Penjualan baru"}</T></Link>
            </Button>
          </>
        }
      />
      <Card>
        <div className="border-b border-border p-3 sm:p-4">
          <FilterBar searchPlaceholder={t("No. transaksi, pelanggan, barang…")}>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <Input type="date" name="from" defaultValue={params.from} aria-label={t("Dari tanggal")} className="sm:w-40" />
              <Input type="date" name="to" defaultValue={params.to} aria-label={t("Sampai tanggal")} className="sm:w-40" />
              <div className="col-span-2 sm:w-40">
                <Select name="status" defaultValue={params.status ?? ""} aria-label={t("Status")}>
                  <option value="">{t("Selesai")}</option>
                  <option value="voided">{t("Dibatalkan")}</option>
                  <option value="all">{t("Semua")}</option>
                </Select>
              </div>
            </div>
          </FilterBar>
        </div>
        <div className="flex items-center justify-between border-b border-border px-4 py-2.5 text-sm sm:px-5">
          <span className="text-muted-foreground"><T vars={{ n: data.total }}>{"{n} transaksi"}</T></span>
          <span>
            <T>{"Total"}</T>{" "}<Money value={data.sum} className="font-semibold" />
          </span>
        </div>
        {data.rows.length === 0 ? (
          <EmptyState
            icon={ShoppingCart}
            title={<T>{"Belum ada penjualan"}</T>}
            description={<T>{"Transaksi yang Anda catat akan muncul di sini."}</T>}
            action={
              <Button asChild>
                <Link href="/sales/new"><T>{"Catat penjualan"}</T></Link>
              </Button>
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <THead>
                  <tr>
                    <TH><T>{"No. transaksi"}</T></TH>
                    <TH><T>{"Waktu"}</T></TH>
                    <TH><T>{"Barang"}</T></TH>
                    <TH><T>{"Pelanggan"}</T></TH>
                    <TH className="text-right"><T>{"Total"}</T></TH>
                    <TH><T>{"Status"}</T></TH>
                  </tr>
                </THead>
                <TBody>
                  {data.rows.map((s) => (
                    <TR key={s.id}>
                      <TD>
                        <Link href={`/sales/${s.id}`} className="font-medium num hover:underline">
                          {s.number}
                        </Link>
                      </TD>
                      <TD className="whitespace-nowrap text-muted-foreground">{formatDateTime(s.occurredAt, offset, auth.locale)}</TD>
                      <TD className="max-w-72 truncate text-muted-foreground">{s.itemsSummary}</TD>
                      <TD>{s.customerName ?? <span className="text-muted-foreground"><T>{"Umum"}</T></span>}</TD>
                      <TD className="text-right">
                        <Money value={s.total} className={s.status === "voided" ? "text-muted-foreground line-through" : ""} />
                      </TD>
                      <TD>
                        <SaleStatus status={s.status} paid={s.paid} total={s.total} />
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
            <ul className="md:hidden">
              {data.rows.map((s) => (
                <ListRow
                  key={s.id}
                  href={`/sales/${s.id}`}
                  title={<span className="num">{s.number}</span>}
                  meta={
                    <>
                      {formatDateTime(s.occurredAt, offset, auth.locale)}
                      <span className="block truncate">{s.itemsSummary}</span>
                    </>
                  }
                  right={<Money value={s.total} className={s.status === "voided" ? "text-muted-foreground line-through" : ""} />}
                  rightMeta={<SaleStatus status={s.status} paid={s.paid} total={s.total} />}
                />
              ))}
            </ul>
          </>
        )}
        <Pagination page={data.page} pageCount={data.pageCount} total={data.total} basePath="/sales" params={params} />
      </Card>
    </>
  );
}
