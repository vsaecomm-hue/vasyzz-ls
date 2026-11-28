import "server-only";
import type { ServerClient } from "@/lib/supabase/server";
import { customPeriod, periodFor, previousPeriod, type Period, type PeriodKind } from "@/lib/periods";
import type { PeriodStats } from "./metrics";

export async function getPeriodStats(supabase: ServerClient, from: string, to: string): Promise<PeriodStats> {
  const { data, error } = await supabase.rpc("get_period_stats", { p_from: from, p_to: to });
  if (error) throw new Error(`stats_failed:${error.code}`);
  return data as unknown as PeriodStats;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Reads ?p=week|month|year|custom&o=offset&from=&to= into a Period (validated). */
export function resolvePeriod(sp: Record<string, string | string[] | undefined>, today: string): Period {
  const kind = (["week", "month", "year", "custom"].includes(String(sp.p)) ? sp.p : "month") as PeriodKind;
  if (kind === "custom" && typeof sp.from === "string" && typeof sp.to === "string" && ISO.test(sp.from) && ISO.test(sp.to) && sp.from <= sp.to) {
    const to = sp.to > today ? today : sp.to;
    const from = sp.from > to ? to : sp.from;
    return customPeriod(from, to);
  }
  const offset = Math.max(0, Math.min(120, Number.parseInt(String(sp.o ?? "0"), 10) || 0));
  return periodFor(kind === "custom" ? "month" : kind, today, offset);
}

export async function getComparison(supabase: ServerClient, period: Period, today: string) {
  const prev = previousPeriod(period, today);
  const [now, before] = await Promise.all([getPeriodStats(supabase, period.from, period.to), getPeriodStats(supabase, prev.from, prev.to)]);
  return { now, before, prev };
}
