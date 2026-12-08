"use client";

import { createContext, useContext, type ReactNode } from "react";
import { formatMoney, type Currency } from "@/lib/money";
import { cn } from "@/lib/utils";

const CurrencyContext = createContext<Currency>("IDR");

/** The signed-in store's currency, for client components (set by the app layout). */
export function CurrencyProvider({ currency, children }: { currency: Currency; children: ReactNode }) {
  return <CurrencyContext value={currency}>{children}</CurrencyContext>;
}

export function useCurrency(): Currency {
  return useContext(CurrencyContext);
}

/** An amount in the store's currency, with tabular digits. `value` is in minor units. */
export function Money({ value, className, signed }: { value: number; className?: string; signed?: boolean }) {
  const currency = useCurrency();
  const text = formatMoney(Math.abs(value), currency);
  const sign = signed && value !== 0 ? (value > 0 ? "+" : "−") : value < 0 ? "−" : "";
  return <span className={cn("num whitespace-nowrap", className)}>{sign + text}</span>;
}
