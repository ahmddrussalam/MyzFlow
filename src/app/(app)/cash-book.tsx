import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { FilterBar } from "@/components/forms";
import { EmptyState, ListRow, Money, PageHeader, Pagination } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/form-controls";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime, toLocalDateTimeInput, maxLocalDateTimeInput } from "@/lib/dates";
import { cashSourceLabel, paymentMethodLabel, paymentMethods, type CashSource, type PaymentMethod } from "@/lib/labels";
import type { AuthContext } from "@/server/auth/session";
import { listCashCategories, listCashEntries, type Direction } from "@/server/services/cash";
import { CashEntryDialog, CashEntryRowActions } from "./cash-entry-dialog";

import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
function sourceHref(type: CashSource, id: string | null, parentId: string | null) {
  if (type === "sale" && id) return `/sales/${id}`;
  if (type === "purchase" && id) return `/purchases/${id}`;
  if (type === "receivable_payment" && parentId) return `/receivables/${parentId}`;
  if (type === "payable_payment" && parentId) return `/payables/${parentId}`;
  return null;
}

/** Pemasukan and Pengeluaran are two views of the same cash book. */
export async function CashBookPage({
  auth,
  params,
  direction,
}: {
  auth: AuthContext;
  params: Record<string, string | undefined>;
  direction: Direction;
}) {
  const t = await getT();
  const [data, categories] = await Promise.all([
    listCashEntries(auth.ctx, direction, params as Parameters<typeof listCashEntries>[2]),
    listCashCategories(auth.ctx, direction),
  ]);
  const offset = auth.settings.timezoneOffsetMin;
  const isIn = direction === "in";
  const manualCategories = categories.filter((c) => !c.systemKey).map((c) => ({ id: c.id, name: c.name }));
  const basePath = isIn ? "/income" : "/expenses";
  const nowLocal = maxLocalDateTimeInput(offset);

  return (
    <>
      <PageHeader
        title={isIn ? <T>{"Pemasukan"}</T> : <T>{"Pengeluaran"}</T>}
        description={
          isIn
            ? <T>{"Semua uang yang benar-benar diterima. Penjualan & pembayaran piutang tercatat otomatis."}</T>
            : <T>{"Semua uang yang benar-benar dibayarkan. Pembelian stok & pembayaran utang tercatat otomatis."}</T>
        }
        actions={<CashEntryDialog direction={direction} categories={manualCategories} nowLocal={nowLocal} />}
      />
      <Card>
        <div className="border-b border-border p-3 sm:p-4">
          <FilterBar searchPlaceholder={t("Cari keterangan…")}>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
              <div className="sm:w-48">
                <Select name="categoryId" defaultValue={params.categoryId ?? ""} aria-label={t("Kategori")}>
                  <option value="">{t("Semua kategori")}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {t(c.name)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="sm:w-36">
                <Select name="method" defaultValue={params.method ?? ""} aria-label={t("Metode")}>
                  <option value="">{t("Semua metode")}</option>
                  {paymentMethods.map((m) => (
                    <option key={m} value={m}>
                      {t(paymentMethodLabel[m])}
                    </option>
                  ))}
                </Select>
              </div>
              <Input type="date" name="from" defaultValue={params.from} aria-label={t("Dari tanggal")} className="sm:w-40" />
              <Input type="date" name="to" defaultValue={params.to} aria-label={t("Sampai tanggal")} className="sm:w-40" />
            </div>
          </FilterBar>
        </div>
        <div className="flex items-center justify-between border-b border-border px-4 py-2.5 text-sm sm:px-5">
          <span className="text-muted-foreground">{t("{n} catatan", { n: data.total })}</span>
          <span>
            {isIn ? t("Total pemasukan") : t("Total pengeluaran")}{" "}
            <Money value={data.sum} className={isIn ? "font-semibold text-success" : "font-semibold text-danger"} />
          </span>
        </div>
        {data.rows.length === 0 ? (
          <EmptyState icon={isIn ? ArrowDownLeft : ArrowUpRight} title={t(isIn ? "Belum ada pemasukan" : "Belum ada pengeluaran")} description={<T>{"Coba ubah filter, atau tambahkan catatan baru."}</T>} />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <THead>
                  <tr>
                    <TH><T>{"Waktu"}</T></TH>
                    <TH><T>{"Kategori"}</T></TH>
                    <TH><T>{"Keterangan"}</T></TH>
                    <TH><T>{"Metode"}</T></TH>
                    <TH className="text-right"><T>{"Nominal"}</T></TH>
                    <TH className="w-24" />
                  </tr>
                </THead>
                <TBody>
                  {data.rows.map((e) => {
                    const href = sourceHref(e.sourceType, e.sourceId, e.sourceParentId);
                    return (
                      <TR key={e.id}>
                        <TD className="whitespace-nowrap text-muted-foreground">{formatDateTime(e.occurredAt, offset, auth.locale)}</TD>
                        <TD>
                          <div className="font-medium">{t(e.categoryName)}</div>
                          {e.sourceType !== "manual" && (
                            <Badge tone="primary" className="mt-0.5">
                              <T>{"Otomatis ·"}</T>{" "}{t(cashSourceLabel[e.sourceType])}
                            </Badge>
                          )}
                        </TD>
                        <TD className="max-w-80 truncate text-muted-foreground">
                          {href ? (
                            <Link href={href} className="hover:underline">
                              {t(e.description ?? "")}
                            </Link>
                          ) : (
                            (e.description ? t(e.description) : "—")
                          )}
                        </TD>
                        <TD>{t(paymentMethodLabel[e.method as PaymentMethod])}</TD>
                        <TD className="text-right font-medium">
                          <Money value={e.amount} />
                        </TD>
                        <TD className="text-right">
                          {e.sourceType === "manual" && (
                            <CashEntryRowActions
                              direction={direction}
                              categories={manualCategories}
                              nowLocal={nowLocal}
                              entry={{
                                id: e.id,
                                amount: e.amount,
                                categoryId: e.categoryId,
                                method: e.method as PaymentMethod,
                                occurredAt: toLocalDateTimeInput(e.occurredAt, offset),
                                description: e.description ?? "",
                              }}
                            />
                          )}
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            </div>
            <ul className="md:hidden">
              {data.rows.map((e) => (
                <ListRow
                  key={e.id}
                  href={sourceHref(e.sourceType, e.sourceId, e.sourceParentId) ?? undefined}
                  title={t(e.categoryName)}
                  meta={
                    <>
                      {formatDateTime(e.occurredAt, offset, auth.locale)} · {t(paymentMethodLabel[e.method as PaymentMethod])}
                      {e.description && <span className="block truncate">{t(e.description)}</span>}
                    </>
                  }
                  right={<Money value={e.amount} />}
                  rightMeta={
                    e.sourceType === "manual" ? (
                      <CashEntryRowActions
                        direction={direction}
                        categories={manualCategories}
                        nowLocal={nowLocal}
                        entry={{
                          id: e.id,
                          amount: e.amount,
                          categoryId: e.categoryId,
                          method: e.method as PaymentMethod,
                          occurredAt: toLocalDateTimeInput(e.occurredAt, offset),
                          description: e.description ?? "",
                        }}
                      />
                    ) : (
                      <Badge tone="primary"><T>{"Otomatis"}</T></Badge>
                    )
                  }
                />
              ))}
            </ul>
          </>
        )}
        <Pagination page={data.page} pageCount={data.pageCount} total={data.total} basePath={basePath} params={params} />
      </Card>
    </>
  );
}
