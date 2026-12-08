import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { debtStatusLabel, type DebtStatus } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { stockStatus, stockStatusLabel } from "@/lib/units";
import { buildQuery, cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
  back,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link
            href={back.href}
            className="no-print mb-2 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="size-4" /> {back.label}
          </Link>
        )}
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Money({ value, className, signed }: { value: number; className?: string; signed?: boolean }) {
  const text = formatRupiah(Math.abs(value));
  const sign = signed && value !== 0 ? (value > 0 ? "+" : "−") : value < 0 ? "−" : "";
  return <span className={cn("num whitespace-nowrap", className)}>{sign + text}</span>;
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "neutral",
  href,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  tone?: "neutral" | "primary" | "warning" | "danger" | "success";
  href?: string;
}) {
  const toneClass = {
    neutral: "bg-muted text-muted-foreground",
    primary: "bg-primary-soft text-primary-soft-foreground",
    warning: "bg-warning-soft text-warning",
    danger: "bg-danger-soft text-danger",
    success: "bg-success-soft text-success",
  }[tone];
  const body = (
    <Card className={cn("h-full p-4", href && "transition-[border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-pop")}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] text-muted-foreground">{label}</p>
        {Icon && (
          <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", toneClass)}>
            <Icon className="size-4" />
          </span>
        )}
      </div>
      <div className="mt-2 text-lg font-semibold tracking-tight num sm:text-xl">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </Card>
  );
  return href ? (
    <Link href={href} className="block h-full rounded-lg">
      {body}
    </Link>
  ) : (
    body
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-14 text-center", className)}>
      <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-5" />
      </span>
      <p className="mt-3 font-medium">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Pagination({
  page,
  pageCount,
  total,
  basePath,
  params,
}: {
  page: number;
  pageCount: number;
  total: number;
  basePath: string;
  params: Record<string, string | undefined>;
}) {
  if (pageCount <= 1) return <p className="px-4 py-3 text-xs text-muted-foreground sm:px-5">{total} data</p>;
  const link = (p: number) => basePath + buildQuery({ ...params, page: p > 1 ? p : undefined });
  return (
    <div className="no-print flex items-center justify-between gap-3 border-t border-border px-4 py-3 sm:px-5">
      <p className="text-xs text-muted-foreground">
        Halaman {page} dari {pageCount} · {total} data
      </p>
      <div className="flex gap-1.5">
        <PageLink href={link(page - 1)} disabled={page <= 1} label="Sebelumnya">
          <ChevronLeft className="size-4" />
        </PageLink>
        <PageLink href={link(page + 1)} disabled={page >= pageCount} label="Berikutnya">
          <ChevronRight className="size-4" />
        </PageLink>
      </div>
    </div>
  );
}

function PageLink({ href, disabled, label, children }: { href: string; disabled: boolean; label: string; children: ReactNode }) {
  const cls = "flex size-9 items-center justify-center rounded-md border border-border";
  return disabled ? (
    <span className={cn(cls, "opacity-40")} aria-disabled>
      {children}
    </span>
  ) : (
    <Link href={href} className={cn(cls, "hover:bg-muted")} aria-label={label}>
      {children}
    </Link>
  );
}

export function StockBadge({ stockQty, minStock }: { stockQty: number; minStock: number }) {
  const status = stockStatus(stockQty, minStock);
  const tone = status === "out" ? "danger" : status === "low" ? "warning" : "success";
  return <Badge tone={tone}>{stockStatusLabel[status]}</Badge>;
}

export function DebtBadge({ status, overdue }: { status: DebtStatus; overdue?: boolean }) {
  if (overdue) return <Badge tone="danger">Jatuh tempo</Badge>;
  const tone = status === "paid" ? "success" : status === "partial" ? "warning" : status === "void" ? "neutral" : "primary";
  return <Badge tone={tone}>{debtStatusLabel[status]}</Badge>;
}

/** A row in the mobile card list that replaces tables on small screens. */
export function ListRow({
  href,
  title,
  meta,
  right,
  rightMeta,
}: {
  href?: string;
  title: ReactNode;
  meta?: ReactNode;
  right?: ReactNode;
  rightMeta?: ReactNode;
}) {
  const content = (
    <div className="flex items-start justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <div className="truncate text-sm font-medium">{title}</div>
        {meta && <div className="mt-0.5 text-xs text-muted-foreground">{meta}</div>}
      </div>
      {(right || rightMeta) && (
        <div className="shrink-0 text-right">
          {right && <div className="text-sm font-medium num">{right}</div>}
          {rightMeta && <div className="mt-1">{rightMeta}</div>}
        </div>
      )}
    </div>
  );
  return (
    <li className="border-b border-border last:border-0">
      {href ? (
        <Link href={href} className="block active:bg-muted">
          {content}
        </Link>
      ) : (
        content
      )}
    </li>
  );
}
