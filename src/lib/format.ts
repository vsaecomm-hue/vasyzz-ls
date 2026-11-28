const nf = (opts: Intl.NumberFormatOptions = {}) => new Intl.NumberFormat("es-ES", opts);

export function formatNumber(n: number | null | undefined, decimals = 0): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return nf({ maximumFractionDigits: decimals, minimumFractionDigits: 0, useGrouping: "always" }).format(n);
}

export function formatMoney(n: number | null | undefined, currency = "EUR", decimals = 2): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return nf({ style: "currency", currency, maximumFractionDigits: decimals, minimumFractionDigits: decimals, useGrouping: "always" }).format(n);
}

export function formatSignedMoney(n: number, currency = "EUR"): string {
  const s = formatMoney(Math.abs(n), currency);
  return n > 0 ? `+${s}` : n < 0 ? `−${s}` : s;
}

export function formatDuration(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return "—";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function pct(value: number, target: number | null | undefined): number {
  if (!target || target <= 0) return 0;
  return Math.max(0, Math.min(100, (value / target) * 100));
}

export function toNumber(v: unknown): number {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}
