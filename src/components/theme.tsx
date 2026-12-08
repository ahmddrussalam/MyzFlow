"use client";

import { Moon, Sun } from "lucide-react";
import { ThemeProvider as NextThemes, useTheme } from "next-themes";
import { useSyncExternalStore, type ReactNode } from "react";
import { cn } from "@/lib/utils";

import { useT } from "@/i18n/client";
export function ThemeProvider({ children }: { children: ReactNode }) {
  return (
    <NextThemes attribute="class" defaultTheme="system" enableSystem storageKey="myzflow-theme" disableTransitionOnChange>
      {children}
    </NextThemes>
  );
}

const noop = () => () => {};

/** True only after hydration, so the icon never mismatches the server render. */
function useMounted() {
  return useSyncExternalStore(noop, () => true, () => false);
}

export function ThemeToggle({ className, withLabel }: { className?: string; withLabel?: boolean }) {
  const { t } = useT();
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useMounted();
  const dark = mounted && resolvedTheme === "dark";
  const label = dark ? t("Mode terang") : t("Mode gelap");
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      className={cn(
        "inline-flex items-center gap-2 rounded-md text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
        withLabel ? "h-9 w-full px-2.5" : "size-10 justify-center",
        className,
      )}
      aria-label={label}
      title={label}
    >
      {dark ? <Sun className="size-[18px] shrink-0" /> : <Moon className="size-[18px] shrink-0" />}
      {withLabel && <span className="truncate">{label}</span>}
    </button>
  );
}

export function ThemeChoice() {
  const { t } = useT();
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const options = [
    { value: "light", label: t("Terang") },
    { value: "dark", label: t("Gelap") },
    { value: "system", label: t("Ikuti perangkat") },
  ];
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={t("Tema")}>
      {options.map((o) => {
        const active = mounted && theme === o.value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setTheme(o.value)}
            className={cn(
              "rounded-md border px-3 py-2.5 text-sm transition-colors",
              active ? "border-primary bg-primary-soft font-medium text-primary-soft-foreground" : "border-border hover:bg-muted",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
