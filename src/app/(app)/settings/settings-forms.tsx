"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { ConfirmAction, NumberInput, useAction } from "@/components/forms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form-controls";
import { timezoneOptions } from "@/lib/dates";
import { currencies, currencyMeta, type Currency } from "@/lib/money";
import { useRouter } from "next/navigation";
import { changePasswordAction, updateProfileAction } from "@/server/actions/auth";
import {
  createCashCategoryAction,
  deleteCashCategoryAction,
  updateCashCategoryAction,
  updatePreferencesAction,
  updateStoreProfileAction,
} from "@/server/actions/transactions";

import { useT } from "@/i18n/client";
export function StoreProfileForm({ initial }: { initial: { name: string; address: string; phone: string } }) {
  const { t } = useT();
  const [v, setV] = useState(initial);
  const { run, pending, fieldErrors } = useAction();
  return (
    <form
      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateStoreProfileAction({ name: v.name, address: v.address || null, phone: v.phone || null }), { success: t("Profil toko disimpan") });
      }}
    >
      <Field label={t("Nama toko")} htmlFor="s-name" error={fieldErrors.name} required>
        <Input id="s-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
      </Field>
      <Field label={t("Nomor telepon")} htmlFor="s-phone" error={fieldErrors.phone}>
        <Input id="s-phone" inputMode="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
      </Field>
      <Field label={t("Alamat")} htmlFor="s-addr" error={fieldErrors.address} className="sm:col-span-2">
        <Textarea id="s-addr" rows={2} value={v.address} onChange={(e) => setV({ ...v, address: e.target.value })} />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" loading={pending} disabled={pending}>
          {t("Simpan profil toko")}</Button>
      </div>
    </form>
  );
}

