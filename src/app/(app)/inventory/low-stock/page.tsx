import type { Metadata } from "next";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { ProductListPage } from "../product-list";

export const metadata: Metadata = { title: "Stok Menipis" };

export default async function LowStockPage({ searchParams }: { searchParams: SearchParams }) {
  const auth = await requireAuth();
  return (
    <ProductListPage
      auth={auth}
      params={await readParams(searchParams)}
      basePath="/inventory/low-stock"
      fixedStatus="low"
      title="Stok Menipis"
      description="Barang yang stoknya sudah mencapai batas minimum. Segera restok."
    />
  );
}
