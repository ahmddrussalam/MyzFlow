import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { PageHeader } from "@/components/page";
import { requireAuth } from "@/server/auth/session";
import { listCategories } from "@/server/services/inventory";
import { ProductForm } from "../product-form";

import { T } from "@/i18n/client";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Tambah Barang") };
}

export default async function NewProductPage() {
  const auth = await requireAuth();
  const categories = await listCategories(auth.ctx);
  return (
    <>
      <PageHeader back={{ href: "/inventory/products", label: <T>{"Semua Barang"}</T> }} title={<T>{"Tambah barang"}</T>} />
      <ProductForm categories={categories} defaultMinStock={auth.settings.defaultMinStock} />
    </>
  );
}
