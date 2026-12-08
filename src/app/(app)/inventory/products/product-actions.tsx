"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PackagePlus, Pencil, Trash2 } from "lucide-react";
import { ConfirmAction, NumberInput, useAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Select, Textarea } from "@/components/ui/form-controls";
import { formatQty } from "@/lib/units";
import { adjustStockAction, deleteProductAction } from "@/server/actions/inventory";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n/client";
interface Props {
  product: {
    id: string;
    name: string;
    baseUnit: string;
    stockQty: number;
    units: Array<{ name: string; factor: number }>;
  };
}

export function ProductActions({ product }: Props) {
  const { t } = useT();
  const router = useRouter();
  return (
    <>
      <StockAdjustDialog product={product} />
      <Button asChild variant="secondary">
        <Link href={`/inventory/products/${product.id}/edit`}>
          <Pencil /> {" "}{t("Edit")}</Link>
      </Button>
      <ConfirmAction
        trigger={
          <>
            <Trash2 /> {" "}{t("Hapus")}</>
        }
        triggerProps={{ variant: "danger-ghost" }}
        title={t("Hapus {name}?", { name: product.name })}
        description={t("Barang dipindahkan ke Sampah dan bisa dipulihkan. Riwayat penjualan tetap utuh.")}
        confirmLabel={t("Pindahkan ke Sampah")}
        action={() => deleteProductAction(product.id)}
        success={t("Barang dipindahkan ke Sampah")}
        onDone={() => router.push("/inventory/products")}
      />
    </>
  );
}

const modes = [
  { value: "add", label: "Tambah" },
  { value: "remove", label: "Kurangi" },
  { value: "set", label: "Set jumlah" },
] as const;

function StockAdjustDialog({ product }: Props) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"add" | "remove" | "set">("add");
  const [qty, setQty] = useState(0);
  const [factor, setFactor] = useState(1);
  const [reason, setReason] = useState("");
  const { run, pending, fieldErrors } = useAction();

  const delta = qty * factor;
  const after = mode === "add" ? product.stockQty + delta : mode === "remove" ? product.stockQty - delta : delta;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PackagePlus /> {" "}{t("Sesuaikan stok")}</Button>
      </DialogTrigger>
      <DialogContent
        title={t("Sesuaikan stok")}
        description={t("{name} · stok sekarang {qty}", { name: product.name, qty: formatQty(product.stockQty, product.baseUnit, product.units) })}
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => adjustStockAction({ productId: product.id, mode, qty, unitFactor: factor, reason }), {
              success: t("Stok diperbarui"),
              onSuccess: () => {
                setOpen(false);
                setQty(0);
                setReason("");
              },
            });
          }}
        >
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-label={t("Jenis penyesuaian")}>
            {modes.map((m) => (
              <button
                key={m.value}
                type="button"
                role="radio"
                aria-checked={mode === m.value}
                onClick={() => setMode(m.value)}
                className={cn(
                  "rounded-md py-2 text-sm transition-colors",
                  mode === m.value ? "bg-card font-medium shadow-sm" : "text-muted-foreground",
                )}
              >
                {t(m.label)}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Jumlah")} htmlFor="adj-qty" error={fieldErrors.qty}>
              <NumberInput id="adj-qty" value={qty} onChange={setQty} autoFocus />
            </Field>
            <Field label={t("Satuan")} htmlFor="adj-unit">
              <Select id="adj-unit" value={factor} onChange={(e) => setFactor(Number(e.target.value))}>
                <option value={1}>{product.baseUnit}</option>
                {product.units.map((u) => (
                  <option key={u.name} value={u.factor}>
                    {u.name} ({u.factor} {product.baseUnit})
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label={t("Alasan")} htmlFor="adj-reason" error={fieldErrors.reason} required>
            <Textarea
              id="adj-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={mode === "remove" ? t("Contoh: barang rusak / kedaluwarsa") : t("Contoh: stok opname, kiriman tanpa nota")}
              rows={2}
            />
          </Field>
          <div className={cn("rounded-md px-3 py-2 text-sm", after < 0 ? "bg-danger-soft text-danger" : "bg-muted")}>
            {t("Stok setelah perubahan:")}{" "}<b className="num">{after < 0 ? t("tidak cukup") : formatQty(after, product.baseUnit, product.units)}</b>
          </div>
          <p className="text-xs text-muted-foreground">
            {t("Barang dari supplier sebaiknya dicatat lewat menu")}{" "}<b>{t("Pembelian")}</b> {" "}{t("agar uang keluar & utang ikut tercatat.")}</p>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t("Batal")}</Button>
            <Button type="submit" loading={pending} disabled={pending || after < 0 || reason.trim().length < 3 || (mode !== "set" && qty <= 0)}>
              {pending ? t("Menyimpan…") : t("Simpan")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
