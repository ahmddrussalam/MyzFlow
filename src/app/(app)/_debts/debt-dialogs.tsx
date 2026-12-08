"use client";

import { useState } from "react";
import { Ban, CalendarClock, HandCoins, Pencil, Plus, Trash2 } from "lucide-react";
import { ContactPicker } from "@/components/contact-picker";
import { ConfirmAction, MoneyInput, useAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { paymentMethodLabel, paymentMethods, type PaymentMethod } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import {
  createContactAction,
  createDebtAction,
  deleteContactAction,
  payDebtAction,
  updateContactAction,
  updateDebtAction,
  voidDebtAction,
  voidDebtPaymentAction,
} from "@/server/actions/transactions";

type Kind = "receivable" | "payable";
const noun = (k: Kind) => (k === "receivable" ? "piutang" : "utang");
const contactNoun = (k: Kind) => (k === "receivable" ? "pelanggan" : "supplier");

export function NewDebtDialog({ kind, contacts }: { kind: Kind; contacts: Array<{ id: string; name: string }> }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ contactId: "", amount: 0, dueDate: "", note: "" });
  const { run, pending, fieldErrors } = useAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Plus /> Catat {noun(kind)} lama
        </Button>
      </DialogTrigger>
      <DialogContent
        title={`Catat ${noun(kind)} di luar transaksi`}
        description={
          kind === "receivable"
            ? "Untuk bon lama sebelum memakai MyzFlow. Tidak mengubah kas maupun stok. Bon dari penjualan baru tercatat otomatis."
            : "Untuk utang lama sebelum memakai MyzFlow. Tidak mengubah kas maupun stok. Utang dari pembelian baru tercatat otomatis."
        }
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => createDebtAction(kind, { ...v, dueDate: v.dueDate || null, note: v.note || null }), {
              success: `${noun(kind)} dicatat`,
              onSuccess: () => {
                setOpen(false);
                setV({ contactId: "", amount: 0, dueDate: "", note: "" });
              },
            });
          }}
        >
          <Field label={kind === "receivable" ? "Pelanggan" : "Supplier"} htmlFor="debt-contact" error={fieldErrors.contactId} required>
            <ContactPicker id="debt-contact" kind={kind === "receivable" ? "customer" : "supplier"} contacts={contacts} value={v.contactId} onChange={(contactId) => setV({ ...v, contactId })} />
          </Field>
          <Field label="Jumlah" htmlFor="debt-amount" error={fieldErrors.amount} required>
            <MoneyInput id="debt-amount" value={v.amount} onChange={(amount) => setV({ ...v, amount })} />
          </Field>
          <Field label="Jatuh tempo" htmlFor="debt-due" error={fieldErrors.dueDate}>
            <Input id="debt-due" type="date" value={v.dueDate} onChange={(e) => setV({ ...v, dueDate: e.target.value })} />
          </Field>
          <Field label="Catatan" htmlFor="debt-note">
            <Textarea id="debt-note" rows={2} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={pending} disabled={pending || !v.contactId || v.amount <= 0}>
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PayDebtDialog({ kind, id, remaining, nowLocal }: { kind: Kind; id: string; remaining: number; nowLocal: string }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ amount: remaining, method: "cash" as PaymentMethod, occurredAt: "", note: "" });
  const { run, pending, fieldErrors } = useAction();
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setV({ amount: remaining, method: "cash", occurredAt: "", note: "" });
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <HandCoins /> Catat pembayaran
        </Button>
      </DialogTrigger>
      <DialogContent title="Catat pembayaran" description={`Sisa ${noun(kind)}: ${formatRupiah(remaining)}. Bisa dibayar sebagian.`}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => payDebtAction(kind, id, { ...v, occurredAt: v.occurredAt || null, note: v.note || null }), {
              success: v.amount === remaining ? "Lunas!" : "Pembayaran dicatat",
              onSuccess: () => setOpen(false),
            });
          }}
        >
          <Field label="Jumlah dibayar" htmlFor="pay-amount" error={fieldErrors.amount} required>
            <MoneyInput id="pay-amount" value={v.amount} onChange={(amount) => setV({ ...v, amount })} autoFocus />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setV({ ...v, amount: remaining })}>
              Lunasi ({formatRupiah(remaining)})
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setV({ ...v, amount: Math.round(remaining / 2) })}>
              Setengah
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Metode" htmlFor="pay-method">
              <Select id="pay-method" value={v.method} onChange={(e) => setV({ ...v, method: e.target.value as PaymentMethod })}>
                {paymentMethods.map((m) => (
                  <option key={m} value={m}>
                    {paymentMethodLabel[m]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Waktu" htmlFor="pay-time" error={fieldErrors.occurredAt}>
              <Input id="pay-time" type="datetime-local" max={nowLocal} value={v.occurredAt} onChange={(e) => setV({ ...v, occurredAt: e.target.value })} />
            </Field>
          </div>
          <Field label="Catatan" htmlFor="pay-note">
            <Input id="pay-note" value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
          </Field>
          <p className="text-xs text-muted-foreground">
            {kind === "receivable" ? "Uang masuk otomatis tercatat di Pemasukan." : "Uang keluar otomatis tercatat di Pengeluaran."}
          </p>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={pending} disabled={pending || v.amount <= 0 || v.amount > remaining}>
              {pending ? "Menyimpan…" : "Simpan pembayaran"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditDebtDialog({ kind, id, dueDate, note }: { kind: Kind; id: string; dueDate: string; note: string }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ dueDate, note });
  const { run, pending } = useAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <CalendarClock /> Ubah jatuh tempo
        </Button>
      </DialogTrigger>
      <DialogContent title="Jatuh tempo & catatan">
        <div className="space-y-4">
          <Field label="Jatuh tempo" htmlFor="edit-due">
            <Input id="edit-due" type="date" value={v.dueDate} onChange={(e) => setV({ ...v, dueDate: e.target.value })} />
          </Field>
          <Field label="Catatan" htmlFor="edit-note">
            <Textarea id="edit-note" rows={2} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button
              loading={pending} disabled={pending}
              onClick={() =>
                run(() => updateDebtAction(kind, id, { dueDate: v.dueDate || null, note: v.note || null }), {
                  success: "Disimpan",
                  onSuccess: () => setOpen(false),
                })
              }
            >
              Simpan
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function VoidPaymentButton({ kind, paymentId }: { kind: Kind; paymentId: string }) {
  return (
    <ConfirmAction
      trigger={<Ban />}
      triggerProps={{ variant: "ghost", size: "icon-sm", "aria-label": "Batalkan pembayaran" }}
      title="Batalkan pembayaran ini?"
      description="Uang yang tercatat untuk pembayaran ini ikut dibatalkan dan sisa tagihan bertambah lagi."
      confirmLabel="Batalkan pembayaran"
      requireReason
      action={(reason) => voidDebtPaymentAction(kind, paymentId, { reason })}
      success="Pembayaran dibatalkan"
    />
  );
}

export function VoidDebtButton({ kind, id }: { kind: Kind; id: string }) {
  return (
    <ConfirmAction
      trigger={
        <>
          <Ban /> Batalkan {noun(kind)}
        </>
      }
      triggerProps={{ variant: "danger-ghost" }}
      title={`Batalkan ${noun(kind)} ini?`}
      description="Hanya untuk catatan yang salah input. Tidak bisa dilakukan bila sudah ada pembayaran aktif."
      confirmLabel="Batalkan"
      requireReason
      action={(reason) => voidDebtAction(kind, id, { reason })}
      success={`${noun(kind)} dibatalkan`}
    />
  );
}

export function ContactDialog({
  kind,
  contact,
}: {
  kind: Kind;
  contact?: { id: string; name: string; phone: string | null; note: string | null };
}) {
  const ck = kind === "receivable" ? "customer" : "supplier";
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ name: contact?.name ?? "", phone: contact?.phone ?? "", note: contact?.note ?? "" });
  const { run, pending, fieldErrors } = useAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {contact ? (
          <Button variant="ghost" size="icon-sm" aria-label={`Edit ${contact.name}`}>
            <Pencil />
          </Button>
        ) : (
          <Button>
            <Plus /> Tambah {contactNoun(kind)}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent title={contact ? `Edit ${contactNoun(kind)}` : `Tambah ${contactNoun(kind)}`}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const input = { name: v.name, phone: v.phone || null, note: v.note || null };
            run<unknown>(() => (contact ? updateContactAction(ck, contact.id, input) : createContactAction(ck, input)), {
              success: "Disimpan",
              onSuccess: () => {
                setOpen(false);
                if (!contact) setV({ name: "", phone: "", note: "" });
              },
            });
          }}
        >
          <Field label="Nama" htmlFor="c-name" error={fieldErrors.name} required>
            <Input id="c-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} autoFocus />
          </Field>
          <Field label="No. telepon" htmlFor="c-phone" error={fieldErrors.phone}>
            <Input id="c-phone" inputMode="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
          </Field>
          <Field label="Catatan" htmlFor="c-note" error={fieldErrors.note}>
            <Textarea id="c-note" rows={2} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={pending} disabled={pending || !v.name.trim()}>
              Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteContactButton({ kind, id, name }: { kind: Kind; id: string; name: string }) {
  return (
    <ConfirmAction
      trigger={<Trash2 />}
      triggerProps={{ variant: "ghost", size: "icon-sm", "aria-label": `Hapus ${name}` }}
      title={`Hapus ${name}?`}
      description={`Dipindahkan ke Sampah. Tidak bisa dihapus bila masih punya ${noun(kind)} yang belum lunas.`}
      confirmLabel="Pindahkan ke Sampah"
      action={() => deleteContactAction(kind === "receivable" ? "customer" : "supplier", id)}
      success="Dipindahkan ke Sampah"
    />
  );
}
