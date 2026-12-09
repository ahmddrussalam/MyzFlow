"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ShoppingCart, TriangleAlert } from "lucide-react";
import {
  PaymentsEditor,
  ProductPicker,
  QtyStepper,
  RemoveButton,
  UnitSelect,
  type CartLine,
  type PaymentRow,
  type PickerProduct,
} from "@/components/cart-parts";
import { ContactPicker } from "@/components/contact-picker";
import { MoneyInput, useAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/form-controls";
import { formatMoney } from "@/lib/money";
import { computeSaleTotals, settleChange } from "@/lib/sale-math";
import { formatQty, toBaseQty } from "@/lib/units";
import { cn } from "@/lib/utils";
import { correctSaleAction, createSaleAction } from "@/server/actions/transactions";

import { useT } from "@/i18n/client";
import { useCurrency } from "@/components/currency";
export interface SaleFormInitial {
  lines: Omit<CartLine, "key">[];
  discount: number;
  payments: PaymentRow[];
  customerId: string;
  dueDate: string;
  note: string;
  occurredAt: string;
}

let keySeq = 0;
const newKey = () => `l${++keySeq}`;

export function SaleForm({
  products,
  customers,
  initial,
  correctingId,
  nowLocal,
}: {
  products: PickerProduct[];
  customers: Array<{ id: string; name: string }>;
  initial?: SaleFormInitial;
  correctingId?: string;
  nowLocal: string;
}) {
  const { t } = useT();
  const currency = useCurrency();
  const router = useRouter();
  const { run, pending, fieldErrors } = useAction();
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const [lines, setLines] = useState<CartLine[]>(() => (initial?.lines ?? []).map((l) => ({ ...l, key: newKey() })));
  const [discount, setDiscount] = useState(initial?.discount ?? 0);
  const [payments, setPayments] = useState<PaymentRow[]>(initial?.payments ?? []);
  const [customerId, setCustomerId] = useState(initial?.customerId ?? "");
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [occurredAt, setOccurredAt] = useState(initial?.occurredAt ?? "");
  const [showDetails, setShowDetails] = useState(Boolean(initial?.note || initial?.occurredAt));
  // Phones: the floating "Pay ↓" bar only scrolls to the save button, so hide it while that
  // button is on screen; otherwise it would sit on top of it.
  const saveRef = useRef<HTMLDivElement>(null);
  const [saveVisible, setSaveVisible] = useState(false);
  useEffect(() => {
    const el = saveRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setSaveVisible(e.isIntersecting), { rootMargin: "0px 0px -72px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const totals = computeSaleTotals(lines, discount, payments);
  const { change } = settleChange(payments, totals.total);
  const unpaid = Math.max(0, totals.remaining + change);

  // Stock check across lines of the same product (in base units).
  const stockIssues = useMemo(() => {
    const need = new Map<string, number>();
    for (const l of lines) {
      const p = byId.get(l.productId);
      if (!p) continue;
      const f = l.unitName === p.baseUnit ? 1 : p.units.find((u) => u.name === l.unitName)?.factor ?? 1;
      need.set(p.id, (need.get(p.id) ?? 0) + toBaseQty(Math.max(0, l.qty), f));
    }
    const issues = new Set<string>();
    for (const [id, qty] of need) {
      // When correcting a sale, its own quantities come back first, so allow them.
      const restored = correctingId ? (initial?.lines ?? []).filter((l) => l.productId === id).reduce((a, l) => {
        const p = byId.get(id)!;
        const f = l.unitName === p.baseUnit ? 1 : p.units.find((u) => u.name === l.unitName)?.factor ?? 1;
        return a + l.qty * f;
      }, 0) : 0;
      if (qty > (byId.get(id)?.stockQty ?? 0) + restored) issues.add(id);
    }
    return issues;
  }, [lines, byId, correctingId, initial]);

  function addProduct(p: PickerProduct) {
    setLines((ls) => {
      const existing = ls.find((l) => l.productId === p.id && l.unitName === p.baseUnit);
      if (existing) return ls.map((l) => (l === existing ? { ...l, qty: l.qty + 1 } : l));
      return [...ls, { key: newKey(), productId: p.id, unitName: p.baseUnit, qty: 1, unitPrice: p.sellPrice, discount: 0 }];
    });
  }

  const update = (key: string, patch: Partial<CartLine>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  function submit() {
    const settled = settleChange(payments, totals.total);
    const input = {
      items: lines.map(({ productId, unitName, qty, unitPrice, discount }) => ({ productId, unitName, qty, unitPrice, discount })),
      discount,
      payments: settled.payments.filter((p) => p.amount > 0),
      customerId: customerId || null,
      dueDate: dueDate || null,
      note: note || null,
      occurredAt: occurredAt || null,
    };
    if (correctingId) {
      run(() => correctSaleAction(correctingId, input), {
        success: t("Transaksi dikoreksi"),
        onSuccess: (d) => router.push(`/sales/${d.id}`),
      });
    } else {
      run(() => createSaleAction(input), {
        success: settled.change ? t("Tersimpan. Kembalian {amount}", { amount: formatMoney(settled.change, currency) }) : t("Penjualan tersimpan"),
        onSuccess: (d) => router.push(`/sales/${d.id}`),
      });
    }
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_420px]">
      <div className="space-y-4">
        <Card data-tour="picker">
          <CardHeader title={t("Pilih barang")} description={t("Ketuk barang untuk menambah ke keranjang.")} />
          <CardBody>
            <ProductPicker products={products} onPick={addProduct} priceOf={(p) => p.sellPrice} />
          </CardBody>
        </Card>
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader title={t("Keranjang ({n})", { n: lines.length })} />
          <CardBody className="pt-3">
            {lines.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center text-sm text-muted-foreground">
                <ShoppingCart className="mb-2 size-6" />
                {t("Belum ada barang.")}</div>
            ) : (
              <ul className="space-y-3">
                {lines.map((l) => {
                  const p = byId.get(l.productId);
                  if (!p) return null;
                  const sub = l.qty * l.unitPrice - l.discount;
                  return (
                    <li key={l.key} className={cn("rounded-md border p-3", stockIssues.has(p.id) ? "border-danger/60" : "border-border")}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{p.name}</p>
                          <p className={cn("text-xs", stockIssues.has(p.id) ? "text-danger" : "text-muted-foreground")}>
                            {stockIssues.has(p.id) && <TriangleAlert className="mr-1 inline size-3" />}
                            {t("Stok")}{" "}{formatQty(p.stockQty, p.baseUnit, p.units)}
                          </p>
                        </div>
                        <RemoveButton onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} />
                      </div>
                      <div className="mt-2 grid grid-cols-[auto_1fr] items-center gap-2">
                        <QtyStepper value={l.qty} onChange={(qty) => update(l.key, { qty })} />
                        <UnitSelect
                          product={p}
                          value={l.unitName}
                          onChange={(unitName) => {
                            const price = unitName === p.baseUnit ? p.sellPrice : p.units.find((u) => u.name === unitName)?.sellPrice ?? p.sellPrice;
                            update(l.key, { unitName, unitPrice: price });
                          }}
                        />
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <MoneyInput value={l.unitPrice} onChange={(unitPrice) => update(l.key, { unitPrice })} aria-label={t("Harga satuan")} className="h-9" />
                        <MoneyInput value={l.discount} onChange={(d) => update(l.key, { discount: d })} aria-label={t("Diskon baris")} placeholder={t("Diskon")} className="h-9" />
                      </div>
                      <p className={cn("mt-2 text-right text-sm font-semibold num", sub < 0 && "text-danger")}>{formatMoney(sub, currency)}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card id="checkout" data-tour="checkout" className="scroll-mt-20">
          <CardBody className="space-y-4">
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t("Subtotal")}</dt>
                <dd className="num">{formatMoney(totals.subtotal, currency)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">{t("Diskon transaksi")}</dt>
                <dd className="w-40">
                  <MoneyInput value={discount} onChange={setDiscount} aria-label={t("Diskon transaksi")} className="h-9" />
                </dd>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-semibold">
                <dt>{t("Total")}</dt>
                <dd className={cn("num", totals.total < 0 && "text-danger")}>{formatMoney(totals.total, currency)}</dd>
              </div>
            </dl>

            <div>
              <p className="mb-2 text-[13px] font-medium">{t("Pembayaran")}</p>
              <PaymentsEditor payments={payments} onChange={setPayments} due={totals.total} />
              {fieldErrors.payments && <p className="mt-1 text-xs text-danger">{fieldErrors.payments}</p>}
            </div>

            {change > 0 && (
              <div className="flex justify-between rounded-md bg-success-soft px-3 py-2 text-sm text-success">
                <span>{t("Kembalian")}</span>
                <b className="num">{formatMoney(change, currency)}</b>
              </div>
            )}
            {unpaid > 0 && lines.length > 0 && (
              <div className="space-y-3 rounded-md border border-warning/40 bg-warning-soft/50 p-3">
                <p className="text-sm">
                  {t("Kurang")}{" "}<b className="num">{formatMoney(unpaid, currency)}</b> {" "}{t("→ dicatat sebagai")}{" "}<b>{t("piutang")}</b>.
                </p>
                <Field label={t("Pelanggan")} htmlFor="customer" error={fieldErrors.customerId} required>
                  <ContactPicker id="customer" kind="customer" contacts={customers} value={customerId} onChange={setCustomerId} error={fieldErrors.customerId} />
                </Field>
                <Field label={t("Jatuh tempo")} htmlFor="due" hint={t("Opsional, untuk pengingat")}>
                  <Input id="due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                </Field>
              </div>
            )}

            {!showDetails ? (
              <button type="button" className="text-[13px] text-primary hover:underline" onClick={() => setShowDetails(true)}>
                {t("+ Catatan / ubah tanggal")}</button>
            ) : (
              <div className="space-y-3">
                <Field label={t("Catatan")} htmlFor="note">
                  <Textarea id="note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
                </Field>
                <Field label={t("Waktu transaksi")} htmlFor="occurredAt" error={fieldErrors.occurredAt} hint={t("Kosongkan untuk waktu sekarang")}>
                  <Input id="occurredAt" type="datetime-local" max={nowLocal} value={occurredAt} onChange={(e) => setOccurredAt(e.target.value)} />
                </Field>
              </div>
            )}

            <div ref={saveRef}>
            <Button
              size="lg"
              className="w-full"
              loading={pending} disabled={pending || lines.length === 0 || totals.total < 0 || stockIssues.size > 0 || lines.some((l) => l.qty <= 0)}
              onClick={submit}
            >
              {pending ? t("Menyimpan…") : correctingId ? t("Simpan koreksi") : t("Simpan penjualan · {amount}", { amount: formatMoney(totals.total, currency) })}
            </Button>
            </div>
            {stockIssues.size > 0 && <p className="text-center text-xs text-danger">{t("Ada barang yang stoknya tidak cukup.")}</p>}
          </CardBody>
        </Card>
      </div>

      {/* Phones: the cart is below the product list, so keep the running total in reach. */}
      {lines.length > 0 && <div className="h-16 lg:hidden" aria-hidden />}
      {lines.length > 0 && (
        <div
          aria-hidden={saveVisible}
          className={cn(
            "fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 border-t border-border bg-card/95 px-3 py-2 backdrop-blur-md transition-[transform,opacity] duration-200 lg:hidden",
            saveVisible && "pointer-events-none translate-y-4 opacity-0",
          )}
        >
          <button
            type="button"
            tabIndex={saveVisible ? -1 : undefined}
            className="flex w-full items-center justify-between gap-3 rounded-md bg-primary px-4 py-2.5 text-primary-foreground"
            onClick={() => document.getElementById("checkout")?.scrollIntoView({ behavior: "smooth" })}
          >
            <span className="text-sm">
              {lines.reduce((a, l) => a + l.qty, 0)} {" "}{t("barang ·")}{" "}<b className="num">{formatMoney(totals.total, currency)}</b>
            </span>
            <span className="text-sm font-medium">{t("Bayar ↓")}</span>
          </button>
        </div>
      )}
    </div>
  );
}
