"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatCompactMoney, formatMoney } from "@/lib/money";
import { useCurrency } from "@/components/currency";

import { useT } from "@/i18n/client";
export interface SeriesPoint {
  bucket: string;
  sales: number;
  transactions: number;
  cashIn: number;
  cashOut: number;
}

const monthShort = {
  id: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

/** "2026-12-08" → "8 Des" / "8 Dec", "2026-12" → "Des" / "Dec". */
function bucketLabel(b: string, locale: "id" | "en" = "id") {
  const [, m, d] = b.split("-").map(Number);
  const months = monthShort[locale];
  return d ? `${d} ${months[m - 1]}` : months[m - 1];
}

const axis = { fontSize: 11, fill: "var(--muted-foreground)" };

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}) {
  const { locale } = useT();
  const currency = useCurrency();
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-xs shadow-pop">
      <p className="mb-1 font-medium">{label ? bucketLabel(label, locale) : ""}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 num">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          <span className="text-muted-foreground">{p.name}</span>
          <span className="ml-auto pl-3 font-medium">{formatMoney(p.value, currency)}</span>
        </p>
      ))}
    </div>
  );
}

export function CashFlowChart({ data, height = 260 }: { data: SeriesPoint[]; height?: number }) {
  const { t, locale } = useT();
  const currency = useCurrency();
  return (
    <div style={{ height }} className="w-full" role="img" aria-label={t("Grafik pemasukan dan pengeluaran kas")}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={2}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="bucket" tickFormatter={(b: string) => bucketLabel(b, locale)} tick={axis} tickLine={false} axisLine={false} minTickGap={16} />
          <YAxis tickFormatter={(v: number) => formatCompactMoney(v, currency)} tick={axis} tickLine={false} axisLine={false} width={52} />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--muted)" }} />
          <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
          <Bar dataKey="cashIn" name={t("Pemasukan")} fill="var(--chart-1)" radius={[3, 3, 0, 0]} maxBarSize={28} />
          <Bar dataKey="cashOut" name={t("Pengeluaran")} fill="var(--chart-2)" radius={[3, 3, 0, 0]} maxBarSize={28} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SalesChart({ data, height = 260 }: { data: SeriesPoint[]; height?: number }) {
  const { t, locale } = useT();
  const currency = useCurrency();
  return (
    <div style={{ height }} className="w-full" role="img" aria-label={t("Grafik penjualan")}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="bucket" tickFormatter={(b: string) => bucketLabel(b, locale)} tick={axis} tickLine={false} axisLine={false} minTickGap={16} />
          <YAxis tickFormatter={(v: number) => formatCompactMoney(v, currency)} tick={axis} tickLine={false} axisLine={false} width={52} />
          <Tooltip content={<ChartTooltip />} />
          <Line
            type="monotone"
            dataKey="sales"
            name={t("Penjualan")}
            stroke="var(--chart-1)"
            strokeWidth={2}
            dot={data.length <= 12 ? { r: 3, fill: "var(--chart-1)" } : false}
            activeDot={{ r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
