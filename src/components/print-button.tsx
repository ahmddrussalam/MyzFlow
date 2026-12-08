"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";

export function PrintButton({ label }: { label?: React.ReactNode }) {
  const { t } = useT();
  return (
    <Button variant="secondary" onClick={() => window.print()}>
      <Printer /> {label ?? t("Cetak / PDF")}
    </Button>
  );
}
