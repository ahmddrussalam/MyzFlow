"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Languages } from "lucide-react";
import { useLocale, useT } from "@/i18n/client";
import { locales, localeNames, type Locale } from "@/i18n/translate";
import { setLocaleAction } from "@/server/actions/locale";
import { cn } from "@/lib/utils";

/** ID | EN segmented switch. `compact` shows just the codes (sidebar, top bar). */
export function LanguageSwitch({ className, compact }: { className?: string; compact?: boolean }) {
  const current = useLocale();
  const { t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const choose = (l: Locale) => {
    if (l === current) return;
    start(async () => {
      await setLocaleAction(l);
      router.refresh();
    });
  };
  return (
    <div
      role="radiogroup"
      aria-label={t("Bahasa")}
      className={cn("inline-flex items-center gap-0.5 rounded-md border border-border bg-card p-0.5", pending && "opacity-60", className)}
    >
      {!compact && <Languages className="mx-1.5 size-4 text-muted-foreground" aria-hidden />}
      {locales.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={current === l}
          title={localeNames[l]}
          onClick={() => choose(l)}
          className={cn(
            "rounded px-2 py-1 text-xs font-semibold uppercase transition-colors",
            current === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

const languageCards: Array<{ id: Locale; flag: string; native: string; note: string }> = [
  { id: "id", flag: "🇮🇩", native: "Bahasa Indonesia", note: "Default untuk pengguna di Indonesia" },
  { id: "en", flag: "🇬🇧", native: "English", note: "Untuk pengguna di luar Indonesia" },
];

/** Large language picker for the Settings page. */
export function LanguageChoice() {
  const current = useLocale();
  const { t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div role="radiogroup" aria-label={t("Bahasa")} className={cn("grid gap-3 sm:grid-cols-2", pending && "opacity-60")}>
      {languageCards.map((l) => {
        const on = current === l.id;
        return (
          <button
            key={l.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() =>
              !on &&
              start(async () => {
                await setLocaleAction(l.id);
                router.refresh();
              })
            }
            className={cn(
              "flex items-center gap-3 rounded-lg border p-4 text-left transition-colors",
              on ? "border-primary bg-primary-soft" : "border-border hover:bg-muted",
            )}
          >
            <span className="text-2xl" aria-hidden>
              {l.flag}
            </span>
            <span className="min-w-0">
              <span className={cn("block text-sm font-semibold", on && "text-primary-soft-foreground")}>{l.native}</span>
              <span className="block text-xs text-muted-foreground">{t(l.note)}</span>
            </span>
            {on && <span className="ml-auto size-2.5 shrink-0 rounded-full bg-primary" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}
