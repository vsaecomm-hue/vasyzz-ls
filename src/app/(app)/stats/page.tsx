import type { Metadata } from "next";
import Link from "next/link";
import { Download, FileText } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { buttonClass } from "@/components/ui/button";
import { PeriodNav } from "@/components/ui/list";
import { ProgressTabs } from "@/features/productivity/components";
import { buildSections } from "@/features/stats/metrics";
import { getComparison, resolvePeriod } from "@/features/stats/queries";
import { SectionTable } from "@/features/stats/section-table";
import { getUserContext } from "@/features/profile/queries";
import { cn } from "@/lib/cn";
import { elapsedDays } from "@/lib/periods";

export const metadata: Metadata = { title: "Estadísticas" };

const KINDS = [{ k: "week", l: "Semana" }, { k: "month", l: "Mes" }, { k: "year", l: "Año" }, { k: "custom", l: "Fechas" }] as const;

export default async function StatsPage({ searchParams }: PageProps<"/stats">) {
  const { supabase, today, currency, showBusiness } = await getUserContext();
  const sp = await searchParams;
  const period = resolvePeriod(sp, today);
  const { now, before, prev } = await getComparison(supabase, period, today);
  const sections = buildSections(now, before, { business: showBusiness });
  const offset = Math.max(0, Number.parseInt(String(sp.o ?? "0"), 10) || 0);
  const qs = `from=${period.from}&to=${period.to}`;
  const elapsed = elapsedDays(period, today);
  const total = now.days;

  return (
    <>
      <PageHeader eyebrow="Progress" title="Estadísticas" />
      <ProgressTabs />
      <div className="mb-3 flex gap-1.5" role="tablist" aria-label="Tipo de periodo">
        {KINDS.map(({ k, l }) => (
          <Link key={k} href={k === "custom" ? `/stats?p=custom&from=${period.from}&to=${period.to}` : `/stats?p=${k}`} role="tab" aria-selected={period.kind === k}
            className={cn("flex h-9 flex-1 items-center justify-center rounded-xl text-sm font-medium", period.kind === k ? "bg-fg text-bg" : "border border-line text-silver")}>
            {l}
          </Link>
        ))}
      </div>
      {period.kind === "custom" ? (
        <form method="get" className="mb-3 grid grid-cols-[1fr_1fr_auto] items-end gap-2" aria-label="Periodo personalizado">
          <input type="hidden" name="p" value="custom" />
          <label className="flex flex-col gap-1 text-xs text-silver">Desde<input type="date" name="from" defaultValue={period.from} max={today} className="h-11 rounded-xl border border-line bg-card px-2 text-fg" /></label>
          <label className="flex flex-col gap-1 text-xs text-silver">Hasta<input type="date" name="to" defaultValue={period.to} max={today} className="h-11 rounded-xl border border-line bg-card px-2 text-fg" /></label>
          <button type="submit" className="h-11 rounded-xl bg-fg px-4 text-sm font-semibold text-bg">Ver</button>
        </form>
      ) : (
        <PeriodNav label={period.label} prevHref={`/stats?p=${period.kind}&o=${offset + 1}`} nextHref={offset > 0 ? `/stats?p=${period.kind}&o=${offset - 1}` : null} />
      )}
      <p className="mb-3 px-1 text-xs text-dim">
        Comparado con {prev.label.toLowerCase()} ({prev.from} → {prev.to}).{elapsed < total ? ` Periodo en curso: ${elapsed} de ${total} días transcurridos.` : ""}
      </p>
      <div className="mb-3 grid grid-cols-2 gap-2">
        <Link href={`/stats/report?${qs}`} className={buttonClass("secondary", "sm", "w-full")}><FileText className="size-4" aria-hidden /> Informe</Link>
        <a href={`/api/stats/export?${qs}`} className={buttonClass("secondary", "sm", "w-full")} download><Download className="size-4" aria-hidden /> CSV</a>
      </div>
      <div className="flex flex-col gap-3">
        {sections.map((s) => <SectionTable key={s.key} section={s} currency={currency} prevLabel={prev.label} />)}
      </div>
    </>
  );
}
