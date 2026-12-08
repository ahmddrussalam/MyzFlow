import type { Metadata } from "next";
import { PageHeader } from "@/components/page";
import { maxLocalDateTimeInput } from "@/lib/dates";
import { requireAuth } from "@/server/auth/session";
import { listContactOptions } from "@/server/services/contacts";
import { listProductOptions } from "@/server/services/inventory";
import { SaleForm } from "../sale-form";

export const metadata: Metadata = { title: "Penjualan Baru" };

export default async function NewSalePage() {
  const auth = await requireAuth();
  const [products, customers] = await Promise.all([listProductOptions(auth.ctx), listContactOptions(auth.ctx, "customer")]);
  return (
    <>
      <PageHeader back={{ href: "/sales", label: "Penjualan" }} title="Penjualan baru" description="Stok, kas, dan piutang tercatat otomatis saat disimpan." />
      <SaleForm products={products} customers={customers} nowLocal={maxLocalDateTimeInput(auth.settings.timezoneOffsetMin)} />
    </>
  );
}
