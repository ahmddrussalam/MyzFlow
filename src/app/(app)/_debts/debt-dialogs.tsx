"use client";

import { useState } from "react";
import { Ban, CalendarClock, HandCoins, Pencil, Plus, Trash2 } from "lucide-react";
import { ContactPicker } from "@/components/contact-picker";
import { ConfirmAction, MoneyInput, useAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { paymentMethodLabel, paymentMethods, type PaymentMethod } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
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

import { useT } from "@/i18n/client";
import { useCurrency } from "@/components/currency";
type Kind = "receivable" | "payable";

export function NewDebtDialog({ kind, contacts }: { kind: Kind; contacts: Array<{ id: string; name: string }> }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ contactId: "", amount: 0, dueDate: "", note: "" });
  const { run, pending, fieldErrors } = useAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Plus /> {t(kind === "receivable" ? "Catat piutang lama" : "Catat utang lama")}</Button>
      </DialogTrigger>
      <DialogContent
        title={t(kind === "receivable" ? "Catat piutang di luar transaksi" : "Catat utang di luar transaksi")}
        description={
          kind === "receivable"
            ? t("Untuk bon lama sebelum memakai MyzFlow. Tidak mengubah kas maupun stok. Bon dari penjualan baru tercatat otomatis.")
            : t("Untuk utang lama sebelum memakai MyzFlow. Tidak mengubah kas maupun stok. Utang dari pembelian baru tercatat otomatis.")
        }
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => createDebtAction(kind, { ...v, dueDate: v.dueDate || null, note: v.note || null }), {
              success: t(kind === "receivable" ? "Piutang dicatat" : "Utang dicatat"),
              onSuccess: () => {
                setOpen(false);
                setV({ contactId: "", amount: 0, dueDate: "", note: "" });
              },
            });
          }}
        >
          <Field label={kind === "receivable" ? t("Pelanggan") : t("Supplier")} htmlFor="debt-contact" error={fieldErrors.contactId} required>
            <ContactPicker id="debt-contact" kind={kind === "receivable" ? "customer" : "supplier"} contacts={contacts} value={v.contactId} onChange={(contactId) => setV({ ...v, contactId })} />
          </Field>
          <Field label={t("Jumlah")} htmlFor="debt-amount" error={fieldErrors.amount} required>
            <MoneyInput id="debt-amount" value={v.amount} onChange={(amount) => setV({ ...v, amount })} />
          </Field>
          <Field label={t("Jatuh tempo")} htmlFor="debt-due" error={fieldErrors.dueDate}>
            <Input id="debt-due" type="date" value={v.dueDate} onChange={(e) => setV({ ...v, dueDate: e.target.value })} />
          </Field>
          <Field label={t("Catatan")} htmlFor="debt-note">
            <Textarea id="debt-note" rows={2} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t("Batal")}</Button>
            <Button type="submit" loading={pending} disabled={pending || !v.contactId || v.amount <= 0}>
              {t("Simpan")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PayDebtDialog({ kind, id, remaining, nowLocal }: { kind: Kind; id: string; remaining: number; nowLocal: string }) {
  const { t } = useT();
  const currency = useCurrency();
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
          <HandCoins /> {" "}{t("Catat pembayaran")}</Button>
      </DialogTrigger>
      <DialogContent title={t("Catat pembayaran")} description={t(kind === "receivable" ? "Sisa piutang: {amount}. Bisa dibayar sebagian." : "Sisa utang: {amount}. Bisa dibayar sebagian.", { amount: formatMoney(remaining, currency) })}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => payDebtAction(kind, id, { ...v, occurredAt: v.occurredAt || null, note: v.note || null }), {
              success: v.amount === remaining ? t("Lunas!") : t("Pembayaran dicatat"),
              onSuccess: () => setOpen(false),
            });
          }}
        >
          <Field label={t("Jumlah dibayar")} htmlFor="pay-amount" error={fieldErrors.amount} required>
            <MoneyInput id="pay-amount" value={v.amount} onChange={(amount) => setV({ ...v, amount })} autoFocus />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setV({ ...v, amount: remaining })}>
              {t("Lunasi ({amount})", { amount: formatMoney(remaining, currency) })}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setV({ ...v, amount: Math.round(remaining / 2) })}>
              {t("Setengah")}</Button>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Metode")} htmlFor="pay-method">
              <Select id="pay-method" value={v.method} onChange={(e) => setV({ ...v, method: e.target.value as PaymentMethod })}>
                {paymentMethods.map((m) => (
                  <option key={m} value={m}>
                    {t(paymentMethodLabel[m])}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("Waktu")} htmlFor="pay-time" error={fieldErrors.occurredAt}>
              <Input id="pay-time" type="datetime-local" max={nowLocal} value={v.occurredAt} onChange={(e) => setV({ ...v, occurredAt: e.target.value })} />
            </Field>
          </div>
          <Field label={t("Catatan")} htmlFor="pay-note">
            <Input id="pay-note" value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
          </Field>
          <p className="text-xs text-muted-foreground">
            {kind === "receivable" ? t("Uang masuk otomatis tercatat di Pemasukan.") : t("Uang keluar otomatis tercatat di Pengeluaran.")}
          </p>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t("Batal")}</Button>
            <Button type="submit" loading={pending} disabled={pending || v.amount <= 0 || v.amount > remaining}>
              {pending ? t("Menyimpan…") : t("Simpan pembayaran")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditDebtDialog({ kind, id, dueDate, note }: { kind: Kind; id: string; dueDate: string; note: string }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ dueDate, note });
  const { run, pending } = useAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <CalendarClock /> {" "}{t("Ubah jatuh tempo")}</Button>
      </DialogTrigger>
      <DialogContent title={t("Jatuh tempo & catatan")}>
        <div className="space-y-4">
          <Field label={t("Jatuh tempo")} htmlFor="edit-due">
            <Input id="edit-due" type="date" value={v.dueDate} onChange={(e) => setV({ ...v, dueDate: e.target.value })} />
          </Field>
          <Field label={t("Catatan")} htmlFor="edit-note">
            <Textarea id="edit-note" rows={2} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t("Batal")}</Button>
            <Button
              loading={pending} disabled={pending}
              onClick={() =>
                run(() => updateDebtAction(kind, id, { dueDate: v.dueDate || null, note: v.note || null }), {
                  success: t("Disimpan"),
                  onSuccess: () => setOpen(false),
                })
              }
            >
              {t("Simpan")}</Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function VoidPaymentButton({ kind, paymentId }: { kind: Kind; paymentId: string }) {
  const { t } = useT();
  return (
    <ConfirmAction
      trigger={<Ban />}
      triggerProps={{ variant: "ghost", size: "icon-sm", "aria-label": t("Batalkan pembayaran") }}
      title={t("Batalkan pembayaran ini?")}
      description={t("Uang yang tercatat untuk pembayaran ini ikut dibatalkan dan sisa tagihan bertambah lagi.")}
      confirmLabel={t("Batalkan pembayaran")}
      requireReason
      action={(reason) => voidDebtPaymentAction(kind, paymentId, { reason })}
      success={t("Pembayaran dibatalkan")}
    />
  );
}

