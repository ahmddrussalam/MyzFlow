import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Ban } from "lucide-react";
import { ListRow, Money, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime } from "@/lib/dates";
import { paymentMethodLabel, type PaymentMethod } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { requireAuth } from "@/server/auth/session";
import { getPurchase } from "@/server/services/purchases";
import { VoidPurchaseButton } from "./void-button";

export const metadata: Metadata = { title: "Detail Pembelian" };

export default async function PurchaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  const po = await getPurchase(auth.ctx, id).catch(() => undefined);
  if (!po) notFound();
  const offset = auth.settings.timezoneOffsetMin;
  const voided = po.status === "voided";
  return (
    <>
      <PageHeader
        back={{ href: "/purchases", label: "Pembelian" }}
        title={
          <span className="flex flex-wrap items-center gap-2">
            <span className="num">{po.number}</span>
            {voided ? <Badge>Dibatalkan</Badge> : po.paid < po.total ? <Badge tone="warning">Utang</Badge> : <Badge tone="success">Lunas</Badge>}
          </span>
        }
        description={`${formatDateTime(po.occurredAt, offset)} · ${po.supplierName ?? "Tanpa supplier"} · oleh ${po.userName ?? "—"}`}
        actions={!voided && <VoidPurchaseButton id={id} number={po.number} />}
      />
      {voided && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-border bg-muted px-4 py-3 text-sm">
          <Ban className="mt-0.5 size-4 shrink-0" />
          <span>
            Dibatalkan {po.voidedAt && formatDateTime(po.voidedAt, offset)} — <i>{po.voidReason}</i>. Stok sudah dikurangi kembali dan uangnya tidak dihitung lagi.
          </span>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader title="Barang masuk" />
          <ul className="mt-2 md:hidden">
            {po.items.map((i) => (
              <ListRow
                key={i.id}
                href={`/inventory/products/${i.productId}`}
                title={i.productName}
                meta={
                  <span className="num">
                    {i.qty} {i.unitName} × {formatRupiah(i.unitCost)}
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
                  <TH>Barang</TH>
                  <TH className="text-right">Jumlah</TH>
                  <TH className="text-right">Harga beli</TH>
                  <TH className="text-right">Subtotal</TH>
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
                <dt>Total</dt>
                <dd>
                  <Money value={po.total} />
                </dd>
              </div>
              {po.payments.map((p, i) => (
                <div key={i} className="flex justify-between">
                  <dt className="text-muted-foreground">Dibayar · {paymentMethodLabel[p.method as PaymentMethod]}</dt>
                  <dd>
                    <Money value={p.amount} />
                  </dd>
                </div>
              ))}
              {po.total > po.paid && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Sisa (utang)</dt>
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
