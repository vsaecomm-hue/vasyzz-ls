// All "day" values are ISO dates (YYYY-MM-DD) computed in the user's own
// timezone, so a meal logged at 00:30 in Madrid counts for the right day.

export const DEFAULT_TZ = "Europe/Madrid";

export function todayISO(tz: string = DEFAULT_TZ, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function hourInTz(tz: string = DEFAULT_TZ, now: Date = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hourCycle: "h23" }).format(now));
}

/** Parses YYYY-MM-DD as a calendar date (noon UTC avoids DST edge cases). */
export function parseISODate(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`);
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function monthStart(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

export function monthEnd(iso: string): string {
  const d = parseISODate(monthStart(iso));
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", ...opts });

export function formatLongDate(iso: string): string {
  const s = fmt({ weekday: "long", day: "numeric", month: "long" }).format(parseISODate(iso));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "Sáb, 28 nov" — compact date for headers on narrow screens. */
export function formatCompactDate(iso: string): string {
  const s = `${formatWeekday(iso)}, ${formatShortDate(iso)}`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatShortDate(iso: string): string {
  return fmt({ day: "numeric", month: "short" }).format(parseISODate(iso)).replace(".", "");
}

export function formatWeekday(iso: string): string {
  return fmt({ weekday: "short" }).format(parseISODate(iso)).replace(".", "");
}

export function formatMonth(iso: string): string {
  const s = fmt({ month: "long", year: "numeric" }).format(parseISODate(iso));
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "hoy", "ayer" or a short date. */
export function relativeDay(iso: string, today: string): string {
  if (iso === today) return "hoy";
  if (iso === addDays(today, -1)) return "ayer";
  if (iso === addDays(today, 1)) return "mañana";
  return formatShortDate(iso);
}

export function greeting(hour: number): string {
  if (hour >= 6 && hour < 14) return "Buenos días";
  if (hour >= 14 && hour < 21) return "Buenas tardes";
  return "Buenas noches";
}

/** Offset (minutes) of `tz` relative to UTC at instant `d`. */
function tzOffsetMinutes(d: Date, tz: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(d).map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return Math.round((asUtc - d.getTime()) / 60000);
}

/** Converts a wall-clock date + "HH:MM" in `tz` to a UTC Date. */
export function zonedToUtc(dateISO: string, time: string, tz: string): Date {
  const guess = new Date(`${dateISO}T${time}:00Z`);
  const first = new Date(guess.getTime() - tzOffsetMinutes(guess, tz) * 60000);
  // Second pass corrects the rare case where the offset differs across a DST change.
  return new Date(guess.getTime() - tzOffsetMinutes(first, tz) * 60000);
}

/** First day of the month `months` before the month of `iso` (e.g. -11 → 12-month window). */
export function addMonthsStart(iso: string, months: number): string {
  const d = parseISODate(monthStart(iso));
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

/** "28 nov", or "1 jul 2027" when the date is not in the current year. */
export function formatDateSmart(iso: string, today: string): string {
  return iso.slice(0, 4) === today.slice(0, 4) ? formatShortDate(iso) : `${formatShortDate(iso)} ${iso.slice(0, 4)}`;
}
