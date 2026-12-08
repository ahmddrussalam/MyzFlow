import type { Metadata } from "next";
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
import { formatRupiah } from "@/lib/money";
import { requireAuth } from "@/server/auth/session";
import { getSale } from "@/server/services/sales";
import { SaleNote, VoidSaleButton } from "./sale-detail-actions";

export const metadata: Metadata = { title: "Detail Penjualan" };

export default async function SaleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  const sale = await getSale(auth.ctx, id).catch(() => undefined);
  if (!sale) notFound();
  const offset = auth.settings.timezoneOffsetMin;
  const voided = sale.status === "voided";
  const unpaid = sale.total - sale.paid;
  const hpp = sale.items.reduce((a, i) => a + i.costTotal, 0);

  return (
    <>
      <PageHeader
        back={{ href: "/sales", label: "Penjualan" }}
        title={
          <span className="flex flex-wrap items-center gap-2">
            <span className="num">{sale.number}</span>
            {voided ? <Badge>Dibatalkan</Badge> : unpaid > 0 ? <Badge tone="warning">Bon</Badge> : <Badge tone="success">Lunas</Badge>}
          </span>
        }
        description={`${formatDateTime(sale.occurredAt, offset)} · oleh ${sale.userName ?? "—"}`}
        actions={
          <>
            <Button asChild variant="secondary">
              <Link href={`/sales/${id}/receipt`}>
                <Printer /> Cetak struk
              </Link>
            </Button>
            {!voided && (
              <>
                <Button asChild variant="secondary">
                  <Link href={`/sales/${id}/edit`}>
                    <Pencil /> Koreksi
                  </Link>
                </Button>
                <VoidSaleButton id={id} number={sale.number} />
              </>
            )}
          </>
        }
      />

      {voided && (
        <div className="mb-4 rounded-lg border border-border bg-muted px-4 py-3 text-sm">
          Dibatalkan {sale.voidedAt && formatDateTime(sale.voidedAt, offset)} — <i>{sale.voidReason}</i>. Stok sudah dikembalikan dan uangnya
          tidak dihitung lagi.
          {sale.replacedBy && (
            <>
              {" "}
              Digantikan oleh{" "}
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
          Transaksi ini adalah koreksi dari{" "}
          <Link href={`/sales/${sale.original.id}`} className="font-medium underline">
            {sale.original.number}
          </Link>
          .
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <CardHeader title="Barang" />
          <ul className="mt-2 md:hidden">
            {sale.items.map((i) => (
              <ListRow
                key={i.id}
                href={`/inventory/products/${i.productId}`}
                title={i.productName}
                meta={
                  <span className="num">
                    {i.qty} {i.unitName} × {formatRupiah(i.unitPrice)}
                    {i.discount > 0 && ` − ${formatRupiah(i.discount)}`}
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
                  <TH className="text-right">Harga</TH>
                  <TH className="text-right">Diskon</TH>
                  <TH className="text-right">Subtotal</TH>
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
                <Row label="Subtotal" value={<Money value={sale.subtotal} />} />
                {sale.discount > 0 && <Row label="Diskon" value={<Money value={-sale.discount} />} />}
                <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                  <dt>Total</dt>
                  <dd>
                    <Money value={sale.total} />
                  </dd>
                </div>
                {sale.payments.map((p, i) => (
                  <Row key={i} label={`Dibayar · ${paymentMethodLabel[p.method as PaymentMethod]}`} value={<Money value={p.amount} />} />
                ))}
                {unpaid > 0 && (
                  <Row
                    label="Sisa (piutang)"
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
                <Row label="Pelanggan" value={sale.customerName ?? "Umum"} />
                <Row label="HPP (modal barang)" value={<Money value={hpp} />} />
                <Row label="Laba kotor" value={<Money value={sale.total - hpp} />} />
              </dl>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Catatan" />
            <CardBody className="pt-2">
              <SaleNote id={id} note={sale.note ?? ""} disabled={voided} />
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
