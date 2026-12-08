import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { ProductListPage } from "../product-list";

import { T } from "@/i18n/client";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Semua Barang") };
}

export default async function ProductsPage({ searchParams }: { searchParams: SearchParams }) {
  const auth = await requireAuth();
  return (
    <ProductListPage
      auth={auth}
      params={await readParams(searchParams)}
      basePath="/inventory/products"
      title={<T>{"Semua Barang"}</T>}
      description={<T>{"Daftar barang, harga, dan stok toko Anda."}</T>}
    />
  );
}
