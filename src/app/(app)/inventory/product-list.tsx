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
  title: string;
  description: string;
}) {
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
              <Plus /> Tambah barang
            </Link>
          </Button>
        }
      />
      <Card data-tour="products">
        <div className="border-b border-border p-3 sm:p-4">
          <FilterBar searchPlaceholder="Cari nama atau kode barang…">
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <div className="sm:w-48">
                <Select name="categoryId" defaultValue={params.categoryId ?? ""} aria-label="Kategori">
                  <option value="">Semua kategori</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              {!fixedStatus && (
                <div className="sm:w-40">
                  <Select name="status" defaultValue={params.status ?? ""} aria-label="Status stok">
                    <option value="">Semua status</option>
                    <option value="ok">Tersedia</option>
                    <option value="low">Stok menipis</option>
                    <option value="out">Habis</option>
                  </Select>
                </div>
              )}
              <div className="col-span-2 sm:w-44">
                <Select name="sort" defaultValue={params.sort ?? ""} aria-label="Urutkan">
                  <option value="">Nama A–Z</option>
                  <option value="-name">Nama Z–A</option>
                  <option value="stock">Stok terkecil</option>
                  <option value="-stock">Stok terbesar</option>
                  <option value="-price">Harga tertinggi</option>
                  <option value="price">Harga terendah</option>
                  <option value="-updated">Terakhir diubah</option>
                </Select>
              </div>
            </div>
          </FilterBar>
        </div>

        {data.rows.length === 0 ? (
          <EmptyState
            icon={Package}
            title={fixedStatus ? "Tidak ada barang di sini" : "Belum ada barang"}
            description={
              fixedStatus
                ? "Bagus! Semua stok dalam kondisi aman."
                : categories.length === 0
                  ? "Buat kategori dulu (mis. Rokok, Beras), lalu tambahkan barang."
                  : "Coba ubah filter atau tambahkan barang baru."
            }
            action={
              !fixedStatus && (
                <Button asChild variant="secondary">
                  <Link href={categories.length ? "/inventory/products/new" : "/inventory/categories"}>
                    {categories.length ? "Tambah barang" : "Buat kategori"}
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
                    <TH>Barang</TH>
                    <TH>Kategori</TH>
                    <TH className="text-right">Harga jual</TH>
                    <TH className="text-right">Stok</TH>
                    <TH>Status</TH>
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
