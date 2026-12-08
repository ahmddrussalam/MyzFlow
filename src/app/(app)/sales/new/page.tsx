import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { PageHeader } from "@/components/page";
import { maxLocalDateTimeInput } from "@/lib/dates";
import { requireAuth } from "@/server/auth/session";
import { listContactOptions } from "@/server/services/contacts";
import { listProductOptions } from "@/server/services/inventory";
import { SaleForm } from "../sale-form";

import { T } from "@/i18n/client";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Penjualan Baru") };
}

export default async function NewSalePage() {
  const auth = await requireAuth();
  const [products, customers] = await Promise.all([listProductOptions(auth.ctx), listContactOptions(auth.ctx, "customer")]);
  return (
    <>
      <PageHeader back={{ href: "/sales", label: <T>{"Penjualan"}</T> }} title={<T>{"Penjualan baru"}</T>} description={<T>{"Stok, kas, dan piutang tercatat otomatis saat disimpan."}</T>} />
      <SaleForm products={products} customers={customers} nowLocal={maxLocalDateTimeInput(auth.settings.timezoneOffsetMin)} />
    </>
  );
}
