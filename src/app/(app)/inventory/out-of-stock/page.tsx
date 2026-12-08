import type { Metadata } from "next";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { ProductListPage } from "../product-list";

export const metadata: Metadata = { title: "Stok Habis" };

export default async function OutOfStockPage({ searchParams }: { searchParams: SearchParams }) {
  const auth = await requireAuth();
  return (
    <ProductListPage
      auth={auth}
      params={await readParams(searchParams)}
      basePath="/inventory/out-of-stock"
      fixedStatus="out"
      title="Stok Habis"
      description="Barang dengan stok 0. Data barang tetap tersimpan dan bisa direstok kapan saja."
    />
  );
}
