// Period maths for statistics and reports (pure; unit-tested).
export type PeriodKind = "week" | "month" | "year" | "custom";
export type Period = { kind: PeriodKind; from: string; to: string; label: string };

const d = (iso: string) => new Date(`${iso}T12:00:00Z`);
const iso = (x: Date) => x.toISOString().slice(0, 10);
export const addDays = (s: string, n: number) => { const x = d(s); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
const daysBetween = (a: string, b: string) => Math.round((d(b).getTime() - d(a).getTime()) / 86_400_000);
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const short = (s: string) => `${Number(s.slice(8))} ${MONTHS[Number(s.slice(5, 7)) - 1].slice(0, 3)}`;

/** Period containing `today` shifted back `offset` periods (0 = current). */
export function periodFor(kind: Exclude<PeriodKind, "custom">, today: string, offset = 0): Period {
  if (kind === "week") {
    const monday = addDays(today, 1 - (d(today).getUTCDay() || 7) - 7 * offset);
    const to = addDays(monday, 6);
    return { kind, from: monday, to, label: offset === 0 ? "Esta semana" : offset === 1 ? "Semana pasada" : `Semana del ${short(monday)}` };
  }
  if (kind === "month") {
    const x = d(`${today.slice(0, 7)}-01`);
    x.setUTCMonth(x.getUTCMonth() - offset);
    const from = iso(x);
    const end = new Date(x); end.setUTCMonth(end.getUTCMonth() + 1); end.setUTCDate(0);
    const name = `${MONTHS[x.getUTCMonth()]} ${x.getUTCFullYear()}`;
    return { kind, from, to: iso(end), label: name.charAt(0).toUpperCase() + name.slice(1) };
  }
  const year = Number(today.slice(0, 4)) - offset;
  return { kind, from: `${year}-01-01`, to: `${year}-12-31`, label: String(year) };
}

export function customPeriod(from: string, to: string): Period {
  return { kind: "custom", from, to, label: `${short(from)} – ${short(to)} ${to.slice(0, 4)}` };
}

/**
 * The comparison period: the previous period of the same kind; for custom
 * ranges, the same number of days immediately before.
 */
export function previousPeriod(p: Period, today: string): Period {
  if (p.kind === "custom") {
    const len = daysBetween(p.from, p.to) + 1;
    return customPeriod(addDays(p.from, -len), addDays(p.from, -1));
  }
  const offsetNow = p.kind === "week" ? Math.round(daysBetween(p.from, periodFor("week", today).from) / 7)
    : p.kind === "month" ? (Number(today.slice(0, 4)) - Number(p.from.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(p.from.slice(5, 7))
    : Number(today.slice(0, 4)) - Number(p.from.slice(0, 4));
  return periodFor(p.kind, today, offsetNow + 1);
}

/** Days of the period that have already happened (for "so far" averages). */
export function elapsedDays(p: Period, today: string): number {
  if (today < p.from) return 0;
  return daysBetween(p.from, today < p.to ? today : p.to) + 1;
}

/** Relative change in %, or null when the base is 0/unknown. */
export function pctChange(now: number | null | undefined, before: number | null | undefined): number | null {
  if (now == null || before == null || before === 0) return null;
  return ((now - before) / Math.abs(before)) * 100;
}
