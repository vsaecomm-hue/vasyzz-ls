import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buildSections, formatMetric } from "@/features/stats/metrics";
import { PrintButton } from "@/features/stats/components";
import { getComparison, resolvePeriod } from "@/features/stats/queries";
import { SectionTable } from "@/features/stats/section-table";
import { getUserContext } from "@/features/profile/queries";
import { formatLongDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Informe" };

export default async function ReportPage({ searchParams }: PageProps<"/stats/report">) {
  const { supabase, today, currency, profile, showBusiness } = await getUserContext();
  const sp = await searchParams;
  const period = resolvePeriod({ ...sp, p: "custom" }, today);
  const { now, before, prev } = await getComparison(supabase, period, today);
  const sections = buildSections(now, before, { business: showBusiness });
  const withData = sections.filter((s) => !s.empty);

  return (
    <article className="pt-4 print:pt-0">
      <div className="mb-4 flex items-center justify-between gap-2 print:hidden">
        <Link href={`/stats?p=custom&from=${period.from}&to=${period.to}`} className="flex items-center gap-1 text-sm text-silver hover:text-fg"><ArrowLeft className="size-4" aria-hidden /> Estadísticas</Link>
        <PrintButton />
      </div>
      <header className="mb-4 border-b border-line pb-4 print:border-neutral-300">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-silver print:text-black">VASYZZ LS · Informe</p>
        <h1 className="mt-1 text-[26px] font-semibold leading-tight print:text-black">{period.from} → {period.to}</h1>
        <p className="mt-1 text-sm text-dim">
          {profile?.display_name ? `${profile.display_name} · ` : ""}{now.days} días · comparado con {prev.from} → {prev.to} · generado el {formatLongDate(today).toLowerCase()}
        </p>
      </header>
      <section className="mb-4 rounded-[var(--radius-card)] border border-line bg-card p-4 text-sm leading-relaxed text-silver print:border-neutral-300 print:bg-white print:text-black" aria-label="Resumen">
        <h2 className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em]">Resumen</h2>
        {withData.length === 0 ? (
          <p>No hay registros en este periodo.</p>
        ) : (
          <ul className="list-disc space-y-1 pl-4">
            {now.nutrition.days_logged > 0 && <li>Nutrición: {formatMetric(now.nutrition.avg_kcal, "kcal")} y {formatMetric(now.nutrition.avg_protein_g, "g")} de proteína de media en {now.nutrition.days_logged} días registrados.</li>}
            {now.training.workouts > 0 && <li>Entrenamiento: {now.training.workouts} sesiones, {now.training.work_sets} series efectivas y {formatMetric(now.training.volume_kg, "kg")} de volumen.</li>}
            {now.weight.weigh_ins > 0 && <li>Peso: de {formatMetric(now.weight.first_kg, "kg")} a {formatMetric(now.weight.last_kg, "kg")} ({now.weight.weigh_ins} pesajes).</li>}
            {(now.finance.income > 0 || now.finance.expense > 0) && <li>Finanzas: {formatMetric(now.finance.income, "money", currency)} de ingresos y {formatMetric(now.finance.expense, "money", currency)} de gastos; {formatMetric(now.finance.savings_net, "money", currency)} a huchas.</li>}
            {showBusiness && now.business.orders > 0 && <li>VSA Trends: {now.business.orders} pedidos, {formatMetric(now.business.net_revenue, "money", currency)} de facturación neta y {formatMetric(now.business.net_profit, "money", currency)} de beneficio neto.</li>}
            {now.english.minutes > 0 && <li>Inglés: {formatMetric(now.english.minutes, "min")} en {now.english.days} días.</li>}
          </ul>
        )}
        <p className="mt-2 text-xs text-dim">Todas las cifras proceden de tus registros. Las medias de nutrición, sueño y agua se calculan sobre los días con registro.</p>
      </section>
      <div className="flex flex-col gap-3">
        {sections.map((s) => <SectionTable key={s.key} section={s} currency={currency} prevLabel="Periodo anterior" linkable={false} />)}
      </div>
    </article>
  );
}
