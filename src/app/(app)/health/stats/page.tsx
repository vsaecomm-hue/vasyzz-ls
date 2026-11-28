import type { Metadata } from "next";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { BarTrend } from "@/components/charts/charts";
import { HealthTabs } from "@/features/health/health-tabs";
import { getUserContext } from "@/features/profile/queries";
import { addDays, addMonthsStart, formatMonth, formatShortDate, formatWeekday } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { formatNumber, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Gráficos de nutrición" };

const RANGES = { "7": "7 días", "30": "30 días", "365": "12 meses" } as const;
type Range = keyof typeof RANGES;

export default async function NutritionStatsPage({ searchParams }: PageProps<"/health/stats">) {
  const { supabase, today } = await getUserContext();
  const sp = await searchParams;
  const range: Range = typeof sp.r === "string" && sp.r in RANGES ? (sp.r as Range) : "7";
  const days = Number(range);
  const from = range === "365" ? addMonthsStart(today, -11) : addDays(today, -(days - 1));

  const [{ data: rows }, { data: targets }] = await Promise.all([
    supabase.from("v_daily_nutrition").select("day, kcal, protein_g, carbs_g, fat_g").gte("day", from).lte("day", today).order("day"),
    supabase.from("user_targets").select("kcal, protein_g").maybeSingle(),
  ]);
  const logged = rows ?? [];
  const byDay = new Map(logged.map((r) => [r.day as string, r]));
  const n = logged.length;
  const avg = (k: "kcal" | "protein_g" | "carbs_g" | "fat_g") => (n ? logged.reduce((a, r) => a + toNumber(r[k]), 0) / n : null);
  const kcalTarget = targets?.kcal ?? null;
  const onTarget = kcalTarget ? logged.filter((r) => Math.abs(toNumber(r.kcal) - kcalTarget) <= kcalTarget * 0.1).length : null;

  const series =
    range === "365"
      ? Array.from({ length: 12 }, (_, i) => {
          const m = addMonthsStart(from, i).slice(0, 7);
          const inMonth = logged.filter((r) => (r.day as string).startsWith(m));
          const name = formatMonth(`${m}-01`);
          return {
            key: m,
            label: name.slice(0, 3),
            title: `${name} · media de ${inMonth.length} ${inMonth.length === 1 ? "día" : "días"}`,
            value: inMonth.length ? Math.round(inMonth.reduce((a, r) => a + toNumber(r.kcal), 0) / inMonth.length) : null,
          };
        })
      : Array.from({ length: days }, (_, i) => {
          const d = addDays(today, i - days + 1);
          const r = byDay.get(d);
          return {
            key: d,
            label: days === 7 ? (d === today ? "Hoy" : formatWeekday(d)) : d.slice(8),
            title: formatShortDate(d),
            value: r ? toNumber(r.kcal) : null,
          };
        });

  return (
    <>
      <PageHeader eyebrow="Nutrición" title="Gráficos" />
      <HealthTabs />
      <div className="mb-3 flex gap-1.5" role="tablist" aria-label="Periodo">
        {(Object.keys(RANGES) as Range[]).map((r) => (
          <Link
            key={r}
            href={`/health/stats?r=${r}`}
            role="tab"
            aria-selected={r === range}
            className={cn("flex h-9 flex-1 items-center justify-center rounded-xl text-sm font-medium", r === range ? "bg-fg text-bg" : "border border-line text-silver")}
          >
            {RANGES[r]}
          </Link>
        ))}
      </div>

      {n === 0 ? (
        <Card>
          <EmptyState icon={<BarChart3 className="size-5" />} title="Sin datos en este periodo" text="Registra comidas para ver tu evolución." />
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          <Card>
            <CardHeader title={range === "365" ? "Media diaria por mes" : "Calorías por día"} />
            <BarTrend data={series} target={kcalTarget} unit="kcal" ariaLabel={`Calorías, ${RANGES[range]}`} />
            <p className="mt-2 text-xs text-dim">
              {kcalTarget ? `Línea discontinua: objetivo de ${formatNumber(kcalTarget)} kcal. ` : ""}Los días sin registros aparecen vacíos, no como 0.
            </p>
          </Card>
          <div className="grid grid-cols-2 gap-3">
            <Card>
              <p className="tabular text-2xl font-semibold">{formatNumber(avg("kcal"))}</p>
              <p className="text-xs text-dim">kcal de media · {n} {n === 1 ? "día registrado" : "días registrados"}</p>
            </Card>
            <Card>
              <p className="tabular text-2xl font-semibold">{onTarget === null ? "—" : `${onTarget}/${n}`}</p>
              <p className="text-xs text-dim">{onTarget === null ? "Define tu objetivo de kcal" : "días dentro de ±10 % del objetivo"}</p>
            </Card>
          </div>
          <Card>
            <CardHeader title="Macros medios por día registrado" />
            <div className="grid grid-cols-3 gap-3">
              {[
                { l: "Proteína", v: avg("protein_g"), t: targets?.protein_g, c: "var(--color-protein)" },
                { l: "Carbohidratos", v: avg("carbs_g"), t: null, c: "var(--color-carbs)" },
                { l: "Grasas", v: avg("fat_g"), t: null, c: "var(--color-fat)" },
              ].map((m) => (
                <div key={m.l}>
                  <p className="flex items-center gap-1.5 text-xs text-silver">
                    <span className="size-2 rounded-full" style={{ background: m.c }} aria-hidden />
                    {m.l}
                  </p>
                  <p className="tabular mt-1 text-lg font-semibold">{formatNumber(m.v)} g</p>
                  {m.t ? <p className="text-[11px] text-dim">objetivo {m.t} g</p> : null}
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </>
  );
}
