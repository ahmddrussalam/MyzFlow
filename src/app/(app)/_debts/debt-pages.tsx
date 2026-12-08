import Link from "next/link";
import { notFound } from "next/navigation";
import { HandCoins, Users } from "lucide-react";
import { FilterBar } from "@/components/forms";
import { DebtBadge, EmptyState, ListRow, Money, PageHeader, Pagination } from "@/components/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/form-controls";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { formatDateTime, formatLocalDate, maxLocalDateTimeInput } from "@/lib/dates";
import { paymentMethodLabel, type PaymentMethod } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { AuthContext } from "@/server/auth/session";
import { listContactOptions, listContacts } from "@/server/services/contacts";
import { getDebt, listDebts, type DebtKind } from "@/server/services/debts";
import {
  ContactDialog,
  DeleteContactButton,
  EditDebtDialog,
  NewDebtDialog,
  PayDebtDialog,
  VoidDebtButton,
  VoidPaymentButton,
} from "./debt-dialogs";

import { T } from "@/i18n/client";
import { getT } from "@/i18n/server";
const copy = {
  receivable: {
    title: "Piutang",
    desc: "Bon pelanggan yang belum dibayar. Bon dari penjualan tercatat otomatis.",
    base: "/receivables",
    contacts: "/receivables/customers",
    contactTab: "Pelanggan",
    contactCol: "Pelanggan",
    listTab: "Daftar piutang",
    search: "Cari pelanggan…",
    empty: "Tidak ada piutang",
    contactsEmpty: "Belum ada pelanggan",
    docBase: "/sales",
  },
  payable: {
    title: "Utang",
    desc: "Tagihan supplier yang belum dibayar. Utang dari pembelian tercatat otomatis.",
    base: "/payables",
    contacts: "/payables/suppliers",
    contactTab: "Supplier",
    contactCol: "Supplier",
    listTab: "Daftar utang",
    search: "Cari supplier…",
    empty: "Tidak ada utang",
    contactsEmpty: "Belum ada supplier",
    docBase: "/purchases",
  },
} as const;

