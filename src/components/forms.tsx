"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import { Search } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form-controls";
import type { ActionResult } from "@/server/errors";
import { startNavProgress } from "@/components/nav-progress";
import { formatNumber } from "@/lib/money";
import { cn } from "@/lib/utils";

/**
 * Runs a server action with pending state, field errors and toasts.
 * Returns the data on success, undefined on failure.
 */
export function useAction() {
  const [pending, startTransition] = useTransition();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function run<T>(
    action: () => Promise<ActionResult<T>>,
    opts: { success?: string; onSuccess?: (data: T) => void; onError?: (code: string | undefined) => void } = {},
  ) {
    startTransition(async () => {
      let result: ActionResult<T>;
      try {
        result = await action();
      } catch (err) {
        // redirect() inside an action surfaces as a thrown navigation signal.
        if (err && typeof err === "object" && "digest" in err) throw err;
        toast.error("Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.");
        return;
      }
      if (!result) return;
      if (result.ok) {
        setFieldErrors({});
        if (opts.success) toast.success(opts.success);
        opts.onSuccess?.(result.data);
      } else {
        setFieldErrors(result.fieldErrors ?? {});
        toast.error(result.error);
        opts.onError?.(result.code);
      }
    });
  }

  return { run, pending, fieldErrors, setFieldErrors };
}

/** Integer rupiah input with live thousand separators; keeps a number value. */
export function MoneyInput({
  value,
  onChange,
  className,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & {
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">Rp</span>
      <Input
        inputMode="numeric"
        autoComplete="off"
        className={cn("pl-9 num", className)}
        value={value ? formatNumber(value) : ""}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 13);
          onChange(digits ? Number(digits) : 0);
        }}
        placeholder="0"
        {...props}
      />
    </div>
  );
}

/** Whole-number input that never yields NaN. */
export function NumberInput({
  value,
  onChange,
  className,
  ...props
}: Omit<ComponentProps<"input">, "value" | "onChange" | "type"> & { value: number; onChange: (v: number) => void }) {
  return (
    <Input
      inputMode="numeric"
      autoComplete="off"
      className={cn("num", className)}
      value={Number.isFinite(value) ? String(value) : ""}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "").slice(0, 9);
        onChange(digits ? Number(digits) : 0);
      }}
      {...props}
    />
  );
}

/**
 * A button that asks for confirmation (optionally a reason) before running a
 * destructive server action.
 */
export function ConfirmAction({
  trigger,
  title,
  description,
  confirmLabel = "Ya, lanjutkan",
  tone = "danger",
  requireReason,
  action,
  success,
  onDone,
  triggerProps,
}: {
  trigger: ReactNode;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  tone?: "danger" | "primary";
  requireReason?: boolean;
  action: (reason: string) => Promise<ActionResult<unknown>>;
  success?: string;
  onDone?: () => void;
  triggerProps?: ButtonProps;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { run, pending, fieldErrors } = useAction();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" {...triggerProps}>
          {trigger}
        </Button>
      </DialogTrigger>
      <DialogContent title={title} description={description}>
        {requireReason && (
          <Field label="Alasan" htmlFor="confirm-reason" error={fieldErrors.reason} required>
            <Textarea
              id="confirm-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Contoh: salah input jumlah"
              autoFocus
            />
          </Field>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
            Batal
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            loading={pending} disabled={pending || (requireReason && reason.trim().length < 3)}
            onClick={() =>
              run(() => action(reason), {
                success,
                onSuccess: () => {
                  setOpen(false);
                  setReason("");
                  onDone?.();
                },
              })
            }
          >
            {pending ? "Memproses…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Filter bar backed by the URL (?q=…&status=…), so filters survive reloads
 * and can be shared. Selects apply instantly; the search box on Enter.
 */
export function FilterBar({ children, searchPlaceholder, className }: { children?: ReactNode; searchPlaceholder?: string; className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();

  function apply(form: HTMLFormElement) {
    const data = new FormData(form);
    const q = new URLSearchParams();
    for (const [k, v] of data.entries()) if (typeof v === "string" && v.trim()) q.set(k, v.trim());
    const next = `${pathname}${q.size ? `?${q}` : ""}`;
    if (next !== `${pathname}${sp.size ? `?${sp}` : ""}`) startNavProgress();
    router.replace(next, { scroll: false });
  }

  return (
    <form
      className={cn("flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center", className)}
      onSubmit={(e) => {
        e.preventDefault();
        apply(e.currentTarget);
      }}
      onChange={(e) => {
        const target = e.target as HTMLElement;
        if (target.tagName === "SELECT" || (target as HTMLInputElement).type === "date") apply(e.currentTarget);
      }}
    >
      {searchPlaceholder !== undefined && (
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input name="q" defaultValue={sp.get("q") ?? ""} placeholder={searchPlaceholder} className="pl-9" type="search" enterKeyHint="search" />
        </div>
      )}
      {children}
    </form>
  );
}
