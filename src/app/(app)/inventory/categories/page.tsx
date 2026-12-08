import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import Link from "next/link";
import { Tags } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { requireAuth } from "@/server/auth/session";
import { listCategories } from "@/server/services/inventory";
import { CategoryDialog, CategoryRowActions } from "./category-dialog";

import { T } from "@/i18n/client";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Kategori Barang") };
}

export default async function CategoriesPage() {
  const auth = await requireAuth();
  const categories = await listCategories(auth.ctx);
  return (
    <>
      <PageHeader
        title={<T>{"Kategori Barang"}</T>}
        description={<T>{"Kelompokkan barang agar mudah dicari dan dipantau stoknya."}</T>}
        actions={<CategoryDialog />}
      />
      {categories.length === 0 ? (
        <Card>
          <EmptyState
            icon={Tags}
            title={<T>{"Belum ada kategori"}</T>}
            description={<T>{"Contoh kategori: Rokok, Beras, Minyak Goreng, Minuman, Sabun & Deterjen."}</T>}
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
                <Badge><T vars={{ n: c.productCount }}>{"{n} barang"}</T></Badge>
                {c.lowCount > 0 && <Badge tone="warning"><T vars={{ n: c.lowCount }}>{"{n} menipis"}</T></Badge>}
                {c.outCount > 0 && <Badge tone="danger"><T vars={{ n: c.outCount }}>{"{n} habis"}</T></Badge>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
