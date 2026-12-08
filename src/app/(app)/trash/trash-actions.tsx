"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { ConfirmAction, useAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { purgeTrashAction, restoreTrashAction } from "@/server/actions/transactions";

import { useT } from "@/i18n/client";
export function TrashActions({ type, id, label }: { type: string; id: string; label: string }) {
  const { t } = useT();
  const { run, pending } = useAction();
  return (
    <div className="flex gap-2 md:justify-end">
      <Button size="sm" variant="secondary" loading={pending} disabled={pending} onClick={() => run(() => restoreTrashAction({ type, id }), { success: t("{name} dipulihkan", { name: t(label) }) })}>
        <RotateCcw /> {" "}{t("Pulihkan")}</Button>
      <ConfirmAction
        trigger={
          <>
            <Trash2 /> {" "}{t("Hapus permanen")}</>
        }
        triggerProps={{ size: "sm", variant: "danger-ghost" }}
        title={t("Hapus permanen \"{name}\"?", { name: label })}
        description={t("Data akan hilang selamanya dan tidak bisa dipulihkan. Data yang masih dipakai di riwayat transaksi tidak akan dihapus.")}
        confirmLabel={t("Hapus permanen")}
        action={() => purgeTrashAction({ type, id })}
        success={t("Dihapus permanen")}
      />
    </div>
  );
}
