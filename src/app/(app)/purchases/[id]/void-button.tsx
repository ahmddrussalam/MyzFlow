"use client";

import { Ban } from "lucide-react";
import { ConfirmAction } from "@/components/forms";
import { voidPurchaseAction } from "@/server/actions/transactions";

export function VoidPurchaseButton({ id, number }: { id: string; number: string }) {
  return (
    <ConfirmAction
      trigger={
        <>
          <Ban /> Batalkan
        </>
      }
      triggerProps={{ variant: "danger-ghost" }}
      title={`Batalkan ${number}?`}
      description="Stok yang masuk dikurangi kembali dan uang yang tercatat dibatalkan. Ditolak bila barangnya sudah terjual atau utangnya sudah dicicil."
      confirmLabel="Batalkan pembelian"
      requireReason
      action={(reason) => voidPurchaseAction(id, { reason })}
      success="Pembelian dibatalkan"
    />
  );
}
