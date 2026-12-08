import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/page";
import { toLocalDateTimeInput, maxLocalDateTimeInput } from "@/lib/dates";
import type { PaymentMethod } from "@/lib/labels";
import { requireAuth } from "@/server/auth/session";
import { listContactOptions } from "@/server/services/contacts";
import { listProductOptions } from "@/server/services/inventory";
import { getSale } from "@/server/services/sales";
import { getDebt } from "@/server/services/debts";
import { SaleForm } from "../../sale-form";

import { T } from "@/i18n/client";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Koreksi Penjualan") };
}

export default async function EditSalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  const t = await getT();
  const sale = await getSale(auth.ctx, id).catch(() => undefined);
  if (!sale) notFound();
  if (sale.status === "voided") redirect(`/sales/${id}`);
  const [products, customers, debt] = await Promise.all([
    listProductOptions(auth.ctx),
    listContactOptions(auth.ctx, "customer"),
    sale.receivableId ? getDebt(auth.ctx, "receivable", sale.receivableId) : null,
  ]);
  const offset = auth.settings.timezoneOffsetMin;
  return (
    <>
      <PageHeader
        back={{ href: `/sales/${id}`, label: sale.number }}
        title={t("Koreksi {number}", { number: sale.number })}
        description={<T>{"Saat disimpan, transaksi lama dibatalkan dan transaksi pengganti dibuat. Stok & kas disesuaikan otomatis, riwayat tetap utuh."}</T>}
      />
      <SaleForm
        products={products}
        customers={customers}
        correctingId={id}
        nowLocal={maxLocalDateTimeInput(offset)}
        initial={{
          lines: sale.items.map((i) => ({ productId: i.productId, unitName: i.unitName, qty: i.qty, unitPrice: i.unitPrice, discount: i.discount })),
          discount: sale.discount,
          payments: sale.payments.map((p) => ({ method: p.method as PaymentMethod, amount: p.amount })),
          customerId: sale.customerId ?? "",
          dueDate: debt?.dueDate ?? "",
          note: sale.note ?? "",
          occurredAt: toLocalDateTimeInput(sale.occurredAt, offset),
        }}
      />
    </>
  );
}
