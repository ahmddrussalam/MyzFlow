import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Printer } from "lucide-react";
import { ListRow, Money, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime } from "@/lib/dates";
import { paymentMethodLabel, type PaymentMethod } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { requireAuth } from "@/server/auth/session";
import { getSale } from "@/server/services/sales";
import { SaleNote, VoidSaleButton } from "./sale-detail-actions";

import { T } from "@/i18n/client";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Detail Penjualan") };
}

export default async function SaleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  const t = await getT();
  const sale = await getSale(auth.ctx, id).catch(() => undefined);
  if (!sale) notFound();
  const offset = auth.settings.timezoneOffsetMin;
  const voided = sale.status === "voided";
  const unpaid = sale.total - sale.paid;
  const hpp = sale.items.reduce((a, i) => a + i.costTotal, 0);

  return (
    <>
      <PageHeader
        back={{ href: "/sales", label: <T>{"Penjualan"}</T> }}
        title={
          <span className="flex flex-wrap items-center gap-2">
            <span className="num">{sale.number}</span>
            {voided ? <Badge><T>{"Dibatalkan"}</T></Badge> : unpaid > 0 ? <Badge tone="warning"><T>{"Bon"}</T></Badge> : <Badge tone="success"><T>{"Lunas"}</T></Badge>}
          </span>
        }
        description={`${formatDateTime(sale.occurredAt, offset, auth.locale)} · ${t("oleh {name}", { name: sale.userName ?? "—" })}`}
        actions={
          <>
            <Button asChild variant="secondary">
              <Link href={`/sales/${id}/receipt`}>
                <Printer /> {" "}<T>{"Cetak struk"}</T></Link>
            </Button>
            {!voided && (
              <>
                <Button asChild variant="secondary">
                  <Link href={`/sales/${id}/edit`}>
                    <Pencil /> {" "}<T>{"Koreksi"}</T></Link>
                </Button>
                <VoidSaleButton id={id} number={sale.number} />
              </>
            )}
          </>
        }
      />

      {voided && (
        <div className="mb-4 rounded-lg border border-border bg-muted px-4 py-3 text-sm">
          <T>{"Dibatalkan"}</T>{" "}{sale.voidedAt && formatDateTime(sale.voidedAt, offset, auth.locale)} — <i>{sale.voidReason}</i><T>{". Stok sudah dikembalikan dan uangnya tidak dihitung lagi."}</T>{sale.replacedBy && (
            <>
              {" "}
              <T>{"Digantikan oleh"}</T>{" "}
              <Link href={`/sales/${sale.replacedBy.id}`} className="font-medium text-primary hover:underline">
                {sale.replacedBy.number}
              </Link>
              .
            </>
          )}
        </div>
      )}
      {sale.original && (
        <div className="mb-4 rounded-lg border border-border bg-primary-soft px-4 py-3 text-sm text-primary-soft-foreground">
          <T>{"Transaksi ini adalah koreksi dari"}</T>{" "}
          <Link href={`/sales/${sale.original.id}`} className="font-medium underline">
            {sale.original.number}
          </Link>
          .
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader title={<T>{"Barang"}</T>} />
          <ul className="mt-2 md:hidden">
            {sale.items.map((i) => (
              <ListRow
                key={i.id}
                href={`/inventory/products/${i.productId}`}
                title={i.productName}
                meta={
                  <span className="num">
                    {i.qty} {i.unitName} × {formatMoney(i.unitPrice, auth.currency)}
                    {i.discount > 0 && ` − ${formatMoney(i.discount, auth.currency)}`}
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
                  <TH className="text-right"><T>{"Harga"}</T></TH>
                  <TH className="text-right"><T>{"Diskon"}</T></TH>
                  <TH className="text-right"><T>{"Subtotal"}</T></TH>
                </tr>
              </THead>
              <TBody>
                {sale.items.map((i) => (
                  <TR key={i.id}>
                    <TD>
                      <Link href={`/inventory/products/${i.productId}`} className="font-medium hover:underline">
                        {i.productName}
                      </Link>
                    </TD>
                    <TD className="text-right whitespace-nowrap num">
                      {i.qty} {i.unitName}
                    </TD>
                    <TD className="text-right">
                      <Money value={i.unitPrice} />
                    </TD>
                    <TD className="text-right text-muted-foreground">{i.discount ? <Money value={-i.discount} /> : "—"}</TD>
                    <TD className="text-right font-medium">
                      <Money value={i.subtotal} />
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardBody>
              <dl className="space-y-2 text-sm">
                <Row label={<T>{"Subtotal"}</T>} value={<Money value={sale.subtotal} />} />
                {sale.discount > 0 && <Row label={<T>{"Diskon"}</T>} value={<Money value={-sale.discount} />} />}
                <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                  <dt><T>{"Total"}</T></dt>
                  <dd>
                    <Money value={sale.total} />
                  </dd>
                </div>
                {sale.payments.map((p, i) => (
                  <Row key={i} label={<><T>{"Dibayar ·"}</T> <T>{paymentMethodLabel[p.method as PaymentMethod]}</T></>} value={<Money value={p.amount} />} />
                ))}
                {unpaid > 0 && (
                  <Row
                    label={<T>{"Sisa (piutang)"}</T>}
                    value={
                      sale.receivableId ? (
                        <Link href={`/receivables/${sale.receivableId}`} className="text-warning hover:underline">
                          <Money value={unpaid} />
                        </Link>
                      ) : (
                        <Money value={unpaid} />
                      )
                    }
                  />
                )}
              </dl>
              <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
                <Row label={<T>{"Pelanggan"}</T>} value={sale.customerName ?? t("Umum")} />
                <Row label={<T>{"HPP (modal barang)"}</T>} value={<Money value={hpp} />} />
                <Row label={<T>{"Laba kotor"}</T>} value={<Money value={sale.total - hpp} />} />
              </dl>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title={<T>{"Catatan"}</T>} />
            <CardBody className="pt-2">
              <SaleNote id={id} note={sale.note ?? ""} disabled={voided} />
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}

function Row({ label, value }: { label: React.ReactNode; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
