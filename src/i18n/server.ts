import "server-only";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { isLocale, LOCALE_COOKIE, makeT, type Locale } from "./translate";

/**
 * The visitor's language: their saved choice, else their browser's language
 * (Indonesian browsers get Indonesian, everyone else English).
 */
export const getLocale = cache(async (): Promise<Locale> => {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(saved)) return saved;
  const accept = ((await headers()).get("accept-language") ?? "").toLowerCase();
  if (!accept || accept.startsWith("id") || accept.startsWith("ms")) return "id";
  return "en";
});

export async function getT() {
  return makeT(await getLocale());
}
