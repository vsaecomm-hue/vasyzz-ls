import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ChevronRight, Minus } from "lucide-react";
import { pctChange } from "@/lib/periods";
import { formatMetric, type MetricSection } from "./metrics";

/** One section of the comparison: value now, previous period and change. */
export function SectionTable({ section, currency, prevLabel, linkable = true }: { section: MetricSection; currency: string; prevLabel: string; linkable?: boolean }) {
  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-card p-4 print:break-inside-avoid print:border-neutral-300 print:bg-white print:text-black" aria-label={section.title}>
      {linkable ? (
        <Link href={section.href} className="mb-2 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-silver print:text-black">
          {section.title} <ChevronRight className="size-3.5 text-dim print:hidden" aria-hidden />
        </Link>
      ) : (
        <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-silver print:text-black">{section.title}</h2>
      )}
      {section.empty ? (
        <p className="text-sm text-dim">Sin registros en ninguno de los dos periodos.</p>
      ) : (
        <table className="tabular w-full text-sm">
          <thead className="sr-only"><tr><th>Métrica</th><th>Ahora</th><th>{prevLabel}</th><th>Cambio</th></tr></thead>
          <tbody className="divide-y divide-line print:divide-neutral-200">
            {section.rows.map((r) => {
              const pct = pctChange(r.now, r.prev);
              const Icon = pct === null || Math.abs(pct) < 0.5 ? Minus : pct > 0 ? ArrowUpRight : ArrowDownRight;
              return (
                <tr key={r.key}>
                  <td className="py-2 pr-2 align-top">
                    <span className="block">{r.label}</span>
                    {r.note && <span className="block text-[11px] text-dim">{r.note}</span>}
                  </td>
                  <td className="py-2 text-right align-top font-semibold">{formatMetric(r.now, r.fmt, currency)}</td>
                  <td className="py-2 pl-2 text-right align-top text-xs text-dim">
                    <span className="block">{formatMetric(r.prev, r.fmt, currency)}</span>
                    <span className="inline-flex items-center gap-0.5 text-silver print:text-black">
                      <Icon className="size-3" aria-hidden />
                      {pct === null ? "—" : `${pct > 0 ? "+" : ""}${pct.toFixed(0)} %`}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
