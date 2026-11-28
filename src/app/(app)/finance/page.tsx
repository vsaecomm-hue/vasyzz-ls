import type { Metadata } from "next";
import { PiggyBank, Receipt } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { List, PeriodNav, Row } from "@/components/ui/list";
import { EmptyState } from "@/components/ui/empty-state";
import { ProgressBar } from "@/components/ui/progress";
import { DeleteButton } from "@/features/logging/delete-button";
import { QuickAddButton, QuickAddLink } from "@/features/logging/quick-buttons";
import { getUserContext } from "@/features/profile/queries";
import { addDays, formatMonth, monthEnd, monthStart, relativeDay } from "@/lib/dates";
import { formatMoney, formatSignedMoney, pct, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Finance" };

export default async function FinancePage({ searchParams }: PageProps<"/finance">) {
  const { supabase, today, currency } = await getUserContext();
  const sp = await searchParams;
  const current = today.slice(0, 7);
  const requested = typeof sp.month === "string" && /^\d{4}-\d{2}$/.test(sp.month) ? sp.month : current;
  const month = requested > current ? current : requested;
  const from = `${month}-01`;
  const to = monthEnd(from);

  const [{ data: txns }, { data: pots }] = await Promise.all([
    supabase
      .from("transactions")
      .select("id, kind, amount, occurred_on, description, finance_categories(name, monthly_budget)")
      .gte("occurred_on", from)
      .lte("occurred_on", to)
      .order("occurred_on", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.from("v_savings_balance").select("goal_id, name, balance, target_amount, target_date").order("position"),
  ]);

  const list = txns ?? [];
  const income = list.filter((t) => t.kind === "income").reduce((a, t) => a + toNumber(t.amount), 0);
  const expense = list.filter((t) => t.kind === "expense").reduce((a, t) => a + toNumber(t.amount), 0);
  const byCat = new Map<string, number>();
  for (const t of list) if (t.kind === "expense") {
    const name = t.finance_categories?.name ?? "Sin categoría";
    byCat.set(name, (byCat.get(name) ?? 0) + toNumber(t.amount));
  }
  const cats = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  const prevMonth = addDays(monthStart(from), -1).slice(0, 7);
  const nextMonth = addDays(to, 1).slice(0, 7);

  return (
    <>
      <PageHeader eyebrow="Finanzas personales" title="Finance" />
      <PeriodNav label={formatMonth(from)} prevHref={`/finance?month=${prevMonth}`} nextHref={month < current ? `/finance?month=${nextMonth}` : null} />

      <div className="flex flex-col gap-3">
        <Card>
          <p className="tabular text-[32px] font-semibold leading-tight tracking-tight">{formatSignedMoney(income - expense, currency)}</p>
          <p className="text-xs text-dim">Balance del mes</p>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-3">
            <div>
              <p className="tabular text-lg font-semibold">{formatMoney(income, currency)}</p>
              <p className="text-xs text-dim">Ingresos</p>
            </div>
            <div>
              <p className="tabular text-lg font-semibold">{formatMoney(expense, currency)}</p>
              <p className="text-xs text-dim">Gastos</p>
            </div>
          </div>
        </Card>

        {cats.length > 0 && (
          <Card>
            <CardHeader title="Gasto por categoría" />
            <ul className="flex flex-col gap-3">
              {cats.map(([name, amount]) => (
                <li key={name}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{name}</span>
                    <span className="tabular">{formatMoney(amount, currency)}</span>
                  </div>
                  <ProgressBar value={pct(amount, cats[0][1])} color="var(--color-silver)" label={`Gasto en ${name}`} />
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card>
          <CardHeader title="Movimientos" icon={<Receipt className="size-3.5 text-silver" />} action={<QuickAddButton kind="money" label="Añadir movimiento" />} />
          {list.length === 0 ? (
            <EmptyState title="Sin movimientos este mes" action={<QuickAddLink kind="money">Añadir gasto o ingreso</QuickAddLink>} />
          ) : (
            <List>
              {list.map((t) => (
                <Row
                  key={t.id}
                  title={t.description || t.finance_categories?.name || (t.kind === "income" ? "Ingreso" : "Gasto")}
                  meta={`${relativeDay(t.occurred_on, today)}${t.finance_categories?.name && t.description ? ` · ${t.finance_categories.name}` : ""}`}
                  value={
                    <span className={t.kind === "income" ? "text-good" : "text-fg"}>
                      {t.kind === "income" ? "+" : "−"}
                      {formatMoney(toNumber(t.amount), currency)}
                    </span>
                  }
                  action={<DeleteButton table="transactions" id={t.id} label="movimiento" />}
                />
              ))}
            </List>
          )}
        </Card>

        <Card>
          <CardHeader title="Huchas de ahorro" icon={<PiggyBank className="size-3.5 text-silver" />} />
          <List>
            {(pots ?? []).map((p) => (
              <Row
                key={p.goal_id}
                title={p.name}
                meta={p.target_amount ? `Objetivo ${formatMoney(toNumber(p.target_amount), currency, 0)}` : "Sin objetivo definido"}
                value={formatMoney(toNumber(p.balance), currency)}
              />
            ))}
          </List>
          <p className="mt-3 text-xs text-dim">Aportaciones, objetivos, presupuestos y suscripciones: Fase 3.</p>
        </Card>
      </div>
    </>
  );
}
