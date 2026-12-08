import type { Metadata } from "next";
import { getT } from "@/i18n/server";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page";
import { PrintButton } from "@/components/print-button";
import { formatDateTime } from "@/lib/dates";
import { paymentMethodLabel, type PaymentMethod } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { Money } from "@/components/currency";
import { requireAuth } from "@/server/auth/session";
import { getSale } from "@/server/services/sales";

import { T } from "@/i18n/client";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Struk") };
}

/** 58/80 mm thermal-printer friendly receipt; "Simpan PDF" works from the same dialog. */
export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireAuth();
  const sale = await getSale(auth.ctx, id).catch(() => undefined);
  if (!sale) notFound();
  const offset = auth.settings.timezoneOffsetMin;

  return (
    <>
      <div className="no-print">
        <PageHeader back={{ href: `/sales/${id}`, label: sale.number }} title={<T>{"Struk"}</T>} actions={<PrintButton label={<T>{"Cetak / Simpan PDF"}</T>} />} />
      </div>
      <article className="mx-auto w-full max-w-[320px] rounded-lg border border-border bg-white p-5 font-mono text-[12px] leading-relaxed text-black print:max-w-[72mm] print:border-0 print:p-0">
        <header className="text-center">
          <p className="text-sm font-bold">{auth.store.name}</p>
          {auth.store.address && <p>{auth.store.address}</p>}
          {auth.store.phone && <p><T>{"Telp."}</T>{" "}{auth.store.phone}</p>}
        </header>
        <hr className="my-2 border-dashed border-black" />
        <p><T>{"No :"}</T>{" "}{sale.number}</p>
        <p><T>{"Tgl:"}</T>{" "}{formatDateTime(sale.occurredAt, offset, auth.locale)}</p>
        {sale.customerName && <p><T>{"Plg:"}</T>{" "}{sale.customerName}</p>}
        {sale.status === "voided" && <p className="mt-1 text-center font-bold"><T>{"*** DIBATALKAN ***"}</T></p>}
        <hr className="my-2 border-dashed border-black" />
        {sale.items.map((i) => (
          <div key={i.id} className="mb-1">
            <p>{i.productName}</p>
            <p className="flex justify-between">
              <span>
                {i.qty} {i.unitName} x {formatMoney(i.unitPrice, auth.currency, { symbol: false })}
              </span>
              <span>{formatMoney(i.subtotal, auth.currency, { symbol: false })}</span>
            </p>
            {i.discount > 0 && <p className="pl-2"><T>{"Disc -"}</T>{formatMoney(i.discount, auth.currency, { symbol: false })}</p>}
          </div>
        ))}
        <hr className="my-2 border-dashed border-black" />
        <Line label={<T>{"Subtotal"}</T>} value={sale.subtotal} />
        {sale.discount > 0 && <Line label={<T>{"Diskon"}</T>} value={-sale.discount} />}
        <Line label={<T>{"TOTAL"}</T>} value={sale.total} bold />
        {sale.payments.map((p, i) => (
          <Line key={i} label={<T>{paymentMethodLabel[p.method as PaymentMethod]}</T>} value={p.amount} />
        ))}
        {sale.total > sale.paid && <Line label={<T>{"Sisa (bon)"}</T>} value={sale.total - sale.paid} />}
        <hr className="my-2 border-dashed border-black" />
        <p className="text-center">{auth.settings.receiptFooter || <T>{"Terima kasih atas kunjungan Anda"}</T>}</p>
      </article>
    </>
  );
}

function Line({ label, value, bold }: { label: React.ReactNode; value: number; bold?: boolean }) {
  return (
    <p className={`flex justify-between ${bold ? "font-bold" : ""}`}>
      <span>{label}</span>
      <Money value={value} />
    </p>
  );
}
