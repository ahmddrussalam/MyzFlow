"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmAction, MoneyInput, useAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { paymentMethodLabel, paymentMethods, type PaymentMethod } from "@/lib/labels";
import { createCashEntryAction, deleteCashEntryAction, updateCashEntryAction } from "@/server/actions/transactions";

import { useT } from "@/i18n/client";
interface Entry {
  id: string;
  amount: number;
  categoryId: string;
  method: PaymentMethod;
  occurredAt: string;
  description: string;
}

export function CashEntryDialog({
  direction,
  categories,
  entry,
  nowLocal,
  trigger,
}: {
  direction: "in" | "out";
  categories: Array<{ id: string; name: string }>;
  entry?: Entry;
  nowLocal: string;
  trigger?: React.ReactNode;
}) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const blank = { amount: 0, categoryId: categories[0]?.id ?? "", method: "cash" as PaymentMethod, occurredAt: "", description: "" };
  const [v, setV] = useState(entry ?? blank);
  const { run, pending, fieldErrors } = useAction();

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setV(entry ?? blank);
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus /> {direction === "in" ? t("Tambah pemasukan") : t("Tambah pengeluaran")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        title={
          entry
            ? direction === "in" ? t("Edit pemasukan") : t("Edit pengeluaran")
            : direction === "in" ? t("Tambah pemasukan") : t("Tambah pengeluaran")
        }
        description={
          direction === "out"
            ? t("Belanja stok dicatat lewat menu Pembelian agar stok ikut bertambah.")
            : t("Penjualan & pembayaran piutang sudah tercatat otomatis — jangan dicatat lagi di sini.")
        }
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const input = { ...v, description: v.description || null, occurredAt: v.occurredAt || null };
            run<unknown>(() => (entry ? updateCashEntryAction(entry.id, input) : createCashEntryAction(direction, input)), {
              success: entry ? t("Catatan diperbarui") : t("Catatan ditambahkan"),
              onSuccess: () => setOpen(false),
            });
          }}
        >
          <Field label={t("Nominal")} htmlFor="ce-amount" error={fieldErrors.amount} required>
            <MoneyInput id="ce-amount" value={v.amount} onChange={(amount) => setV({ ...v, amount })} autoFocus />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Kategori")} htmlFor="ce-cat" error={fieldErrors.categoryId} required>
              <Select id="ce-cat" value={v.categoryId} onChange={(e) => setV({ ...v, categoryId: e.target.value })}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {t(c.name)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("Metode")} htmlFor="ce-method">
              <Select id="ce-method" value={v.method} onChange={(e) => setV({ ...v, method: e.target.value as PaymentMethod })}>
                {paymentMethods.map((m) => (
                  <option key={m} value={m}>
                    {t(paymentMethodLabel[m])}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label={t("Waktu")} htmlFor="ce-time" hint={t("Kosongkan untuk waktu sekarang")} error={fieldErrors.occurredAt}>
            <Input id="ce-time" type="datetime-local" max={nowLocal} value={v.occurredAt} onChange={(e) => setV({ ...v, occurredAt: e.target.value })} />
          </Field>
          <Field label={t("Keterangan")} htmlFor="ce-desc" error={fieldErrors.description}>
            <Textarea id="ce-desc" rows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} placeholder={direction === "out" ? t("Token listrik Desember") : t("Setoran modal dari pemilik")} />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t("Batal")}</Button>
            <Button type="submit" loading={pending} disabled={pending || v.amount <= 0 || !v.categoryId}>
              {pending ? t("Menyimpan…") : t("Simpan")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CashEntryRowActions(props: {
  direction: "in" | "out";
  categories: Array<{ id: string; name: string }>;
  entry: Entry;
  nowLocal: string;
}) {
  const { t } = useT();
  return (
    <div className="flex justify-end gap-1">
      <CashEntryDialog
        {...props}
        trigger={
          <Button variant="ghost" size="icon-sm" aria-label={t("Edit")}>
            <Pencil />
          </Button>
        }
      />
      <ConfirmAction
        trigger={<Trash2 />}
        triggerProps={{ variant: "ghost", size: "icon-sm", "aria-label": t("Hapus") }}
        title={t("Hapus catatan ini?")}
        description={t("Catatan dipindahkan ke Sampah dan tidak dihitung di saldo. Bisa dipulihkan kapan saja.")}
        confirmLabel={t("Pindahkan ke Sampah")}
        action={() => deleteCashEntryAction(props.entry.id)}
        success={t("Dipindahkan ke Sampah")}
      />
    </div>
  );
}