export function VoidDebtButton({ kind, id }: { kind: Kind; id: string }) {
  const { t } = useT();
  return (
    <ConfirmAction
      trigger={
        <>
          <Ban /> {t(kind === "receivable" ? "Batalkan piutang" : "Batalkan utang")}
        </>
      }
      triggerProps={{ variant: "danger-ghost" }}
      title={t(kind === "receivable" ? "Batalkan piutang ini?" : "Batalkan utang ini?")}
      description={t("Hanya untuk catatan yang salah input. Tidak bisa dilakukan bila sudah ada pembayaran aktif.")}
      confirmLabel={t("Batalkan")}
      requireReason
      action={(reason) => voidDebtAction(kind, id, { reason })}
      success={t(kind === "receivable" ? "Piutang dibatalkan" : "Utang dibatalkan")}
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
  const { t } = useT();
  const ck = kind === "receivable" ? "customer" : "supplier";
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ name: contact?.name ?? "", phone: contact?.phone ?? "", note: contact?.note ?? "" });
  const { run, pending, fieldErrors } = useAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {contact ? (
          <Button variant="ghost" size="icon-sm" aria-label={t("Edit {name}", { name: contact.name })}>
            <Pencil />
          </Button>
        ) : (
          <Button>
            <Plus /> {t(kind === "receivable" ? "Tambah pelanggan" : "Tambah supplier")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent title={t(contact ? (kind === "receivable" ? t("Edit pelanggan") : t("Edit supplier")) : kind === "receivable" ? t("Tambah pelanggan") : t("Tambah supplier"))}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const input = { name: v.name, phone: v.phone || null, note: v.note || null };
            run<unknown>(() => (contact ? updateContactAction(ck, contact.id, input) : createContactAction(ck, input)), {
              success: t("Disimpan"),
              onSuccess: () => {
                setOpen(false);
                if (!contact) setV({ name: "", phone: "", note: "" });
              },
            });
          }}
        >
          <Field label={t("Nama")} htmlFor="c-name" error={fieldErrors.name} required>
            <Input id="c-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} autoFocus />
          </Field>
          <Field label={t("No. telepon")} htmlFor="c-phone" error={fieldErrors.phone}>
            <Input id="c-phone" inputMode="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
          </Field>
          <Field label={t("Catatan")} htmlFor="c-note" error={fieldErrors.note}>
            <Textarea id="c-note" rows={2} value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} />
          </Field>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t("Batal")}</Button>
            <Button type="submit" loading={pending} disabled={pending || !v.name.trim()}>
              {t("Simpan")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function DeleteContactButton({ kind, id, name }: { kind: Kind; id: string; name: string }) {
  const { t } = useT();
  return (
    <ConfirmAction
      trigger={<Trash2 />}
      triggerProps={{ variant: "ghost", size: "icon-sm", "aria-label": t("Hapus {name}", { name }) }}
      title={t("Hapus {name}?", { name })}
      description={t(kind === "receivable" ? "Dipindahkan ke Sampah. Tidak bisa dihapus bila masih punya piutang yang belum lunas." : "Dipindahkan ke Sampah. Tidak bisa dihapus bila masih punya utang yang belum lunas.")}
      confirmLabel={t("Pindahkan ke Sampah")}
      action={() => deleteContactAction(kind === "receivable" ? "customer" : "supplier", id)}
      success={t("Dipindahkan ke Sampah")}
    />
  );
}
