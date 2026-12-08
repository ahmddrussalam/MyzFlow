import type { Metadata } from "next";
import Link from "next/link";
import { PackagePlus, Plus } from "lucide-react";
import { FilterBar } from "@/components/forms";
import { EmptyState, ListRow, Money, PageHeader, Pagination } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form-controls";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime } from "@/lib/dates";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { listPurchases } from "@/server/services/purchases";

import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Pembelian") };
}

function Status({ status, paid, total }: { status: string; paid: number; total: number }) {
  if (status === "voided") return <Badge><T>{"Dibatalkan"}</T></Badge>;
  if (paid < total) return <Badge tone="warning"><T>{"Utang"}</T></Badge>;
  return <Badge tone="success"><T>{"Lunas"}</T></Badge>;
}

export default async function PurchasesPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getT();
  const auth = await requireAuth();
  const params = await readParams(searchParams);
  const data = await listPurchases(auth.ctx, params as Parameters<typeof listPurchases>[1]);
  const offset = auth.settings.timezoneOffsetMin;
  return (
    <>
      <PageHeader
        title={<T>{"Pembelian"}</T>}
        description={<T>{"Belanja stok dari supplier. Stok bertambah, uang keluar, dan utang tercatat dalam satu langkah."}</T>}
        actions={
          <Button asChild>
            <Link href="/purchases/new">
              <Plus /> {" "}<T>{"Pembelian baru"}</T></Link>
          </Button>
        }
      />
      <Card>
        <div className="border-b border-border p-3 sm:p-4">
          <FilterBar searchPlaceholder={t("No. pembelian atau supplier…")}>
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
          <span className="text-muted-foreground"><T vars={{ n: data.total }}>{"{n} pembelian"}</T></span>
          <span>
            <T>{"Total"}</T>{" "}<Money value={data.sum} className="font-semibold" />
          </span>
        </div>
        {data.rows.length === 0 ? (
          <EmptyState icon={PackagePlus} title={<T>{"Belum ada pembelian"}</T>} description={<T>{"Catat belanja stok agar stok, kas, dan utang supplier selalu sinkron."}</T>} />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <THead>
                  <tr>
                    <TH><T>{"No."}</T></TH>
                    <TH><T>{"Waktu"}</T></TH>
                    <TH><T>{"Barang"}</T></TH>
                    <TH><T>{"Supplier"}</T></TH>
                    <TH className="text-right"><T>{"Total"}</T></TH>
                    <TH><T>{"Status"}</T></TH>
                  </tr>
                </THead>
                <TBody>
                  {data.rows.map((p) => (
                    <TR key={p.id}>
                      <TD>
                        <Link href={`/purchases/${p.id}`} className="font-medium num hover:underline">
                          {p.number}
                        </Link>
                      </TD>
                      <TD className="whitespace-nowrap text-muted-foreground">{formatDateTime(p.occurredAt, offset, auth.locale)}</TD>
                      <TD className="max-w-72 truncate text-muted-foreground">{p.itemsSummary}</TD>
                      <TD>{p.supplierName ?? <span className="text-muted-foreground">—</span>}</TD>
                      <TD className="text-right">
                        <Money value={p.total} className={p.status === "voided" ? "text-muted-foreground line-through" : ""} />
                      </TD>
                      <TD>
                        <Status status={p.status} paid={p.paid} total={p.total} />
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
            <ul className="md:hidden">
              {data.rows.map((p) => (
                <ListRow
                  key={p.id}
                  href={`/purchases/${p.id}`}
                  title={<span className="num">{p.number}</span>}
                  meta={
                    <>
                      {p.supplierName ?? <T>{"Tanpa supplier"}</T>} · {formatDateTime(p.occurredAt, offset, auth.locale)}
                      <span className="block truncate">{p.itemsSummary}</span>
                    </>
                  }
                  right={<Money value={p.total} />}
                  rightMeta={<Status status={p.status} paid={p.paid} total={p.total} />}
                />
              ))}
            </ul>
          </>
        )}
        <Pagination page={data.page} pageCount={data.pageCount} total={data.total} basePath="/purchases" params={params} />
      </Card>
    </>
  );
}
