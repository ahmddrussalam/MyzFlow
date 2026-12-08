import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page";
import { requireAuth } from "@/server/auth/session";
import { getProduct, listCategories } from "@/server/services/inventory";
import { ProductForm } from "../../product-form";

export const metadata: Metadata = { title: "Edit Barang" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  const [product, categories] = await Promise.all([getProduct(auth.ctx, id).catch(() => undefined), listCategories(auth.ctx)]);
  if (!product || product.deletedAt) notFound();
  return (
    <>
      <PageHeader back={{ href: `/inventory/products/${id}`, label: product.name }} title="Edit barang" />
      <ProductForm
        productId={id}
        categories={categories}
        defaultMinStock={auth.settings.defaultMinStock}
        initial={{
          categoryId: product.categoryId,
          name: product.name,
          sku: product.sku ?? "",
          baseUnit: product.baseUnit,
          buyPrice: product.buyPrice,
          sellPrice: product.sellPrice,
          minStock: product.minStock,
          openingStock: 0,
          description: product.description ?? "",
          units: product.units.map(({ name, factor, sellPrice }) => ({ name, factor, sellPrice })),
        }}
      />
    </>
  );
}
