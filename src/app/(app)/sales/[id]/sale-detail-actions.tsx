"use client";

import { useState } from "react";
import { Ban } from "lucide-react";
import { ConfirmAction, useAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form-controls";
import { updateSaleNoteAction, voidSaleAction } from "@/server/actions/transactions";

import { useT } from "@/i18n/client";
export function VoidSaleButton({ id, number }: { id: string; number: string }) {
  const { t } = useT();
  return (
    <ConfirmAction
      trigger={
        <>
          <Ban /> {" "}{t("Batalkan")}</>
      }
      triggerProps={{ variant: "danger-ghost" }}
      title={t("Batalkan {number}?", { number })}
      description={t("Stok barang dikembalikan, uang yang tercatat dan piutangnya ikut dibatalkan. Transaksi tetap tersimpan dengan status Dibatalkan.")}
      confirmLabel={t("Batalkan transaksi")}
      requireReason
      action={(reason) => voidSaleAction(id, { reason })}
      success={t("Transaksi dibatalkan")}
    />
  );
}

export function SaleNote({ id, note, disabled }: { id: string; note: string; disabled?: boolean }) {
  const { t } = useT();
  const [value, setValue] = useState(note);
  const { run, pending } = useAction();
  return (
    <div className="space-y-2">
      <Textarea value={value} onChange={(e) => setValue(e.target.value)} rows={3} disabled={disabled} placeholder={t("Tidak ada catatan")} aria-label={t("Catatan transaksi")} />
      {value !== note && (
        <Button size="sm" loading={pending} disabled={pending} onClick={() => run(() => updateSaleNoteAction(id, { note: value || null }), { success: t("Catatan disimpan") })}>
          {t("Simpan catatan")}</Button>
      )}
    </div>
  );
}
