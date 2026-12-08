import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Ban } from "lucide-react";
import { ListRow, Money, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime } from "@/lib/dates";
import { paymentMethodLabel, type PaymentMethod } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { requireAuth } from "@/server/auth/session";
import { getPurchase } from "@/server/services/purchases";
import { VoidPurchaseButton } from "./void-button";

import { T } from "@/i18n/client";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Detail Pembelian") };
}

export default async function PurchaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  const t = await getT();
  const po = await getPurchase(auth.ctx, id).catch(() => undefined);
  if (!po) notFound();
  const offset = auth.settings.timezoneOffsetMin;
  const voided = po.status === "voided";
  return (
    <>
      <PageHeader
        back={{ href: "/purchases", label: <T>{"Pembelian"}</T> }}
        title={
          <span className="flex flex-wrap items-center gap-2">
            <span className="num">{po.number}</span>
            {voided ? <Badge><T>{"Dibatalkan"}</T></Badge> : po.paid < po.total ? <Badge tone="warning"><T>{"Utang"}</T></Badge> : <Badge tone="success"><T>{"Lunas"}</T></Badge>}
          </span>
        }
        description={`${formatDateTime(po.occurredAt, offset, auth.locale)} · ${po.supplierName ?? t("Tanpa supplier")} · ${t("oleh {name}", { name: po.userName ?? "—" })}`}
        actions={!voided && <VoidPurchaseButton id={id} number={po.number} />}
      />
      {voided && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-border bg-muted px-4 py-3 text-sm">
          <Ban className="mt-0.5 size-4 shrink-0" />
          <span>
            <T>{"Dibatalkan"}</T>{" "}{po.voidedAt && formatDateTime(po.voidedAt, offset, auth.locale)} — <i>{po.voidReason}</i><T>{". Stok sudah dikurangi kembali dan uangnya tidak dihitung lagi."}</T></span>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader title={<T>{"Barang masuk"}</T>} />
          <ul className="mt-2 md:hidden">
            {po.items.map((i) => (
              <ListRow
                key={i.id}
                href={`/inventory/products/${i.productId}`}
                title={i.productName}
                meta={
                  <span className="num">
                    {i.qty} {i.unitName} × {formatMoney(i.unitCost, auth.currency)}
                  </span>
                }
                right={<Money value={i.subtotal} />}
              />
            ))}
          </ul>
          <div className="mt-3 hidden md:block">
            <Table>
              <THead>
                <tr>
                  <TH><T>{"Barang"}</T></TH>
                  <TH className="text-right"><T>{"Jumlah"}</T></TH>
                  <TH className="text-right"><T>{"Harga beli"}</T></TH>
                  <TH className="text-right"><T>{"Subtotal"}</T></TH>
                </tr>
              </THead>
              <TBody>
                {po.items.map((i) => (
                  <TR key={i.id}>
                    <TD>
                      <Link href={`/inventory/products/${i.productId}`} className="font-medium hover:underline">
                        {i.productName}
                      </Link>
                    </TD>
                    <TD className="text-right num">
                      {i.qty} {i.unitName}
                    </TD>
                    <TD className="text-right">
                      <Money value={i.unitCost} />
                    </TD>
                    <TD className="text-right font-medium">
                      <Money value={i.subtotal} />
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
        </Card>
        <Card>
          <CardBody>
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between text-base font-semibold">
                <dt><T>{"Total"}</T></dt>
                <dd>
                  <Money value={po.total} />
                </dd>
              </div>
              {po.payments.map((p, i) => (
                <div key={i} className="flex justify-between">
                  <dt className="text-muted-foreground"><T>{"Dibayar ·"}</T>{" "}<T>{paymentMethodLabel[p.method as PaymentMethod]}</T></dt>
                  <dd>
                    <Money value={p.amount} />
                  </dd>
                </div>
              ))}
              {po.total > po.paid && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground"><T>{"Sisa (utang)"}</T></dt>
                  <dd>
                    {po.payableId ? (
                      <Link href={`/payables/${po.payableId}`} className="text-warning hover:underline">
                        <Money value={po.total - po.paid} />
                      </Link>
                    ) : (
                      <Money value={po.total - po.paid} />
                    )}
                  </dd>
                </div>
              )}
            </dl>
            {po.note && <p className="mt-4 border-t border-border pt-4 text-sm text-muted-foreground">{po.note}</p>}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
