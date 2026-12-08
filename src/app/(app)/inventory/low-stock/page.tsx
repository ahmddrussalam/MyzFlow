import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { ProductListPage } from "../product-list";

import { T } from "@/i18n/client";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Stok Menipis") };
}

export default async function LowStockPage({ searchParams }: { searchParams: SearchParams }) {
  const auth = await requireAuth();
  return (
    <ProductListPage
      auth={auth}
      params={await readParams(searchParams)}
      basePath="/inventory/low-stock"
      fixedStatus="low"
      title={<T>{"Stok Menipis"}</T>}
      description={<T>{"Barang yang stoknya sudah mencapai batas minimum. Segera restok."}</T>}
    />
  );
}
