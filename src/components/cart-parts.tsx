"use client";

import { useMemo, useState } from "react";
import { Minus, Plus, Search, Trash2 } from "lucide-react";
import { MoneyInput } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form-controls";
import { paymentMethodLabel, paymentMethods, type PaymentMethod } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { formatQty } from "@/lib/units";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n/client";
import { useCurrency } from "@/components/currency";
export interface PickerProduct {
  id: string;
  name: string;
  sku: string | null;
  categoryName: string;
  baseUnit: string;
  buyPrice: number;
  sellPrice: number;
  stockQty: number;
  units: Array<{ name: string; factor: number; sellPrice: number }>;
}

/** Type-to-search product list. Tapping a result adds it to the cart. */
export function ProductPicker({
  products,
  onPick,
  priceOf,
}: {
  products: PickerProduct[];
  onPick: (p: PickerProduct) => void;
  priceOf: (p: PickerProduct) => number;
}) {
  const { t } = useT();
  const currency = useCurrency();
  const [q, setQ] = useState("");
  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = term
      ? products.filter((p) => p.name.toLowerCase().includes(term) || p.sku?.toLowerCase().includes(term) || p.categoryName.toLowerCase().includes(term))
      : products;
    return list.slice(0, 40);
  }, [q, products]);

  return (
    <div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("Cari barang atau scan kode…")}
          className="pl-9"
          aria-label={t("Cari barang")}
          onKeyDown={(e) => {
            // Barcode scanners type the code and press Enter: add the exact match.
            if (e.key === "Enter") {
              e.preventDefault();
              const exact = products.find((p) => p.sku && p.sku.toLowerCase() === q.trim().toLowerCase()) ?? (results.length === 1 ? results[0] : undefined);
              if (exact) {
                onPick(exact);
                setQ("");
              }
            }
          }}
        />
      </div>
      <ul className="mt-2 max-h-[340px] divide-y divide-border overflow-y-auto rounded-md border border-border">
        {results.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-foreground">{t("Barang tidak ditemukan")}</li>}
        {results.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => onPick(p)}
              className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-muted active:bg-subtle"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{p.name}</span>
                <span className={cn("text-xs", p.stockQty === 0 ? "text-danger" : "text-muted-foreground")}>
                  {p.categoryName} {" "}{t("· stok")}{" "}{formatQty(p.stockQty, p.baseUnit, p.units)}
                </span>
              </span>
              <span className="shrink-0 text-sm num">{formatMoney(priceOf(p), currency)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface CartLine {
  key: string;
  productId: string;
  unitName: string;
  qty: number;
  unitPrice: number;
  discount: number;
}

export function QtyStepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const { t } = useT();
  return (
    <div className="flex h-9 items-center rounded-md border border-input">
      <button type="button" className="flex h-full w-8 items-center justify-center text-muted-foreground hover:text-foreground" onClick={() => onChange(Math.max(1, value - 1))} aria-label={t("Kurangi")}>
        <Minus className="size-3.5" />
      </button>
      <input
        className="h-full w-12 bg-transparent text-center text-sm num outline-none"
        inputMode="numeric"
        value={value || ""}
        onChange={(e) => {
          const d = e.target.value.replace(/\D/g, "").slice(0, 7);
          onChange(d ? Number(d) : 0);
        }}
        aria-label={t("Jumlah")}
      />
      <button type="button" className="flex h-full w-8 items-center justify-center text-muted-foreground hover:text-foreground" onClick={() => onChange(value + 1)} aria-label={t("Tambah")}>
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}

export function UnitSelect({
  product,
  value,
  onChange,
}: {
  product: PickerProduct;
  value: string;
  onChange: (unitName: string, factor: number) => void;
}) {
  const { t } = useT();
  if (product.units.length === 0) return <span className="text-sm text-muted-foreground">{product.baseUnit}</span>;
  return (
    <Select
      value={value}
      className="h-9 pr-8 text-[13px]"
      aria-label={t("Satuan")}
      onChange={(e) => {
        const name = e.target.value;
        const unit = product.units.find((u) => u.name === name);
        onChange(name, unit?.factor ?? 1);
      }}
    >
      <option value={product.baseUnit}>{product.baseUnit}</option>
      {product.units.map((u) => (
        <option key={u.name} value={u.name}>
          {u.name} ({u.factor})
        </option>
      ))}
    </Select>
  );
}

export function RemoveButton({ onClick }: { onClick: () => void }) {
  const { t } = useT();
  return (
    <Button variant="ghost" size="icon-sm" onClick={onClick} aria-label={t("Hapus baris")} className="text-muted-foreground hover:text-danger">
      <Trash2 />
    </Button>
  );
}

export interface PaymentRow {
  method: PaymentMethod;
  amount: number;
}

/** One row per payment method used; several rows = mixed payment (pembayaran campuran). */
export function PaymentsEditor({
  payments,
  onChange,
  due,
}: {
  payments: PaymentRow[];
  onChange: (p: PaymentRow[]) => void;
  due: number;
}) {
  const { t } = useT();
  const used = new Set(payments.map((p) => p.method));
  const free = paymentMethods.filter((m) => !used.has(m));
  const paid = payments.reduce((a, p) => a + p.amount, 0);

  return (
    <div className="space-y-2">
      {payments.map((p, i) => (
        <div key={i} className="grid grid-cols-[110px_1fr_auto] gap-2">
          <Select
            value={p.method}
            className="h-10"
            aria-label={t("Metode pembayaran")}
            onChange={(e) => onChange(payments.map((x, j) => (j === i ? { ...x, method: e.target.value as PaymentMethod } : x)))}
          >
            {paymentMethods
              .filter((m) => m === p.method || !used.has(m))
              .map((m) => (
                <option key={m} value={m}>
                  {t(paymentMethodLabel[m])}
                </option>
              ))}
          </Select>
          <MoneyInput value={p.amount} onChange={(n) => onChange(payments.map((x, j) => (j === i ? { ...x, amount: n } : x)))} aria-label={t("Jumlah {method}", { method: t(paymentMethodLabel[p.method]) })} />
          <RemoveButton onClick={() => onChange(payments.filter((_, j) => j !== i))} />
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        {free.length > 0 && (
          <Button size="sm" variant="secondary" onClick={() => onChange([...payments, { method: free[0], amount: Math.max(0, due - paid) }])}>
            <Plus /> {payments.length ? t("Metode lain") : t("Tambah pembayaran")}
          </Button>
        )}
        {due > 0 && (
          <Button size="sm" variant="secondary" onClick={() => onChange([{ method: "cash", amount: due }])}>
            {t("Lunas tunai")}</Button>
        )}
        {due > 0 && (
          <Button size="sm" variant="secondary" onClick={() => onChange([{ method: "qris", amount: due }])}>
            {t("Lunas QRIS")}</Button>
        )}
        {payments.length > 0 && (
          <Button size="sm" variant="ghost" onClick={() => onChange([])}>
            {t("Belum bayar (bon)")}</Button>
        )}
      </div>
    </div>
  );
}
