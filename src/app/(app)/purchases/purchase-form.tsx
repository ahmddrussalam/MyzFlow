"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { PackagePlus } from "lucide-react";
import {
  PaymentsEditor,
  ProductPicker,
  QtyStepper,
  RemoveButton,
  UnitSelect,
  type PaymentRow,
  type PickerProduct,
} from "@/components/cart-parts";
import { ContactPicker } from "@/components/contact-picker";
import { MoneyInput, useAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/form-controls";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { createPurchaseAction } from "@/server/actions/transactions";

import { useT } from "@/i18n/client";
import { useCurrency } from "@/components/currency";
interface Line {
  key: string;
  productId: string;
  unitName: string;
  qty: number;
  unitCost: number;
}

let seq = 0;

export function PurchaseForm({
  products,
  suppliers,
  nowLocal,
}: {
  products: PickerProduct[];
  suppliers: Array<{ id: string; name: string }>;
  nowLocal: string;
}) {
  const { t } = useT();
  const currency = useCurrency();
  const router = useRouter();
  const { run, pending, fieldErrors } = useAction();
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const [lines, setLines] = useState<Line[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [supplierId, setSupplierId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [occurredAt, setOccurredAt] = useState("");

  const total = lines.reduce((a, l) => a + l.qty * l.unitCost, 0);
  const paid = payments.reduce((a, p) => a + p.amount, 0);
  const unpaid = total - paid;
  const update = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  function add(p: PickerProduct) {
    setLines((ls) => {
      const existing = ls.find((l) => l.productId === p.id && l.unitName === p.baseUnit);
      if (existing) return ls.map((l) => (l === existing ? { ...l, qty: l.qty + 1 } : l));
      return [...ls, { key: `p${++seq}`, productId: p.id, unitName: p.baseUnit, qty: 1, unitCost: p.buyPrice }];
    });
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
      <Card>
        <CardHeader title={t("Pilih barang yang dibeli")} description={t("Belum ada di daftar? Tambahkan dulu di Semua Barang.")} />
        <CardBody>
          <ProductPicker products={products} onPick={add} priceOf={(p) => p.buyPrice} />
        </CardBody>
      </Card>

      <div className="space-y-4">
        <Card>
          <CardHeader title={t("Barang masuk ({n})", { n: lines.length })} />
          <CardBody className="pt-3">
            {lines.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center text-sm text-muted-foreground">
                <PackagePlus className="mb-2 size-6" />
                {t("Belum ada barang.")}</div>
            ) : (
              <ul className="space-y-3">
                {lines.map((l) => {
                  const p = byId.get(l.productId)!;
                  return (
                    <li key={l.key} className="rounded-md border border-border p-3">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-sm font-medium">{p.name}</p>
                        <RemoveButton onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} />
                      </div>
                      <div className="mt-2 grid grid-cols-[auto_1fr] items-center gap-2">
                        <QtyStepper value={l.qty} onChange={(qty) => update(l.key, { qty })} />
                        <UnitSelect
                          product={p}
                          value={l.unitName}
                          onChange={(unitName, factor) => update(l.key, { unitName, unitCost: p.buyPrice * factor })}
                        />
                      </div>
                      <div className="mt-2 grid grid-cols-[1fr_auto] items-center gap-3">
                        <MoneyInput value={l.unitCost} onChange={(unitCost) => update(l.key, { unitCost })} aria-label={t("Harga beli per {unit}", { unit: l.unitName })} className="h-9" />
                        <span className="text-sm font-semibold num">{formatMoney(l.qty * l.unitCost, currency)}</span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{t("Harga beli per {unit}", { unit: l.unitName })}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardBody className="space-y-4">
            <div className="flex justify-between text-base font-semibold">
              <span>{t("Total pembelian")}</span>
              <span className="num">{formatMoney(total, currency)}</span>
            </div>
            <Field label={t("Supplier")} htmlFor="supplier" error={fieldErrors.supplierId} hint={unpaid > 0 ? t("Wajib karena belum lunas") : t("Opsional")}>
              <ContactPicker id="supplier" kind="supplier" contacts={suppliers} value={supplierId} onChange={setSupplierId} error={fieldErrors.supplierId} />
            </Field>
            <div>
              <p className="mb-2 text-[13px] font-medium">{t("Pembayaran ke supplier")}</p>
              <PaymentsEditor payments={payments} onChange={setPayments} due={total} />
            </div>
            {lines.length > 0 && unpaid !== 0 && (
              <div className={cn("rounded-md p-3 text-sm", unpaid < 0 ? "bg-danger-soft text-danger" : "border border-warning/40 bg-warning-soft/50")}>
                {unpaid < 0 ? (
                  t("Pembayaran melebihi total pembelian.")
                ) : (
                  <div className="space-y-3">
                    <p>
                      {t("Belum dibayar")}{" "}<b className="num">{formatMoney(unpaid, currency)}</b> {" "}{t("→ dicatat sebagai")}{" "}<b>{t("utang")}</b> {" "}{t("ke supplier.")}</p>
                    <Field label={t("Jatuh tempo")} htmlFor="po-due">
                      <Input id="po-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                    </Field>
                  </div>
                )}
              </div>
            )}
            <Field label={t("Catatan")} htmlFor="po-note">
              <Textarea id="po-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("No. nota supplier, dll.")} />
            </Field>
            <Field label={t("Waktu pembelian")} htmlFor="po-time" hint={t("Kosongkan untuk waktu sekarang")} error={fieldErrors.occurredAt}>
              <Input id="po-time" type="datetime-local" max={nowLocal} value={occurredAt} onChange={(e) => setOccurredAt(e.target.value)} />
            </Field>
            <Button
              size="lg"
              className="w-full"
              loading={pending} disabled={pending || lines.length === 0 || unpaid < 0 || lines.some((l) => l.qty <= 0)}
              onClick={() =>
                run(
                  () =>
                    createPurchaseAction({
                      supplierId: supplierId || null,
                      items: lines.map(({ productId, unitName, qty, unitCost }) => ({ productId, unitName, qty, unitCost })),
                      payments: payments.filter((p) => p.amount > 0),
                      dueDate: dueDate || null,
                      note: note || null,
                      occurredAt: occurredAt || null,
                    }),
                  { success: t("Pembelian tersimpan, stok bertambah"), onSuccess: (d) => router.push(`/purchases/${d.id}`) },
                )
              }
            >
              {pending ? t("Menyimpan…") : t("Simpan pembelian")}
            </Button>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
