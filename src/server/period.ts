import { resolvePeriod, type DateLocale, type PeriodPreset } from "@/lib/dates";

const presets = new Set<PeriodPreset>(["today", "week", "month", "year", "custom"]);

/** Reads ?period=&from=&to= into a Period in the store's time zone. */
export function periodFromParams(
  params: Record<string, string | undefined>,
  fallback: PeriodPreset,
  offsetMin: number,
  locale: DateLocale = "id",
) {
  const preset = presets.has(params.period as PeriodPreset) ? (params.period as PeriodPreset) : fallback;
  return resolvePeriod(preset, { offsetMin, from: params.from, to: params.to, locale });
}
