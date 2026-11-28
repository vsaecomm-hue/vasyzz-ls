import type { Metadata } from "next";
import { PiggyBank } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { List, Row } from "@/components/ui/list";
import { ProgressBar } from "@/components/ui/progress";
import { LineTrend } from "@/components/charts/charts";
import { DeleteButton } from "@/features/logging/delete-button";
import { FinanceTabs, NewPotButton, PotActions } from "@/features/finance/components";
import { getPots, monthsUntil } from "@/features/finance/queries";
import { getUserContext } from "@/features/profile/queries";
import { addMonthsStart, formatDateSmart, formatMonth, relativeDay } from "@/lib/dates";
import { formatMoney, pct, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Ahorro" };

export default async function SavingsPage() {
  const { supabase, today, currency } = await getUserContext();
  const [pots, { data: movements }] = await Promise.all([
    getPots(supabase),
    supabase.from("savings_movements").select("id, goal_id, amount, occurred_on, note, savings_goals(name)").order("occurred_on", { ascending: false }).order("created_at", { ascending: false }).limit(300),
  ]);
  const total = pots.reduce((a, p) => a + p.balance, 0);
  // Cumulative total at the end of each of the last 12 months (all pots, incl. archived).
  const start = addMonthsStart(today, -11);
  const all = movements ?? [];
  const before = all.filter((m) => m.occurred_on < start).reduce((a, m) => a + toNumber(m.amount), 0);
  const months = Array.from({ length: 12 }, (_, i) => addMonthsStart(start, i).slice(0, 7));
  const nets = months.map((m) => all.filter((x) => x.occurred_on.startsWith(m)).reduce((a, x) => a + toNumber(x.amount), 0));
  const series = months.map((m, i) => {
    const name = formatMonth(`${m}-01`);
    const value = before + nets.slice(0, i + 1).reduce((a, n) => a + n, 0);
    return { key: m, label: name.slice(0, 1), title: `Fin de ${name}`, value: Math.round(value * 100) / 100 };
  });

  return (
    <>
      <PageHeader eyebrow="Finanzas" title="Ahorro" />
      <FinanceTabs />
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title="Total ahorrado" icon={<PiggyBank className="size-3.5" />} action={<NewPotButton />} />
          <p className="tabular text-[32px] font-semibold leading-tight">{formatMoney(total, currency)}</p>
          {all.length > 0 && <div className="mt-3"><LineTrend data={series} unit="€" ariaLabel="Ahorro acumulado de los últimos 12 meses" /></div>}
        </Card>

        {pots.map((p) => {
          const left = p.target_amount ? Math.max(0, p.target_amount - p.balance) : null;
          const months = p.target_date ? monthsUntil(today, p.target_date) : null;
          return (
            <Card key={p.goal_id}>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="truncate text-[17px] font-semibold">{p.name}</h2>
                <p className="tabular shrink-0 text-lg font-semibold">{formatMoney(p.balance, currency)}</p>
              </div>
              {p.target_amount ? (
                <>
                  <ProgressBar className="mt-2" value={pct(p.balance, p.target_amount)} label={`Progreso de ${p.name}`} />
                  <p className="tabular mt-1.5 text-xs text-dim">
                    {Math.round(pct(p.balance, p.target_amount))} % de {formatMoney(p.target_amount, currency, 0)}
                    {left ? ` · faltan ${formatMoney(left, currency, 0)}` : " · ¡objetivo alcanzado!"}
                    {p.target_date ? ` · ${formatDateSmart(p.target_date, today)}` : ""}
                    {left && months ? ` · ${formatMoney(left / months, currency, 0)}/mes` : ""}
                  </p>
                </>
              ) : (
                <p className="mt-1 text-xs text-dim">Sin objetivo. Edítala para fijar importe y fecha.</p>
              )}
              <PotActions pot={p} today={today} />
            </Card>
          );
        })}

        {all.length > 0 && (
          <Card>
            <CardHeader title="Historial" />
            <List>
              {all.slice(0, 40).map((m) => (
                <Row key={m.id}
                  title={`${toNumber(m.amount) >= 0 ? "Aportación" : "Retirada"} · ${m.savings_goals?.name ?? "Hucha"}`}
                  meta={[relativeDay(m.occurred_on, today), m.note].filter(Boolean).join(" · ")}
                  value={<span className={toNumber(m.amount) >= 0 ? "text-good" : ""}>{toNumber(m.amount) >= 0 ? "+" : "−"}{formatMoney(Math.abs(toNumber(m.amount)), currency)}</span>}
                  action={<DeleteButton table="savings_movements" id={m.id} label="movimiento de hucha" />} />
              ))}
            </List>
          </Card>
        )}
      </div>
    </>
  );
}
