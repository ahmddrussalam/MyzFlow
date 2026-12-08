import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { PageHeader } from "@/components/page";
import { maxLocalDateTimeInput } from "@/lib/dates";
import { requireAuth } from "@/server/auth/session";
import { listContactOptions } from "@/server/services/contacts";
import { listProductOptions } from "@/server/services/inventory";
import { PurchaseForm } from "../purchase-form";

import { T } from "@/i18n/client";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Pembelian Baru") };
}

export default async function NewPurchasePage() {
  const auth = await requireAuth();
  const [products, suppliers] = await Promise.all([listProductOptions(auth.ctx), listContactOptions(auth.ctx, "supplier")]);
  return (
    <>
      <PageHeader back={{ href: "/purchases", label: <T>{"Pembelian"}</T> }} title={<T>{"Pembelian baru"}</T>} description={<T>{"Harga beli barang diperbarui otomatis (rata-rata tertimbang) untuk perhitungan HPP."}</T>} />
      <PurchaseForm products={products} suppliers={suppliers} nowLocal={maxLocalDateTimeInput(auth.settings.timezoneOffsetMin)} />
    </>
  );
}
