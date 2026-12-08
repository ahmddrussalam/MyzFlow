import type { Metadata } from "next";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { ProductListPage } from "../product-list";

export const metadata: Metadata = { title: "Semua Barang" };

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const auth = await requireAuth();
  return (
    <ProductListPage
      auth={auth}
      params={await readParams(searchParams)}
      basePath="/inventory/products"
      title="Semua Barang"
      description="Daftar barang, harga, dan stok toko Anda."
    />
  );
}
