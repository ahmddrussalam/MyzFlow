import { cn } from "@/lib/utils";

import { T } from "@/i18n/client";
/**
 * MyzFlow mark: a single continuous stroke that rises and falls like a cash
 * flow line, closed in a rounded square. Works at 16px and in one colour.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8 shrink-0", className)} aria-hidden="true">
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <path
        d="M7 21.5V12.5l5.5 6 3.5-4 3.5 4 5.5-6v9"
        fill="none"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-primary-foreground"
      />
    </svg>
  );
}

export function Logo({ className, collapsed }: { className?: string; collapsed?: boolean }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <LogoMark />
      {!collapsed && (
        <span className="leading-none">
          <span className="block text-[15px] font-semibold tracking-tight">MyzFlow</span>
          <span className="mt-0.5 block text-[11px] text-muted-foreground"><T>{"Smart Store & Finance"}</T></span>
        </span>
      )}
    </span>
  );
}
