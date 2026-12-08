import type { Metadata } from "next";
import Link from "next/link";
import { History } from "lucide-react";
import { FilterBar } from "@/components/forms";
import { EmptyState, ListRow, PageHeader, Pagination } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/form-controls";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime } from "@/lib/dates";
import { movementTypeLabel, type MovementType } from "@/lib/labels";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { listMovements, listProductOptions } from "@/server/services/inventory";

import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Riwayat Stok") };
}

function refLink(refType: string | null, refId: string | null) {
  if (!refId) return null;
  if (refType === "sale") return `/sales/${refId}`;
  if (refType === "purchase") return `/purchases/${refId}`;
  return null;
}

export default async function MovementsPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getT();
  const auth = await requireAuth();
  const params = await readParams(searchParams);
  const [data, products] = await Promise.all([
    listMovements(auth.ctx, params as Parameters<typeof listMovements>[1]),
    listProductOptions(auth.ctx),
  ]);
  const offset = auth.settings.timezoneOffsetMin;

  return (
    <>
      <PageHeader title={<T>{"Riwayat Stok"}</T>} description={<T>{"Catatan setiap barang masuk dan keluar: stok sebelum, perubahan, dan sesudah."}</T>} />
      <Card>
        <div className="border-b border-border p-3 sm:p-4">
          <FilterBar>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <div className="sm:w-64">
                <Select name="productId" defaultValue={params.productId ?? ""} aria-label={t("Barang")}>
                  <option value="">{t("Semua barang")}</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="sm:w-48">
                <Select name="type" defaultValue={params.type ?? ""} aria-label={t("Jenis")}>
                  <option value="">{t("Semua jenis")}</option>
                  {Object.entries(movementTypeLabel).map(([value, label]) => (
                    <option key={value} value={value}>
                      {t(label)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </FilterBar>
        </div>
        {data.rows.length === 0 ? (
          <EmptyState icon={History} title={<T>{"Belum ada pergerakan stok"}</T>} />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <THead>
                  <tr>
                    <TH><T>{"Waktu"}</T></TH>
                    <TH><T>{"Barang"}</T></TH>
                    <TH><T>{"Jenis & alasan"}</T></TH>
                    <TH className="text-right"><T>{"Sebelum"}</T></TH>
                    <TH className="text-right"><T>{"Perubahan"}</T></TH>
                    <TH className="text-right"><T>{"Sesudah"}</T></TH>
                    <TH><T>{"Oleh"}</T></TH>
                  </tr>
                </THead>
                <TBody>
                  {data.rows.map((m) => {
                    const href = refLink(m.refType, m.refId);
                    return (
                      <TR key={m.id}>
                        <TD className="whitespace-nowrap text-muted-foreground">{formatDateTime(m.createdAt, offset, auth.locale)}</TD>
                        <TD>
                          <Link href={`/inventory/products/${m.productId}`} className="font-medium hover:underline">
                            {m.productName}
                          </Link>
                        </TD>
                        <TD>
                          <div>{t(movementTypeLabel[m.type as MovementType])}</div>
                          {m.reason && (
                            <div className="max-w-72 truncate text-xs text-muted-foreground">
                              {href ? (
                                <Link href={href} className="hover:underline">
                                  {t(m.reason)}
                                </Link>
                              ) : (
                                t(m.reason)
                              )}
                            </div>
                          )}
                        </TD>
                        <TD className="text-right num">{m.qtyBefore}</TD>
                        <TD className={`text-right font-medium num ${m.qtyChange > 0 ? "text-success" : "text-danger"}`}>
                          {m.qtyChange > 0 ? "+" : ""}
                          {m.qtyChange} <span className="text-xs font-normal text-muted-foreground">{m.baseUnit}</span>
                        </TD>
                        <TD className="text-right num">{m.qtyAfter}</TD>
                        <TD className="text-muted-foreground">{m.userName ?? "—"}</TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            </div>
            <ul className="md:hidden">
              {data.rows.map((m) => (
                <ListRow
                  key={m.id}
                  href={refLink(m.refType, m.refId) ?? `/inventory/products/${m.productId}`}
                  title={m.productName}
                  meta={`${t(movementTypeLabel[m.type as MovementType])} · ${formatDateTime(m.createdAt, offset, auth.locale)}`}
                  right={
                    <span className={m.qtyChange > 0 ? "text-success" : "text-danger"}>
                      {m.qtyChange > 0 ? "+" : ""}
                      {m.qtyChange} {m.baseUnit}
                    </span>
                  }
                  rightMeta={
                    <span className="text-xs text-muted-foreground num">
                      {m.qtyBefore} → {m.qtyAfter}
                    </span>
                  }
                />
              ))}
            </ul>
          </>
        )}
        <Pagination page={data.page} pageCount={data.pageCount} total={data.total} basePath="/inventory/movements" params={params} />
      </Card>
    </>
  );
}
