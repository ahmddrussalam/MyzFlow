"use client";

import { Ban } from "lucide-react";
import { ConfirmAction } from "@/components/forms";
import { voidPurchaseAction } from "@/server/actions/transactions";

import { useT } from "@/i18n/client";
export function VoidPurchaseButton({ id, number }: { id: string; number: string }) {
  const { t } = useT();
  return (
    <ConfirmAction
      trigger={
        <>
          <Ban /> {" "}{t("Batalkan")}</>
      }
      triggerProps={{ variant: "danger-ghost" }}
      title={t("Batalkan {number}?", { number })}
      description={t("Stok yang masuk dikurangi kembali dan uang yang tercatat dibatalkan. Ditolak bila barangnya sudah terjual atau utangnya sudah dicicil.")}
      confirmLabel={t("Batalkan pembelian")}
      requireReason
      action={(reason) => voidPurchaseAction(id, { reason })}
      success={t("Pembelian dibatalkan")}
    />
  );
}
