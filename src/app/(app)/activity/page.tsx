import type { Metadata } from "next";
import { Activity } from "lucide-react";
import { FilterBar } from "@/components/forms";
import { EmptyState, PageHeader, Pagination } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/form-controls";
import { formatDateTime } from "@/lib/dates";
import { activityEntityOptionsFor, activityLabel } from "@/lib/labels";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { listActivity } from "@/server/services/settings";

import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("Riwayat Aktivitas") };
}

function fmt(v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  if (Array.isArray(v)) return v.map(fmt).join(", ");
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/** Field names stored in the audit log → label in the UI language. */
const fieldLabels: Record<string, string> = {
  amount: "Nominal", note: "Catatan", stockQty: "Stok", name: "Nama", method: "Metode", description: "Keterangan",
  total: "Total", status: "Status", remaining: "Sisa", number: "Nomor", dueDate: "Jatuh tempo", supplier: "Supplier",
  reason: "Alasan", phone: "No. HP", items: "Barang", isOperating: "Biaya operasional", countsAsRevenue: "Dihitung pendapatan",
  category: "Kategori", categoryId: "Kategori", email: "Email", address: "Alamat", sellPrice: "Harga jual", buyPrice: "Harga beli",
  baseUnit: "Satuan dasar", minStock: "Stok minimum", sku: "Kode", units: "Satuan", paid: "Dibayar", discount: "Diskon",
  occurredAt: "Waktu", currency: "Mata uang", timezoneOffsetMin: "Zona waktu", dateFormat: "Format tanggal",
  defaultMinStock: "Stok minimum default", receiptFooter: "Catatan struk", direction: "Arah", contactId: "Kontak",
};

/** Enum values stored in the audit log → label in the UI language. */
const valueLabels: Record<string, string> = {
  completed: "Selesai", voided: "Dibatalkan", open: "Belum lunas", paid: "Lunas", cash: "Tunai", qris: "QRIS",
  transfer: "Transfer", true: "Ya", false: "Tidak", in: "Masuk", out: "Keluar",
};

/** Shows only the fields that actually changed between before and after. */
function Diff({ before, after, t }: { before: unknown; after: unknown; t: (s: string) => string }) {
  const show = (v: unknown) => {
    const text = fmt(v);
    return valueLabels[text] ? t(valueLabels[text]) : t(text);
  };
  const b = (before ?? {}) as Record<string, unknown>;
  const a = (after ?? {}) as Record<string, unknown>;
  const keys = [...new Set([...Object.keys(b), ...Object.keys(a)])].filter((k) => fmt(b[k]) !== fmt(a[k]));
  if (!keys.length) return null;
  return (
    <dl className="mt-2 grid gap-1 rounded-md bg-muted px-3 py-2 text-xs">
      {keys.slice(0, 8).map((k) => (
        <div key={k} className="grid grid-cols-[110px_1fr] gap-2">
          <dt className="truncate text-muted-foreground">{fieldLabels[k] ? t(fieldLabels[k]) : k}</dt>
          <dd className="min-w-0 break-words">
            {k in b && <span className="text-danger line-through decoration-1">{show(b[k])}</span>}
            {k in b && k in a && " → "}
            {k in a && <span className="text-success">{show(a[k])}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export default async function ActivityPage({ searchParams }: { searchParams: SearchParams }) {
  const t = await getT();
  const auth = await requireAuth();
  const params = await readParams(searchParams);
  const data = await listActivity(auth.ctx, params);
  const offset = auth.settings.timezoneOffsetMin;
  return (
    <>
      <PageHeader title={<T>{"Riwayat Aktivitas"}</T>} description={<T>{"Jejak audit setiap perubahan data: siapa, kapan, dan nilai sebelum/sesudah."}</T>} />
      <Card>
        <div className="border-b border-border p-3 sm:p-4">
          <FilterBar>
            <div className="sm:w-52">
              <Select name="entityType" defaultValue={params.entityType ?? ""} aria-label={t("Jenis data")}>
                <option value="">{t("Semua aktivitas")}</option>
                {activityEntityOptionsFor(auth.locale).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </div>
          </FilterBar>
        </div>
        {data.rows.length === 0 ? (
          <EmptyState icon={Activity} title={<T>{"Belum ada aktivitas"}</T>} />
        ) : (
          <ol className="divide-y divide-border">
            {data.rows.map((a) => (
              <li key={a.id} className="flex gap-3 px-4 py-3 sm:px-5">
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                    <p className="text-sm">
                      <span className="font-medium">{activityLabel(a.action, auth.locale)}</span>
                      {a.entityLabel && <span className="text-muted-foreground"> · {t(a.entityLabel)}</span>}
                    </p>
                    <p className="shrink-0 text-xs text-muted-foreground">
                      {a.userName ?? <T>{"Sistem"}</T>} · {formatDateTime(a.createdAt, offset, auth.locale)}
                    </p>
                  </div>
                  <Diff before={a.before} after={a.after} t={t} />
                </div>
              </li>
            ))}
          </ol>
        )}
        <Pagination page={data.page} pageCount={data.pageCount} total={data.total} basePath="/activity" params={params} />
      </Card>
    </>
  );
}
