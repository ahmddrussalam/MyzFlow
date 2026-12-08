import type { Metadata } from "next";
import { PageHeader } from "@/components/page";
import { maxLocalDateTimeInput } from "@/lib/dates";
import { requireAuth } from "@/server/auth/session";
import { listContactOptions } from "@/server/services/contacts";
import { listProductOptions } from "@/server/services/inventory";
import { PurchaseForm } from "../purchase-form";

export const metadata: Metadata = { title: "Pembelian Baru" };

export default async function NewPurchasePage() {
  const auth = await requireAuth();
  const [products, suppliers] = await Promise.all([listProductOptions(auth.ctx), listContactOptions(auth.ctx, "supplier")]);
  return (
    <>
      <PageHeader back={{ href: "/purchases", label: "Pembelian" }} title="Pembelian baru" description="Harga beli barang diperbarui otomatis (rata-rata tertimbang) untuk perhitungan HPP." />
      <PurchaseForm products={products} suppliers={suppliers} nowLocal={maxLocalDateTimeInput(auth.settings.timezoneOffsetMin)} />
    </>
  );
}
