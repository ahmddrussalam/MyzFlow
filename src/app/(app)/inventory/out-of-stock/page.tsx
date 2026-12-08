import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { ProductListPage } from "../product-list";

import { T } from "@/i18n/client";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Stok Habis") };
}

export default async function OutOfStockPage({ searchParams }: { searchParams: SearchParams }) {
  const auth = await requireAuth();
  return (
    <ProductListPage
      auth={auth}
      params={await readParams(searchParams)}
      basePath="/inventory/out-of-stock"
      fixedStatus="out"
      title={<T>{"Stok Habis"}</T>}
      description={<T>{"Barang dengan stok 0. Data barang tetap tersimpan dan bisa direstok kapan saja."}</T>}
    />
  );
}
