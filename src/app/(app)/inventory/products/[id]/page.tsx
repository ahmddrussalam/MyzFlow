import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { History } from "lucide-react";
import { EmptyState, Money, PageHeader, StockBadge } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime } from "@/lib/dates";
import { movementTypeLabel } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { formatQty } from "@/lib/units";
import { requireAuth } from "@/server/auth/session";
import { getProduct, listMovements } from "@/server/services/inventory";
import { ProductActions } from "../product-actions";

import { T } from "@/i18n/client";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Detail Barang") };
}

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
        back={{ href: "/inventory/products", label: <T>{"Semua Barang"}</T> }}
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
              <p className="text-[13px] text-muted-foreground"><T>{"Stok sekarang"}</T></p>
              <p className="mt-1 text-2xl font-semibold tracking-tight num">{formatQty(product.stockQty, product.baseUnit, product.units)}</p>
              {product.units.length > 0 && (
                <p className="text-xs text-muted-foreground num">
                  = {product.stockQty.toLocaleString("id-ID")} {product.baseUnit}
                </p>
              )}
              <div className="mt-3 flex items-center gap-2">
                <StockBadge stockQty={product.stockQty} minStock={product.minStock} />
                <span className="text-xs text-muted-foreground">
                  <T>{"Minimum"}</T>{" "}{product.minStock} {product.baseUnit}
                </span>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-4 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground"><T>{"Harga beli"}</T></dt>
                  <dd className="num">{formatMoney(product.buyPrice, auth.currency)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground"><T>{"Harga jual"}</T></dt>
                  <dd className="num">{formatMoney(product.sellPrice, auth.currency)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground"><T>{"Margin /"}</T>{" "}{product.baseUnit}</dt>
                  <dd className="num">{formatMoney(product.sellPrice - product.buyPrice, auth.currency)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground"><T>{"Nilai stok"}</T></dt>
                  <dd className="num">{formatMoney(stockValue, auth.currency)}</dd>
                </div>
              </dl>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={<T>{"Satuan"}</T>} />
            <CardBody className="pt-3">
              <ul className="divide-y divide-border text-sm">
                <li className="flex justify-between py-2">
                  <span>
                    {product.baseUnit} <Badge><T>{"dasar"}</T></Badge>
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
              <CardHeader title={<T>{"Deskripsi"}</T>} />
              <CardBody className="pt-2 text-sm whitespace-pre-line text-muted-foreground">{product.description}</CardBody>
            </Card>
          )}
          <p className="px-1 text-xs text-muted-foreground">
            <T>{"Dibuat"}</T>{" "}{formatDateTime(product.createdAt, offset, auth.locale)} {" "}<T>{"· Diperbarui"}</T>{" "}{formatDateTime(product.updatedAt, offset, auth.locale)}
          </p>
        </div>

        <Card className="lg:order-1">
          <CardHeader
            title={<T>{"Riwayat stok"}</T>}
            description={<T>{"Setiap perubahan stok, dari mana pun asalnya."}</T>}
            action={
              <Link href={`/inventory/movements?productId=${id}`} className="text-[13px] text-primary hover:underline">
                <T>{"Lihat semua"}</T></Link>
            }
          />
          <div className="mt-3">
            {movements.rows.length === 0 ? (
              <EmptyState icon={History} title={<T>{"Belum ada pergerakan stok"}</T>} />
            ) : (
              <Table>
                <THead>
                  <tr>
                    <TH><T>{"Waktu"}</T></TH>
                    <TH><T>{"Jenis"}</T></TH>
                    <TH className="text-right"><T>{"Sebelum"}</T></TH>
                    <TH className="text-right"><T>{"Perubahan"}</T></TH>
                    <TH className="text-right"><T>{"Sesudah"}</T></TH>
                  </tr>
                </THead>
                <TBody>
                  {movements.rows.map((m) => (
                    <TR key={m.id}>
                      <TD className="whitespace-nowrap text-muted-foreground">{formatDateTime(m.createdAt, offset, auth.locale)}</TD>
                      <TD>
                        <div className="font-medium"><T>{movementTypeLabel[m.type]}</T></div>
                        {m.reason && <div className="max-w-64 truncate text-xs text-muted-foreground"><T>{m.reason}</T></div>}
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
