import Link from "next/link";
import { Package, Plus } from "lucide-react";
import { FilterBar } from "@/components/forms";
import { EmptyState, ListRow, Money, PageHeader, Pagination, StockBadge } from "@/components/page";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/form-controls";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatQty } from "@/lib/units";
import type { AuthContext } from "@/server/auth/session";
import { listCategories, listProducts } from "@/server/services/inventory";

import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
/** Shared by "Semua Barang", "Stok Menipis" and "Stok Habis". */
export async function ProductListPage({
  auth,
  params,
  basePath,
  fixedStatus,
  title,
  description,
}: {
  auth: AuthContext;
  params: Record<string, string | undefined>;
  basePath: string;
  fixedStatus?: "low" | "out";
  title: React.ReactNode;
  description: React.ReactNode;
}) {
  const t = await getT();
  const query = { ...params, status: fixedStatus ?? params.status } as Parameters<typeof listProducts>[1];
  const [data, categories] = await Promise.all([listProducts(auth.ctx, query), listCategories(auth.ctx)]);

  return (
    <>
      <PageHeader
        title={title}
        description={description}
        actions={
          <Button asChild>
            <Link href="/inventory/products/new">
              <Plus /> {" "}<T>{"Tambah barang"}</T></Link>
          </Button>
        }
      />
      <Card data-tour="products">
        <div className="border-b border-border p-3 sm:p-4">
          <FilterBar searchPlaceholder={t("Cari nama atau kode barang…")}>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <div className="sm:w-48">
                <Select name="categoryId" defaultValue={params.categoryId ?? ""} aria-label={t("Kategori")}>
                  <option value="">{t("Semua kategori")}</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              {!fixedStatus && (
                <div className="sm:w-40">
                  <Select name="status" defaultValue={params.status ?? ""} aria-label={t("Status stok")}>
                    <option value="">{t("Semua status")}</option>
                    <option value="ok">{t("Tersedia")}</option>
                    <option value="low">{t("Stok menipis")}</option>
                    <option value="out">{t("Habis")}</option>
                  </Select>
                </div>
              )}
              <div className="col-span-2 sm:w-44">
                <Select name="sort" defaultValue={params.sort ?? ""} aria-label={t("Urutkan")}>
                  <option value="">{t("Nama A–Z")}</option>
                  <option value="-name">{t("Nama Z–A")}</option>
                  <option value="stock">{t("Stok terkecil")}</option>
                  <option value="-stock">{t("Stok terbesar")}</option>
                  <option value="-price">{t("Harga tertinggi")}</option>
                  <option value="price">{t("Harga terendah")}</option>
                  <option value="-updated">{t("Terakhir diubah")}</option>
                </Select>
              </div>
            </div>
          </FilterBar>
        </div>

        {data.rows.length === 0 ? (
          <EmptyState
            icon={Package}
            title={fixedStatus ? <T>{"Tidak ada barang di sini"}</T> : <T>{"Belum ada barang"}</T>}
            description={
              fixedStatus
                ? <T>{"Bagus! Semua stok dalam kondisi aman."}</T>
                : categories.length === 0
                  ? <T>{"Buat kategori dulu (mis. Rokok, Beras), lalu tambahkan barang."}</T>
                  : <T>{"Coba ubah filter atau tambahkan barang baru."}</T>
            }
            action={
              !fixedStatus && (
                <Button asChild variant="secondary">
                  <Link href={categories.length ? "/inventory/products/new" : "/inventory/categories"}>
                    {categories.length ? <T>{"Tambah barang"}</T> : <T>{"Buat kategori"}</T>}
                  </Link>
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <THead>
                  <tr>
                    <TH><T>{"Barang"}</T></TH>
                    <TH><T>{"Kategori"}</T></TH>
                    <TH className="text-right"><T>{"Harga jual"}</T></TH>
                    <TH className="text-right"><T>{"Stok"}</T></TH>
                    <TH><T>{"Status"}</T></TH>
                  </tr>
                </THead>
                <TBody>
                  {data.rows.map((p) => (
                    <TR key={p.id}>
                      <TD>
                        <Link href={`/inventory/products/${p.id}`} className="font-medium hover:underline">
                          {p.name}
                        </Link>
                        {p.sku && <div className="text-xs text-muted-foreground">{p.sku}</div>}
                      </TD>
                      <TD className="text-muted-foreground">{p.categoryName}</TD>
                      <TD className="text-right">
                        <Money value={p.sellPrice} />
                        <span className="text-xs text-muted-foreground"> /{p.baseUnit}</span>
                      </TD>
                      <TD className="text-right num">{formatQty(p.stockQty, p.baseUnit, p.units)}</TD>
                      <TD>
                        <StockBadge stockQty={p.stockQty} minStock={p.minStock} />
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
                  href={`/inventory/products/${p.id}`}
                  title={p.name}
                  meta={`${p.categoryName} · ${formatQty(p.stockQty, p.baseUnit, p.units)}`}
                  right={<Money value={p.sellPrice} />}
                  rightMeta={<StockBadge stockQty={p.stockQty} minStock={p.minStock} />}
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
