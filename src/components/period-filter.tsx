"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form-controls";
import { startNavProgress } from "@/components/nav-progress";

import { useT } from "@/i18n/client";
const presets = [
  { value: "today", label: "Hari ini" },
  { value: "week", label: "Minggu ini" },
  { value: "month", label: "Bulan ini" },
  { value: "year", label: "Tahun ini" },
  { value: "custom", label: "Rentang tanggal…" },
];

export function PeriodFilter({ defaultPreset, fromDate, toDate }: { defaultPreset: string; fromDate: string; toDate: string }) {
  const { t } = useT();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const current = sp.get("period") ?? defaultPreset;
  const [from, setFrom] = useState(sp.get("from") ?? fromDate);
  const [to, setTo] = useState(sp.get("to") ?? toDate);
  const [custom, setCustom] = useState(current === "custom");

  function go(params: Record<string, string>) {
    const q = new URLSearchParams(params);
    startNavProgress();
    router.replace(`${pathname}?${q}`, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="sm:w-44">
        <Select
          aria-label={t("Periode")}
          value={custom ? "custom" : current}
          onChange={(e) => {
            if (e.target.value === "custom") setCustom(true);
            else {
              setCustom(false);
              go({ period: e.target.value });
            }
          }}
        >
          {presets.map((p) => (
            <option key={p.value} value={p.value}>
              {t(p.label)}
            </option>
          ))}
        </Select>
      </div>
      {custom && (
        <div className="flex items-center gap-2">
          <Input type="date" aria-label={t("Dari tanggal")} value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="sm:w-40" />
          <span className="text-muted-foreground">–</span>
          <Input type="date" aria-label={t("Sampai tanggal")} value={to} min={from} onChange={(e) => setTo(e.target.value)} className="sm:w-40" />
          <Button size="md" onClick={() => go({ period: "custom", from, to })} disabled={!from || !to}>
            {t("Terapkan")}</Button>
        </div>
      )}
    </div>
  );
}
