import type { Metadata } from "next";
import { Trash2 } from "lucide-react";
import { FilterBar } from "@/components/forms";
import { EmptyState, PageHeader } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/form-controls";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime } from "@/lib/dates";
import { readParams, type SearchParams } from "@/lib/utils";
import { requireAuth } from "@/server/auth/session";
import { listTrash, trashTypeLabel, trashTypes, type TrashType } from "@/server/services/trash";
import { TrashActions } from "./trash-actions";

export const metadata: Metadata = { title: "Sampah" };

export default async function TrashPage({ searchParams }: { searchParams: SearchParams }) {
  const auth = await requireAuth();
  const params = await readParams(searchParams);
  const type = trashTypes.includes(params.type as TrashType) ? (params.type as TrashType) : undefined;
  const items = await listTrash(auth.ctx, type);
  const offset = auth.settings.timezoneOffsetMin;

  return (
    <>
      <PageHeader
        title="Sampah"
        description="Data yang dihapus disimpan di sini dan bisa dipulihkan. Penjualan & pembelian tidak dihapus, melainkan dibatalkan agar jejaknya tetap ada."
      />
      <Card>
        <div className="border-b border-border p-3 sm:p-4">
          <FilterBar>
            <div className="sm:w-52">
              <Select name="type" defaultValue={type ?? ""} aria-label="Jenis data">
                <option value="">Semua jenis</option>
                {trashTypes.map((t) => (
                  <option key={t} value={t}>
                    {trashTypeLabel[t]}
                  </option>
                ))}
              </Select>
            </div>
          </FilterBar>
        </div>
        {items.length === 0 ? (
          <EmptyState icon={Trash2} title="Sampah kosong" description="Tidak ada data yang dihapus." />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <THead>
                  <tr>
                    <TH>Data</TH>
                    <TH>Jenis</TH>
                    <TH>Dihapus</TH>
                    <TH>Oleh</TH>
                    <TH className="text-right">Aksi</TH>
                  </tr>
                </THead>
                <TBody>
                  {items.map((i) => (
                    <TR key={i.type + i.id}>
                      <TD>
                        <div className="font-medium">{i.label}</div>
                        {i.detail && <div className="text-xs text-muted-foreground">{i.detail}</div>}
                      </TD>
                      <TD>
                        <Badge>{trashTypeLabel[i.type]}</Badge>
                      </TD>
                      <TD className="whitespace-nowrap text-muted-foreground">{formatDateTime(i.deletedAt, offset)}</TD>
                      <TD className="text-muted-foreground">{i.deletedBy ?? "—"}</TD>
                      <TD>
                        <TrashActions type={i.type} id={i.id} label={i.label} />
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
            <ul className="md:hidden">
              {items.map((i) => (
                <li key={i.type + i.id} className="border-b border-border px-4 py-3 last:border-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{i.label}</p>
                      <p className="text-xs text-muted-foreground">
                        {trashTypeLabel[i.type]} · {formatDateTime(i.deletedAt, offset)}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2">
                    <TrashActions type={i.type} id={i.id} label={i.label} />
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </>
  );
}