export function PreferencesForm({
  initial,
  currencyLocked,
}: {
  initial: { currency: Currency; timezoneOffsetMin: number; dateFormat: string; defaultMinStock: number; receiptFooter: string };
  /** True once the store has products or transactions: amounts can't be reinterpreted. */
  currencyLocked: boolean;
}) {
  const { t } = useT();
  const router = useRouter();
  const [v, setV] = useState(initial);
  const { run, pending, fieldErrors } = useAction();
  return (
    <form
      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updatePreferencesAction({ ...v, receiptFooter: v.receiptFooter || null }), { success: t("Preferensi disimpan"), onSuccess: () => router.refresh() });
      }}
    >
      <Field
        label={t("Mata uang")}
        htmlFor="p-cur"
        error={fieldErrors.currency}
        hint={
          currencyLocked
            ? t("Terkunci karena toko sudah punya barang atau transaksi.")
            : t("Pilih sekali di awal. Terkunci setelah ada barang atau transaksi.")
        }
      >
        <Select id="p-cur" value={v.currency} disabled={currencyLocked} onChange={(e) => setV({ ...v, currency: e.target.value as Currency })}>
          {currencies.map((c) => (
            <option key={c} value={c}>
              {currencyMeta[c].name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t("Zona waktu toko")} htmlFor="p-tz" hint={t("Menentukan batas hari pada laporan")} error={fieldErrors.timezoneOffsetMin}>
        <Select id="p-tz" value={v.timezoneOffsetMin} onChange={(e) => setV({ ...v, timezoneOffsetMin: Number(e.target.value) })}>
          {timezoneOptions.map((tz) => (
            <option key={tz.value} value={tz.value}>
              {tz.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t("Format tanggal (ekspor)")} htmlFor="p-df">
        <Select id="p-df" value={v.dateFormat} onChange={(e) => setV({ ...v, dateFormat: e.target.value })}>
          <option value="dd/MM/yyyy">31/12/2026</option>
          <option value="yyyy-MM-dd">2026-12-31</option>
          <option value="d MMM yyyy">{t("31 Des 2026")}</option>
        </Select>
      </Field>
      <Field label={t("Stok minimum default")} htmlFor="p-min" hint={t("Nilai awal untuk barang baru")} error={fieldErrors.defaultMinStock}>
        <NumberInput id="p-min" value={v.defaultMinStock} onChange={(n) => setV({ ...v, defaultMinStock: n })} />
      </Field>
      <Field label={t("Teks di bawah struk")} htmlFor="p-footer" className="sm:col-span-2" error={fieldErrors.receiptFooter}>
        <Input id="p-footer" value={v.receiptFooter} onChange={(e) => setV({ ...v, receiptFooter: e.target.value })} placeholder={t("Terima kasih atas kunjungan Anda")} />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" loading={pending} disabled={pending}>
          {t("Simpan preferensi")}</Button>
      </div>
    </form>
  );
}

type CashCat = { id: string; direction: "in" | "out"; name: string; systemKey: string | null; countsAsRevenue: boolean; isOperating: boolean };

export function CashCategoryManager({ categories }: { categories: CashCat[] }) {
  const { t } = useT();
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {(["in", "out"] as const).map((dir) => (
        <div key={dir}>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium">{dir === "in" ? t("Kategori pemasukan") : t("Kategori pengeluaran")}</p>
            <CashCategoryDialog direction={dir} />
          </div>
          <ul className="divide-y divide-border rounded-md border border-border">
            {categories
              .filter((c) => c.direction === dir)
              .map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate">{t(c.name)}</span>
                    <span className="mt-0.5 flex flex-wrap gap-1">
                      {c.systemKey && <Badge tone="primary">{t("Otomatis")}</Badge>}
                      {c.countsAsRevenue && <Badge tone="success">{t("Pendapatan")}</Badge>}
                      {c.isOperating && <Badge tone="warning">{t("Biaya operasional")}</Badge>}
                    </span>
                  </span>
                  {!c.systemKey && (
                    <span className="flex shrink-0 gap-1">
                      <CashCategoryDialog direction={dir} category={c} />
                      <ConfirmAction
                        trigger={<Trash2 />}
                        triggerProps={{ variant: "ghost", size: "icon-sm", "aria-label": t("Hapus {name}", { name: t(c.name) }) }}
                        title={t("Hapus kategori {name}?", { name: t(c.name) })}
                        description={t("Catatan lama tetap memakai nama kategori ini; hanya tidak bisa dipilih lagi.")}
                        confirmLabel={t("Hapus")}
                        action={() => deleteCashCategoryAction(c.id)}
                        success={t("Kategori dihapus")}
                      />
                    </span>
                  )}
                </li>
              ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function CashCategoryDialog({ direction, category }: { direction: "in" | "out"; category?: CashCat }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(category?.name ?? "");
  const [flag, setFlag] = useState(direction === "in" ? Boolean(category?.countsAsRevenue) : category ? category.isOperating : true);
  const { run, pending, fieldErrors } = useAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {category ? (
          <Button variant="ghost" size="icon-sm" aria-label={t("Edit {name}", { name: t(category.name) })}>
            <Pencil />
          </Button>
        ) : (
          <Button size="sm" variant="secondary">
            <Plus /> {" "}{t("Tambah")}</Button>
        )}
      </DialogTrigger>
      <DialogContent title={category ? t("Edit kategori") : direction === "in" ? t("Kategori pemasukan baru") : t("Kategori pengeluaran baru")}>
        <div className="space-y-4">
          <Field label={t("Nama")} htmlFor="cc-name" error={fieldErrors.name} required>
            <Input id="cc-name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </Field>
          {direction === "in" ? (
            <Checkbox
              checked={flag}
              onChange={(e) => setFlag(e.target.checked)}
              label={t("Dihitung sebagai pendapatan di laba bersih (mis. sewa etalase). Jangan centang untuk modal/pinjaman.")}
            />
          ) : (
            <Checkbox
              checked={flag}
              onChange={(e) => setFlag(e.target.checked)}
              label={t("Biaya operasional (mengurangi laba bersih). Jangan centang untuk prive atau cicilan pinjaman.")}
            />
          )}
          <DialogFooter>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t("Batal")}</Button>
            <Button
              loading={pending} disabled={pending || !name.trim()}
              onClick={() => {
                const input = { direction, name, countsAsRevenue: direction === "in" && flag, isOperating: direction === "out" && flag };
                run<unknown>(() => (category ? updateCashCategoryAction(category.id, input) : createCashCategoryAction(input)), {
                  success: t("Kategori disimpan"),
                  onSuccess: () => {
                    setOpen(false);
                    if (!category) setName("");
                  },
                });
              }}
            >
              {t("Simpan")}</Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AccountForm({ initial }: { initial: { name: string; email: string } }) {
  const { t } = useT();
  const [v, setV] = useState(initial);
  const { run, pending, fieldErrors } = useAction();
  return (
    <form
      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updateProfileAction(v), { success: t("Profil disimpan") });
      }}
    >
      <Field label={t("Nama")} htmlFor="a-name" error={fieldErrors.name}>
        <Input id="a-name" autoComplete="name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
      </Field>
      <Field label={t("Email")} htmlFor="a-email" error={fieldErrors.email}>
        <Input id="a-email" type="email" autoComplete="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" loading={pending} disabled={pending}>
          {t("Simpan profil")}</Button>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const { t } = useT();
  const blank = { currentPassword: "", newPassword: "", confirmPassword: "" };
  const [v, setV] = useState(blank);
  const { run, pending, fieldErrors } = useAction();
  return (
    <form
      className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => changePasswordAction(v), { success: t("Password diganti. Perangkat lain sudah dikeluarkan."), onSuccess: () => setV(blank) });
      }}
    >
      <Field label={t("Password lama")} htmlFor="pw-old" error={fieldErrors.currentPassword}>
        <Input id="pw-old" type="password" autoComplete="current-password" value={v.currentPassword} onChange={(e) => setV({ ...v, currentPassword: e.target.value })} />
      </Field>
      <Field label={t("Password baru")} htmlFor="pw-new" error={fieldErrors.newPassword} hint={t("Minimal 8 karakter")}>
        <Input id="pw-new" type="password" autoComplete="new-password" value={v.newPassword} onChange={(e) => setV({ ...v, newPassword: e.target.value })} />
      </Field>
      <Field label={t("Ulangi password baru")} htmlFor="pw-confirm" error={fieldErrors.confirmPassword}>
        <Input id="pw-confirm" type="password" autoComplete="new-password" value={v.confirmPassword} onChange={(e) => setV({ ...v, confirmPassword: e.target.value })} />
      </Field>
      <div className="sm:col-span-3">
        <Button type="submit" loading={pending} disabled={pending || !v.currentPassword || !v.newPassword}>
          {t("Ganti password")}</Button>
      </div>
    </form>
  );
}
