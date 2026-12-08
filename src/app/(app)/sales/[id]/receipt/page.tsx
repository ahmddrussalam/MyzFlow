import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/page";
import { PrintButton } from "@/components/print-button";
import { formatDateTime } from "@/lib/dates";
import { paymentMethodLabel, type PaymentMethod } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { requireAuth } from "@/server/auth/session";
import { getSale } from "@/server/services/sales";

export const metadata: Metadata = { title: "Struk" };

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
        <PageHeader back={{ href: `/sales/${id}`, label: sale.number }} title="Struk" actions={<PrintButton label="Cetak / Simpan PDF" />} />
      </div>
      <article className="mx-auto w-full max-w-[320px] rounded-lg border border-border bg-white p-5 font-mono text-[12px] leading-relaxed text-black print:max-w-[72mm] print:border-0 print:p-0">
        <header className="text-center">
          <p className="text-sm font-bold">{auth.store.name}</p>
          {auth.store.address && <p>{auth.store.address}</p>}
          {auth.store.phone && <p>Telp. {auth.store.phone}</p>}
        </header>
        <hr className="my-2 border-dashed border-black" />
        <p>No : {sale.number}</p>
        <p>Tgl: {formatDateTime(sale.occurredAt, offset)}</p>
        {sale.customerName && <p>Plg: {sale.customerName}</p>}
        {sale.status === "voided" && <p className="mt-1 text-center font-bold">*** DIBATALKAN ***</p>}
        <hr className="my-2 border-dashed border-black" />
        {sale.items.map((i) => (
          <div key={i.id} className="mb-1">
            <p>{i.productName}</p>
            <p className="flex justify-between">
              <span>
                {i.qty} {i.unitName} x {formatRupiah(i.unitPrice).replace("Rp ", "")}
              </span>
              <span>{formatRupiah(i.subtotal).replace("Rp ", "")}</span>
            </p>
            {i.discount > 0 && <p className="pl-2">Disc -{formatRupiah(i.discount).replace("Rp ", "")}</p>}
          </div>
        ))}
        <hr className="my-2 border-dashed border-black" />
        <Line label="Subtotal" value={sale.subtotal} />
        {sale.discount > 0 && <Line label="Diskon" value={-sale.discount} />}
        <Line label="TOTAL" value={sale.total} bold />
        {sale.payments.map((p, i) => (
          <Line key={i} label={paymentMethodLabel[p.method as PaymentMethod]} value={p.amount} />
        ))}
        {sale.total > sale.paid && <Line label="Sisa (bon)" value={sale.total - sale.paid} />}
        <hr className="my-2 border-dashed border-black" />
        <p className="text-center">{auth.settings.receiptFooter || "Terima kasih atas kunjungan Anda"}</p>
      </article>
    </>
  );
}

function Line({ label, value, bold }: { label: string; value: number; bold?: boolean }) {
  return (
    <p className={`flex justify-between ${bold ? "font-bold" : ""}`}>
      <span>{label}</span>
      <span>{formatRupiah(value)}</span>
    </p>
  );
}
