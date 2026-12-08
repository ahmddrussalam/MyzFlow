"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { makeT, type Locale, type TFn, type Vars } from "./translate";

const LocaleContext = createContext<Locale>("id");

export function I18nProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useLocale(): Locale {
  return useContext(LocaleContext);
}

export function useT(): { t: TFn; locale: Locale } {
  const locale = useLocale();
  const t = useMemo(() => makeT(locale), [locale]);
  return { t, locale };
}

/**
 * Translated text usable anywhere in JSX, including inside Server Components
 * (it reads the locale from the provider at the root).
 *   <T>Simpan barang</T>   <T vars={{ n: 3 }}>{"{n} barang"}</T>
 */
export function T({ children, vars }: { children: string; vars?: Vars }) {
  const { t } = useT();
  return <>{t(children, vars)}</>;
}
