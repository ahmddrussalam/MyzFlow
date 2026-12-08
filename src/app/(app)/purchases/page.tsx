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

export const metadata: Metadata = { title: "Pembelian" };

function Status({ status, paid, total }: { status: string; paid: number; total: number }) {
  if (status === "voided") return <Badge>Dibatalkan</Badge>;
  if (paid < total) return <Badge tone="warning">Utang</Badge>;
  return <Badge tone="success">Lunas</Badge>;
}

export default async function PurchasesPage({ searchParams }: { searchParams: SearchParams }) {
  const auth = await requireAuth();
  const params = await readParams(searchParams);
  const data = await listPurchases(auth.ctx, params as Parameters<typeof listPurchases>[1]);
  const offset = auth.settings.timezoneOffsetMin;
  return (
    <>
      <PageHeader
        title="Pembelian"
        description="Belanja stok dari supplier. Stok bertambah, uang keluar, dan utang tercatat dalam satu langkah."
        actions={
          <Button asChild>
            <Link href="/purchases/new">
              <Plus /> Pembelian baru
            </Link>
          </Button>
        }
      />
      <Card>
        <div className="border-b border-border p-3 sm:p-4">
          <FilterBar searchPlaceholder="No. pembelian atau supplier…">
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <Input type="date" name="from" defaultValue={params.from} aria-label="Dari tanggal" className="sm:w-40" />
              <Input type="date" name="to" defaultValue={params.to} aria-label="Sampai tanggal" className="sm:w-40" />
              <div className="col-span-2 sm:w-40">
                <Select name="status" defaultValue={params.status ?? ""} aria-label="Status">
                  <option value="">Selesai</option>
                  <option value="voided">Dibatalkan</option>
                  <option value="all">Semua</option>
                </Select>
              </div>
            </div>
          </FilterBar>
        </div>
        <div className="flex items-center justify-between border-b border-border px-4 py-2.5 text-sm sm:px-5">
          <span className="text-muted-foreground">{data.total} pembelian</span>
          <span>
            Total <Money value={data.sum} className="font-semibold" />
          </span>
        </div>
        {data.rows.length === 0 ? (
          <EmptyState icon={PackagePlus} title="Belum ada pembelian" description="Catat belanja stok agar stok, kas, dan utang supplier selalu sinkron." />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <THead>
                  <tr>
                    <TH>No.</TH>
                    <TH>Waktu</TH>
                    <TH>Barang</TH>
                    <TH>Supplier</TH>
                    <TH className="text-right">Total</TH>
                    <TH>Status</TH>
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
                      <TD className="whitespace-nowrap text-muted-foreground">{formatDateTime(p.occurredAt, offset)}</TD>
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
                      {p.supplierName ?? "Tanpa supplier"} · {formatDateTime(p.occurredAt, offset)}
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
