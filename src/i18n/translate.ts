/*
 * Tiny i18n, gettext style: the Indonesian text IS the key. English lives in
 * ./en.ts. A missing English entry falls back to Indonesian, so nothing ever
 * renders empty. `{name}` placeholders are filled from `vars`.
 * Server error messages with dynamic parts are matched by ./en.ts patterns.
 */
import { en, enPatterns } from "./en";

export const locales = ["id", "en"] as const;
export type Locale = (typeof locales)[number];
export const LOCALE_COOKIE = "myzflow_locale";
export const localeNames: Record<Locale, string> = { id: "Bahasa Indonesia", en: "English" };

export function isLocale(value: unknown): value is Locale {
  return value === "id" || value === "en";
}

export type Vars = Record<string, string | number>;
export type TFn = (key: string, vars?: Vars) => string;

function fill(text: string, vars?: Vars) {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export function translate(locale: Locale, key: string, vars?: Vars): string {
  if (locale === "id") return fill(key, vars);
  const hit = en[key];
  if (hit !== undefined) return fill(hit, vars);
  for (const [re, replacement] of enPatterns) {
    if (re.test(key)) {
      return typeof replacement === "string"
        ? key.replace(re, replacement)
        : key.replace(re, (...m: string[]) => replacement(...m.slice(1, -2)));
    }
  }
  return fill(key, vars);
}

export function makeT(locale: Locale): TFn {
  return (key, vars) => translate(locale, key, vars);
}

/** Intl locale tag for dates and numbers. Money stays Rupiah in both languages. */
export function intlLocale(locale: Locale) {
  return locale === "en" ? "en-GB" : "id-ID";
}
