import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { History } from "lucide-react";
import { EmptyState, Money, PageHeader, StockBadge } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime } from "@/lib/dates";
import { movementTypeLabel } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { formatQty } from "@/lib/units";
import { requireAuth } from "@/server/auth/session";
import { getProduct, listMovements } from "@/server/services/inventory";
import { ProductActions } from "../product-actions";

export const metadata: Metadata = { title: "Detail Barang" };

export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  const product = await getProduct(auth.ctx, id).catch(() => undefined);
  if (!product || product.deletedAt) notFound();
  const movements = await listMovements(auth.ctx, { productId: id });
  const offset = auth.settings.timezoneOffsetMin;
  const stockValue = product.stockQty * product.buyPrice;

  return (
    <>
      <PageHeader
        back={{ href: "/inventory/products", label: "Semua Barang" }}
        title={product.name}
        description={
          <>
            {product.categoryName}
            {product.sku && <> · {product.sku}</>}
          </>
        }
        actions={<ProductActions product={product} />}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4 lg:order-2">
          <Card>
            <CardBody>
              <p className="text-[13px] text-muted-foreground">Stok sekarang</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight num">{formatQty(product.stockQty, product.baseUnit, product.units)}</p>
              {product.units.length > 0 && (
                <p className="text-xs text-muted-foreground num">
                  = {product.stockQty.toLocaleString("id-ID")} {product.baseUnit}
                </p>
              )}
              <div className="mt-3 flex items-center gap-2">
                <StockBadge stockQty={product.stockQty} minStock={product.minStock} />
                <span className="text-xs text-muted-foreground">
                  Minimum {product.minStock} {product.baseUnit}
                </span>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">Harga beli</dt>
                  <dd className="num">{formatRupiah(product.buyPrice)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Harga jual</dt>
                  <dd className="num">{formatRupiah(product.sellPrice)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Margin / {product.baseUnit}</dt>
                  <dd className="num">{formatRupiah(product.sellPrice - product.buyPrice)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Nilai stok</dt>
                  <dd className="num">{formatRupiah(stockValue)}</dd>
                </div>
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Satuan" />
            <CardBody className="pt-3">
              <ul className="divide-y divide-border text-sm">
                <li className="flex justify-between py-2">
                  <span>
                    {product.baseUnit} <Badge>dasar</Badge>
                  </span>
                  <Money value={product.sellPrice} />
                </li>
                {product.units.map((u) => (
                  <li key={u.id} className="flex justify-between py-2">
                    <span>
                      1 {u.name} = {u.factor} {product.baseUnit}
                    </span>
                    <Money value={u.sellPrice} />
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>

          {product.description && (
            <Card>
              <CardHeader title="Deskripsi" />
              <CardBody className="pt-2 text-sm whitespace-pre-line text-muted-foreground">{product.description}</CardBody>
            </Card>
          )}
          <p className="px-1 text-xs text-muted-foreground">
            Dibuat {formatDateTime(product.createdAt, offset)} · Diperbarui {formatDateTime(product.updatedAt, offset)}
          </p>
        </div>

        <Card className="lg:order-1">
          <CardHeader
            title="Riwayat stok"
            description="Setiap perubahan stok, dari mana pun asalnya."
            action={
              <Link href={`/inventory/movements?productId=${id}`} className="text-[13px] text-primary hover:underline">
                Lihat semua
              </Link>
            }
          />
          <div className="mt-3">
            {movements.rows.length === 0 ? (
              <EmptyState icon={History} title="Belum ada pergerakan stok" />
            ) : (
              <Table>
                <THead>
                  <tr>
                    <TH>Waktu</TH>
                    <TH>Jenis</TH>
                    <TH className="text-right">Sebelum</TH>
                    <TH className="text-right">Perubahan</TH>
                    <TH className="text-right">Sesudah</TH>
                  </tr>
                </THead>
                <TBody>
                  {movements.rows.map((m) => (
                    <TR key={m.id}>
                      <TD className="whitespace-nowrap text-muted-foreground">{formatDateTime(m.createdAt, offset)}</TD>
                      <TD>
                        <div className="font-medium">{movementTypeLabel[m.type]}</div>
                        {m.reason && <div className="max-w-64 truncate text-xs text-muted-foreground">{m.reason}</div>}
                      </TD>
                      <TD className="text-right num">{m.qtyBefore}</TD>
                      <TD className={`text-right font-medium num ${m.qtyChange > 0 ? "text-success" : "text-danger"}`}>
                        {m.qtyChange > 0 ? "+" : ""}
                        {m.qtyChange}
                      </TD>
                      <TD className="text-right num">{m.qtyAfter}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
