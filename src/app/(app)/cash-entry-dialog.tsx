"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmAction, MoneyInput, useAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { paymentMethodLabel, paymentMethods, type PaymentMethod } from "@/lib/labels";
import { createCashEntryAction, deleteCashEntryAction, updateCashEntryAction } from "@/server/actions/transactions";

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
  const [open, setOpen] = useState(false);
  const blank = { amount: 0, categoryId: categories[0]?.id ?? "", method: "cash" as PaymentMethod, occurredAt: "", description: "" };
  const [v, setV] = useState(entry ?? blank);
  const { run, pending, fieldErrors } = useAction();
  const noun = direction === "in" ? "pemasukan" : "pengeluaran";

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
            <Plus /> Tambah {noun}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        title={entry ? `Edit ${noun}` : `Tambah ${noun}`}
        description={
          direction === "out"
            ? "Belanja stok dicatat lewat menu Pembelian agar stok ikut bertambah."
            : "Penjualan & pembayaran piutang sudah tercatat otomatis — jangan dicatat lagi di sini."
        }
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const input = { ...v, description: v.description || null, occurredAt: v.occurredAt || null };
            run<unknown>(() => (entry ? updateCashEntryAction(entry.id, input) : createCashEntryAction(direction, input)), {
              success: entry ? "Catatan diperbarui" : "Catatan ditambahkan",
              onSuccess: () => setOpen(false),
            });
          }}
        >
          <Field label="Nominal" htmlFor="ce-amount" error={fieldErrors.amount} required>
            <MoneyInput id="ce-amount" value={v.amount} onChange={(amount) => setV({ ...v, amount })} autoFocus />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kategori" htmlFor="ce-cat" error={fieldErrors.categoryId} required>
              <Select id="ce-cat" value={v.categoryId} onChange={(e) => setV({ ...v, categoryId: e.target.value })}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Metode" htmlFor="ce-method">
              <Select id="ce-method" value={v.method} onChange={(e) => setV({ ...v, method: e.target.value as PaymentMethod })}>
                {paymentMethods.map((m) => (
                  <option key={m} value={m}>
                    {paymentMethodLabel[m]}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Waktu" htmlFor="ce-time" hint="Kosongkan untuk waktu sekarang" error={fieldErrors.occurredAt}>
            <Input id="ce-time" type="datetime-local" max={nowLocal} value={v.occurredAt} onChange={(e) => setV({ ...v, occurredAt: e.target.value })} />
          </Field>
          <Field label="Keterangan" htmlFor="ce-desc" error={fieldErrors.description}>
            <Textarea id="ce-desc" rows={2} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} placeholder={direction === "out" ? "Token listrik Desember" : "Setoran modal dari pemilik"} />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={pending} disabled={pending || v.amount <= 0 || !v.categoryId}>
              {pending ? "Menyimpan…" : "Simpan"}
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
  return (
    <div className="flex justify-end gap-1">
      <CashEntryDialog
        {...props}
        trigger={
          <Button variant="ghost" size="icon-sm" aria-label="Edit">
            <Pencil />
          </Button>
        }
      />
      <ConfirmAction
        trigger={<Trash2 />}
        triggerProps={{ variant: "ghost", size: "icon-sm", "aria-label": "Hapus" }}
        title="Hapus catatan ini?"
        description="Catatan dipindahkan ke Sampah dan tidak dihitung di saldo. Bisa dipulihkan kapan saja."
        confirmLabel="Pindahkan ke Sampah"
        action={() => deleteCashEntryAction(props.entry.id)}
        success="Dipindahkan ke Sampah"
      />
    </div>
  );
}
