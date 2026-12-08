import type { Metadata } from "next";
import { PageHeader } from "@/components/page";
import { requireAuth } from "@/server/auth/session";
import { listCategories } from "@/server/services/inventory";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Tambah Barang" };

export default async function NewProductPage() {
  const auth = await requireAuth();
  const categories = await listCategories(auth.ctx);
  return (
    <>
      <PageHeader back={{ href: "/inventory/products", label: "Semua Barang" }} title="Tambah barang" />
      <ProductForm categories={categories} defaultMinStock={auth.settings.defaultMinStock} />
    </>
  );
}