async function Tabs({ kind, active }: { kind: DebtKind; active: "list" | "contacts" }) {
  const t = await getT();
  const c = copy[kind];
  const tab = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={cn("-mb-px border-b-2 px-1 pb-2.5 text-sm", on ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
    >
      {label}
    </Link>
  );
  return (
    <div className="mb-4 flex gap-5 border-b border-border">
      {tab(c.base, t(c.listTab), active === "list")}
      {tab(c.contacts, t(c.contactTab), active === "contacts")}
    </div>
  );
}

export async function DebtListPage({ auth, kind, params }: { auth: AuthContext; kind: DebtKind; params: Record<string, string | undefined> }) {
  const t = await getT();
  const c = copy[kind];
  const [data, contacts] = await Promise.all([
    listDebts(auth.ctx, kind, params as Parameters<typeof listDebts>[2]),
    listContactOptions(auth.ctx, kind === "receivable" ? "customer" : "supplier"),
  ]);
  const offset = auth.settings.timezoneOffsetMin;
  return (
    <>
      <PageHeader title={t(c.title)} description={t(c.desc)} actions={<NewDebtDialog kind={kind} contacts={contacts} />} />
      <Tabs kind={kind} active="list" />
      <Card data-tour="debts">
        <div className="border-b border-border p-3 sm:p-4">
          <FilterBar searchPlaceholder={t(c.search)}>
            <div className="sm:w-44">
              <Select name="status" defaultValue={params.status ?? ""} aria-label={t("Status")}>
                <option value="">{t("Belum lunas")}</option>
                <option value="overdue">{t("Lewat jatuh tempo")}</option>
                <option value="paid">{t("Lunas")}</option>
                <option value="all">{t("Semua")}</option>
              </Select>
            </div>
          </FilterBar>
        </div>
        <div className="flex items-center justify-between border-b border-border px-4 py-2.5 text-sm sm:px-5">
          <span className="text-muted-foreground">{t("{n} catatan", { n: data.total })}</span>
          <span>
            <T>{"Sisa"}</T>{" "}<Money value={data.remaining} className="font-semibold" />
          </span>
        </div>
        {data.rows.length === 0 ? (
          <EmptyState icon={HandCoins} title={t(c.empty)} description={<T>{"Tidak ada catatan yang cocok dengan filter ini."}</T>} />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <THead>
                  <tr>
                    <TH>{t(c.contactCol)}</TH>
                    <TH><T>{"Tanggal"}</T></TH>
                    <TH><T>{"Jatuh tempo"}</T></TH>
                    <TH className="text-right"><T>{"Jumlah"}</T></TH>
                    <TH className="text-right"><T>{"Dibayar"}</T></TH>
                    <TH className="text-right"><T>{"Sisa"}</T></TH>
                    <TH><T>{"Status"}</T></TH>
                  </tr>
                </THead>
                <TBody>
                  {data.rows.map((d) => (
                    <TR key={d.id}>
                      <TD>
                        <Link href={`${c.base}/${d.id}`} className="font-medium hover:underline">
                          {d.contactName}
                        </Link>
                        <div className="text-xs text-muted-foreground">{d.docNumber ?? (d.note ? t(d.note) : t("Dicatat manual"))}</div>
                      </TD>
                      <TD className="whitespace-nowrap text-muted-foreground">{formatDateTime(d.occurredAt, offset, auth.locale)}</TD>
                      <TD className={cn("whitespace-nowrap", d.overdue && "font-medium text-danger")}>{d.dueDate ? formatLocalDate(d.dueDate, auth.locale) : "—"}</TD>
                      <TD className="text-right">
                        <Money value={d.amount} />
                      </TD>
                      <TD className="text-right text-muted-foreground">
                        <Money value={d.paid} />
                      </TD>
                      <TD className="text-right font-medium">
                        <Money value={d.remaining} />
                      </TD>
                      <TD>
                        <DebtBadge status={d.status} overdue={d.overdue} />
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
            <ul className="md:hidden">
              {data.rows.map((d) => (
                <ListRow
                  key={d.id}
                  href={`${c.base}/${d.id}`}
                  title={d.contactName}
                  meta={d.dueDate ? t("Jatuh tempo {date}", { date: formatLocalDate(d.dueDate, auth.locale) }) : formatDateTime(d.occurredAt, offset, auth.locale)}
                  right={<Money value={d.remaining} />}
                  rightMeta={<DebtBadge status={d.status} overdue={d.overdue} />}
                />
              ))}
            </ul>
          </>
        )}
        <Pagination page={data.page} pageCount={data.pageCount} total={data.total} basePath={c.base} params={params} />
      </Card>
    </>
  );
}

export async function DebtDetailPage({ auth, kind, id }: { auth: AuthContext; kind: DebtKind; id: string }) {
  const t = await getT();
  const c = copy[kind];
  const debt = await getDebt(auth.ctx, kind, id).catch(() => undefined);
  if (!debt) notFound();
  const offset = auth.settings.timezoneOffsetMin;
  const open = debt.status !== "void" && debt.remaining > 0;
  const pct = debt.amount ? Math.round((debt.paid / debt.amount) * 100) : 0;
  return (
    <>
      <PageHeader
        back={{ href: c.base, label: t(c.title) }}
        title={
          <span className="flex flex-wrap items-center gap-2">
            {t(c.title)} · {debt.contactName}
            <DebtBadge status={debt.status} overdue={debt.overdue} />
          </span>
        }
        description={
          <>
            {formatDateTime(debt.occurredAt, offset, auth.locale)}
            {debt.docId && (
              <>
                {" · "}{t("dari")}{" "}
                <Link href={`${c.docBase}/${debt.docId}`} className="text-primary hover:underline">
                  {debt.docNumber}
                </Link>
              </>
            )}
          </>
        }
        actions={
          debt.status !== "void" && (
            <>
              {open && <PayDebtDialog kind={kind} id={id} remaining={debt.remaining} nowLocal={maxLocalDateTimeInput(offset)} />}
              <EditDebtDialog kind={kind} id={id} dueDate={debt.dueDate ?? ""} note={debt.note ?? ""} />
              {!debt.docId && <VoidDebtButton kind={kind} id={id} />}
            </>
          )
        }
      />
      {debt.status === "void" && (
        <div className="mb-4 rounded-lg border border-border bg-muted px-4 py-3 text-sm">
          <T>{"Dibatalkan —"}</T>{" "}<i>{debt.voidReason}</i>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
        <Card>
          <CardBody>
            <p className="text-[13px] text-muted-foreground"><T>{"Sisa"}</T></p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">
              <Money value={debt.remaining} />
            </p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t("Persentase terbayar")}>
              <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{pct}<T>{"% terbayar"}</T></p>
            <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground"><T>{"Jumlah awal"}</T></dt>
                <dd>
                  <Money value={debt.amount} />
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground"><T>{"Sudah dibayar"}</T></dt>
                <dd>
                  <Money value={debt.paid} />
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground"><T>{"Jatuh tempo"}</T></dt>
                <dd className={cn(debt.overdue && "font-medium text-danger")}>{debt.dueDate ? formatLocalDate(debt.dueDate, auth.locale) : "—"}</dd>
              </div>
              {debt.contactPhone && (
                <div className="flex justify-between">
                  <dt className="text-muted-foreground"><T>{"Telepon"}</T></dt>
                  <dd>
                    <a href={`tel:${debt.contactPhone}`} className="text-primary hover:underline">
                      {debt.contactPhone}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
            {debt.note && <p className="mt-4 border-t border-border pt-4 text-sm text-muted-foreground">{t(debt.note)}</p>}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title={<T>{"Riwayat pembayaran"}</T>} />
          <div className="mt-3">
            {debt.payments.length === 0 ? (
              <EmptyState icon={HandCoins} title={<T>{"Belum ada pembayaran"}</T>} />
            ) : (
              <Table>
                <THead>
                  <tr>
                    <TH><T>{"Waktu"}</T></TH>
                    <TH><T>{"Metode"}</T></TH>
                    <TH className="text-right"><T>{"Jumlah"}</T></TH>
                    <TH><T>{"Oleh"}</T></TH>
                    <TH className="w-12" />
                  </tr>
                </THead>
                <TBody>
                  {debt.payments.map((p) => (
                    <TR key={p.id} className={p.voidedAt ? "opacity-60" : ""}>
                      <TD className="whitespace-nowrap">
                        {formatDateTime(p.occurredAt, offset, auth.locale)}
                        {p.voidedAt && <div className="text-xs text-muted-foreground"><T>{"Dibatalkan:"}</T>{" "}{p.voidReason}</div>}
                        {p.note && !p.voidedAt && <div className="text-xs text-muted-foreground">{t(p.note)}</div>}
                      </TD>
                      <TD>{t(paymentMethodLabel[p.method as PaymentMethod])}</TD>
                      <TD className={cn("text-right font-medium", p.voidedAt && "line-through")}>
                        <Money value={p.amount} />
                      </TD>
                      <TD className="text-muted-foreground">{p.userName ?? "—"}</TD>
                      <TD>{!p.voidedAt && debt.status !== "void" && <VoidPaymentButton kind={kind} paymentId={p.id} />}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}

export async function ContactsPage({ auth, kind, params }: { auth: AuthContext; kind: DebtKind; params: Record<string, string | undefined> }) {
  const t = await getT();
  const c = copy[kind];
  const contacts = await listContacts(auth.ctx, kind === "receivable" ? "customer" : "supplier", params.q);
  return (
    <>
      <PageHeader title={t(c.title)} description={t(c.desc)} actions={<ContactDialog kind={kind} />} />
      <Tabs kind={kind} active="contacts" />
      <Card>
        <div className="border-b border-border p-3 sm:p-4">
          <FilterBar searchPlaceholder={t(c.search)} />
        </div>
        {contacts.length === 0 ? (
          <EmptyState icon={Users} title={t(c.contactsEmpty)} />
        ) : (
          <ul>
            {contacts.map((ct) => (
              <li key={ct.id} className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 last:border-0 sm:px-5">
                <div className="min-w-0">
                  <Link href={`${c.base}?q=${encodeURIComponent(ct.name)}&status=all`} className="font-medium hover:underline">
                    {ct.name}
                  </Link>
                  <p className="truncate text-xs text-muted-foreground">{[ct.phone, ct.note].filter(Boolean).join(" · ") || "—"}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {ct.outstanding > 0 && (
                    <span className="text-right text-sm">
                      <span className="block text-xs text-muted-foreground"><T>{"Belum lunas"}</T></span>
                      <Money value={ct.outstanding} className="font-medium" />
                    </span>
                  )}
                  <ContactDialog kind={kind} contact={ct} />
                  <DeleteContactButton kind={kind} id={ct.id} name={ct.name} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
