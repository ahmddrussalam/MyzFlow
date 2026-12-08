import type { Metadata } from "next";
import Link from "next/link";
import { Tags } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requireAuth } from "@/server/auth/session";
import { listCategories } from "@/server/services/inventory";
import { CategoryDialog, CategoryRowActions } from "./category-dialog";

export const metadata: Metadata = { title: "Kategori Barang" };

export default async function CategoriesPage() {
  const auth = await requireAuth();
  const categories = await listCategories(auth.ctx);
  return (
    <>
      <PageHeader
        title="Kategori Barang"
        description="Kelompokkan barang agar mudah dicari dan dipantau stoknya."
        actions={<CategoryDialog />}
      />
      {categories.length === 0 ? (
        <Card>
          <EmptyState
            icon={Tags}
            title="Belum ada kategori"
            description="Contoh kategori: Rokok, Beras, Minyak Goreng, Minuman, Sabun & Deterjen."
            action={<CategoryDialog />}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {categories.map((c) => (
            <Card key={c.id} className="flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/inventory/products?categoryId=${c.id}`} className="min-w-0 hover:underline">
                  <h2 className="truncate font-semibold">{c.name}</h2>
                </Link>
                <CategoryRowActions category={c} />
              </div>
              {c.description && <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{c.description}</p>}
              <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
                <Badge>{c.productCount} barang</Badge>
                {c.lowCount > 0 && <Badge tone="warning">{c.lowCount} menipis</Badge>}
                {c.outCount > 0 && <Badge tone="danger">{c.outCount} habis</Badge>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
