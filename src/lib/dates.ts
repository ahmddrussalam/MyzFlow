/*
 * All timestamps are stored in UTC. A store has a fixed offset (WIB/WITA/WIT,
 * Indonesia has no daylight saving), and every "day", "week" or "month" is
 * computed in the store's local time.
 */

export const DEFAULT_OFFSET_MIN = 420; // WIB, UTC+7
const MINUTE = 60_000;
const DAY = 86_400_000;

export type PeriodPreset = "today" | "week" | "month" | "year" | "custom";

export interface Period {
  preset: PeriodPreset;
  /** Inclusive start (UTC instant). */
  from: Date;
  /** Exclusive end (UTC instant). */
  to: Date;
  /** Local calendar dates, YYYY-MM-DD, inclusive. */
  fromDate: string;
  toDate: string;
  label: string;
}

/** Local calendar parts for an instant. */
function localParts(instant: Date, offsetMin: number) {
  const shifted = new Date(instant.getTime() + offsetMin * MINUTE);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(), // 0 = Sunday
  };
}

/** UTC instant of local midnight for a local calendar date. */
function localMidnight(year: number, month: number, day: number, offsetMin: number): Date {
  return new Date(Date.UTC(year, month, day) - offsetMin * MINUTE);
}

export function toLocalDateString(instant: Date, offsetMin = DEFAULT_OFFSET_MIN): string {
  const p = localParts(instant, offsetMin);
  return `${p.year}-${String(p.month + 1).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function parseLocalDate(value: string, offsetMin = DEFAULT_OFFSET_MIN): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  const date = localMidnight(y, mo, d, offsetMin);
  // Reject impossible dates such as 2026-02-31.
  return toLocalDateString(date, offsetMin) === value ? date : null;
}

/** "2026-12-08T14:30" in store-local time → UTC instant. */
export function parseLocalDateTime(value: string, offsetMin = DEFAULT_OFFSET_MIN): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return null;
  const day = parseLocalDate(`${m[1]}-${m[2]}-${m[3]}`, offsetMin);
  if (!day) return null;
  const h = Number(m[4]);
  const min = Number(m[5]);
  if (h > 23 || min > 59) return null;
  return new Date(day.getTime() + (h * 60 + min) * MINUTE);
}

/** UTC instant → "2026-12-08T14:30" in store-local time (for datetime-local inputs). */
export function toLocalDateTimeInput(instant: Date, offsetMin = DEFAULT_OFFSET_MIN): string {
  const shifted = new Date(instant.getTime() + offsetMin * MINUTE);
  return shifted.toISOString().slice(0, 16);
}

export type DateLocale = "id" | "en";

const monthNamesBy: Record<DateLocale, string[]> = {
  id: ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};
const monthNames = monthNamesBy.id;

export function formatLocalDate(dateStr: string, locale: DateLocale = "id"): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  return locale === "en" ? `${d} ${monthNamesBy.en[m - 1]} ${y}` : `${d} ${monthNames[m - 1]} ${y}`;
}

export function resolvePeriod(
  preset: PeriodPreset,
  opts: { now?: Date; offsetMin?: number; from?: string; to?: string; locale?: DateLocale } = {},
): Period {
  const offset = opts.offsetMin ?? DEFAULT_OFFSET_MIN;
  const lc = opts.locale ?? "id";
  const months = monthNamesBy[lc];
  const now = opts.now ?? new Date();
  const p = localParts(now, offset);
  let from: Date;
  let to: Date;
  let label: string;

  switch (preset) {
    case "today":
      from = localMidnight(p.year, p.month, p.day, offset);
      to = new Date(from.getTime() + DAY);
      label = lc === "en" ? "Today" : "Hari ini";
      break;
    case "week": {
      const sinceMonday = (p.weekday + 6) % 7; // weeks start on Monday
      from = localMidnight(p.year, p.month, p.day - sinceMonday, offset);
      to = new Date(from.getTime() + 7 * DAY);
      label = lc === "en" ? "This week" : "Minggu ini";
      break;
    }
    case "month":
      from = localMidnight(p.year, p.month, 1, offset);
      to = localMidnight(p.year, p.month + 1, 1, offset);
      label = `${months[p.month]} ${p.year}`;
      break;
    case "year":
      from = localMidnight(p.year, 0, 1, offset);
      to = localMidnight(p.year + 1, 0, 1, offset);
      label = lc === "en" ? `Year ${p.year}` : `Tahun ${p.year}`;
      break;
    case "custom": {
      const f = opts.from ? parseLocalDate(opts.from, offset) : null;
      const t = opts.to ? parseLocalDate(opts.to, offset) : null;
      if (!f || !t || t < f) return resolvePeriod("month", opts);
      from = f;
      to = new Date(t.getTime() + DAY);
      label = `${formatLocalDate(opts.from!, lc)} – ${formatLocalDate(opts.to!, lc)}`;
      break;
    }
  }

  return {
    preset,
    from,
    to,
    fromDate: toLocalDateString(from, offset),
    toDate: toLocalDateString(new Date(to.getTime() - 1), offset),
    label,
  };
}

/** Every local date in a period, for chart x-axes with no gaps. */
export function eachLocalDate(period: Period, offsetMin = DEFAULT_OFFSET_MIN): string[] {
  const out: string[] = [];
  for (let t = period.from.getTime(); t < period.to.getTime(); t += DAY) {
    out.push(toLocalDateString(new Date(t), offsetMin));
  }
  return out;
}

const dateTimeFmtCache = new Map<string, Intl.DateTimeFormat>();

/** "8 Des 2026, 14.30" (id) / "8 Dec 2026, 14:30" (en) in store-local time. */
export function formatDateTime(instant: Date | string, offsetMin = DEFAULT_OFFSET_MIN, locale: DateLocale = "id"): string {
  const date = typeof instant === "string" ? new Date(instant) : instant;
  const cacheKey = `${locale}:${offsetMin}`;
  let fmt = dateTimeFmtCache.get(cacheKey);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: offsetToTimeZone(offsetMin),
    });
    dateTimeFmtCache.set(cacheKey, fmt);
  }
  return fmt.format(date);
}

export function formatDate(instant: Date | string, offsetMin = DEFAULT_OFFSET_MIN, locale: DateLocale = "id"): string {
  const date = typeof instant === "string" ? new Date(instant) : instant;
  return formatLocalDate(toLocalDateString(date, offsetMin), locale);
}

function offsetToTimeZone(offsetMin: number): string {
  // IANA "Etc/GMT-7" means UTC+7 (the sign is inverted by design).
  const hours = offsetMin / 60;
  if (!Number.isInteger(hours) || hours === 0) return "UTC";
  return `Etc/GMT${hours > 0 ? "-" : "+"}${Math.abs(hours)}`;
}

export const timezoneOptions = [
  { value: 420, label: "WIB (UTC+7)" },
  { value: 480, label: "WITA (UTC+8)" },
  { value: 540, label: "WIT (UTC+9)" },
];

/** Upper bound for datetime-local inputs: "now" (plus a minute of slack) in store time. */
export function maxLocalDateTimeInput(offsetMin = DEFAULT_OFFSET_MIN): string {
  return toLocalDateTimeInput(new Date(Date.now() + 60_000), offsetMin);
}
