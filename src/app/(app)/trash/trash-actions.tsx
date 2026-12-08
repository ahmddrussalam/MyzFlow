"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { ConfirmAction, useAction } from "@/components/forms";
import { Button } from "@/components/ui/button";
import { purgeTrashAction, restoreTrashAction } from "@/server/actions/transactions";

export function TrashActions({ type, id, label }: { type: string; id: string; label: string }) {
  const { run, pending } = useAction();
  return (
    <div className="flex gap-2 md:justify-end">
      <Button size="sm" variant="secondary" loading={pending} disabled={pending} onClick={() => run(() => restoreTrashAction({ type, id }), { success: `${label} dipulihkan` })}>
        <RotateCcw /> Pulihkan
      </Button>
      <ConfirmAction
        trigger={
          <>
            <Trash2 /> Hapus permanen
          </>
        }
        triggerProps={{ size: "sm", variant: "danger-ghost" }}
        title={`Hapus permanen "${label}"?`}
        description="Data akan hilang selamanya dan tidak bisa dipulihkan. Data yang masih dipakai di riwayat transaksi tidak akan dihapus."
        confirmLabel="Hapus permanen"
        action={() => purgeTrashAction({ type, id })}
        success="Dihapus permanen"
      />
    </div>
  );
}
