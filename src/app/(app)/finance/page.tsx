import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CalendarClock, PiggyBank, Wallet } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { PeriodNav } from "@/components/ui/list";
import { ProgressBar } from "@/components/ui/progress";
import { IncomeExpenseChart } from "@/components/charts/charts";
import { FinanceTabs } from "@/features/finance/components";
import { getCategories, getPots, monthlyEquivalent } from "@/features/finance/queries";
import { QuickAddButton, QuickAddLink } from "@/features/logging/quick-buttons";
import { getUserContext } from "@/features/profile/queries";
import { addDays, addMonthsStart, formatMonth, monthEnd, monthStart, relativeDay } from "@/lib/dates";
import { formatMoney, formatSignedMoney, pct, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Finance" };

export default async function FinancePage({ searchParams }: PageProps<"/finance">) {
  const { supabase, today, currency } = await getUserContext();
  const sp = await searchParams;
  const current = today.slice(0, 7);
  const month = typeof sp.month === "string" && /^\d{4}-\d{2}$/.test(sp.month) && sp.month <= current ? sp.month : current;
  const from = `${month}-01`;
  const to = monthEnd(from);
  const sixFrom = addMonthsStart(from, -5);

  const [{ data: monthly }, { data: txns }, categories, pots, { data: subs }, { data: saved }, { data: targets }] = await Promise.all([
    supabase.from("v_finance_monthly").select("month, income, expense").gte("month", sixFrom).lte("month", from).order("month"),
    supabase.from("transactions").select("kind, amount, category_id").gte("occurred_on", from).lte("occurred_on", to),
    getCategories(supabase),
    getPots(supabase),
    supabase.from("subscriptions").select("id, name, amount, billing_cycle, next_charge_on").eq("active", true).order("next_charge_on", { nullsFirst: false }),
    supabase.from("savings_movements").select("amount").gte("occurred_on", from).lte("occurred_on", to),
    supabase.from("user_targets").select("monthly_savings").maybeSingle(),
  ]);

  const list = txns ?? [];
  const income = list.filter((t) => t.kind === "income").reduce((a, t) => a + toNumber(t.amount), 0);
  const expense = list.filter((t) => t.kind === "expense").reduce((a, t) => a + toNumber(t.amount), 0);
  const savedMonth = (saved ?? []).reduce((a, m) => a + toNumber(m.amount), 0);
  const spentBy = new Map<string, number>();
  for (const t of list) if (t.kind === "expense" && t.category_id) spentBy.set(t.category_id, (spentBy.get(t.category_id) ?? 0) + toNumber(t.amount));
  const budgets = categories.filter((c) => c.kind === "expense" && c.monthly_budget).map((c) => ({ ...c, spent: spentBy.get(c.id) ?? 0 }));
  const over = budgets.filter((b) => b.spent > (b.monthly_budget ?? 0));
  const byMonth = new Map((monthly ?? []).map((m) => [m.month!.slice(0, 7), m]));
  const chart = Array.from({ length: 6 }, (_, i) => {
    const m = addMonthsStart(sixFrom, i).slice(0, 7);
    const r = byMonth.get(m);
    const name = formatMonth(`${m}-01`);
    return { key: m, label: name.slice(0, 3), title: name, income: r ? toNumber(r.income) : 0, expense: r ? toNumber(r.expense) : 0 };
  });
  const upcoming = (subs ?? []).filter((s) => s.next_charge_on && s.next_charge_on <= addDays(today, 30));
  const subsMonthly = (subs ?? []).reduce((a, s) => a + monthlyEquivalent(toNumber(s.amount), s.billing_cycle), 0);
  const totalSaved = pots.reduce((a, p) => a + p.balance, 0);
  const prev = addDays(from, -1).slice(0, 7);
  const next = addDays(to, 1).slice(0, 7);

  return (
    <>
      <PageHeader eyebrow="Finanzas personales" title="Finance" />
      <FinanceTabs />
      <PeriodNav label={formatMonth(from)} prevHref={`/finance?month=${prev}`} nextHref={month < current ? `/finance?month=${next}` : null} />
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title="Balance del mes" icon={<Wallet className="size-3.5" />} action={<QuickAddButton kind="money" label="Añadir movimiento" />} />
          <p className="tabular text-[32px] font-semibold leading-tight tracking-tight">{formatSignedMoney(income - expense, currency)}</p>
          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-3">
            <div><p className="tabular text-base font-semibold">{formatMoney(income, currency, 0)}</p><p className="text-xs text-dim">Ingresos</p></div>
            <div><p className="tabular text-base font-semibold">{formatMoney(expense, currency, 0)}</p><p className="text-xs text-dim">Gastos</p></div>
            <div>
              <p className="tabular text-base font-semibold">{formatMoney(savedMonth, currency, 0)}</p>
              <p className="text-xs text-dim">A huchas{targets?.monthly_savings ? ` · obj. ${formatMoney(toNumber(targets.monthly_savings), currency, 0)}` : ""}</p>
            </div>
          </div>
          {targets?.monthly_savings ? <ProgressBar className="mt-3" value={pct(savedMonth, toNumber(targets.monthly_savings))} label="Ahorro del mes sobre objetivo" /> : null}
          {income === 0 && expense === 0 && <p className="mt-3 text-sm text-dim">Sin movimientos este mes. <QuickAddLink kind="money">Añadir el primero</QuickAddLink></p>}
        </Card>

        <Card>
          <CardHeader title="Últimos 6 meses" />
          {chart.some((c) => c.income || c.expense) ? <IncomeExpenseChart data={chart} currency={currency} /> : <p className="text-sm text-dim">Aún no hay meses con movimientos.</p>}
        </Card>

        <Card>
          <CardHeader title="Presupuestos" href="/finance/budgets" />
          {budgets.length === 0 ? (
            <p className="text-sm text-dim">Sin presupuestos. <Link href="/finance/budgets" className="font-medium text-fg underline decoration-line-hi underline-offset-4">Asigna uno a tus categorías</Link></p>
          ) : (
            <>
              {over.length > 0 && (
                <p className="mb-3 flex items-center gap-2 rounded-xl border border-bad/30 bg-bad/10 px-3 py-2 text-sm text-bad" role="status">
                  <AlertTriangle className="size-4 shrink-0" aria-hidden /> Superado en {over.map((o) => o.name).join(", ")}
                </p>
              )}
              <ul className="flex flex-col gap-3">
                {budgets.map((b) => (
                  <li key={b.id}>
                    <div className="mb-1 flex justify-between gap-2 text-sm">
                      <span className="truncate">{b.name}</span>
                      <span className="tabular shrink-0">{formatMoney(b.spent, currency, 0)} <span className="text-dim">/ {formatMoney(b.monthly_budget, currency, 0)}</span></span>
                    </div>
                    <ProgressBar value={pct(b.spent, b.monthly_budget)} color={b.spent > (b.monthly_budget ?? 0) ? "var(--color-bad)" : "var(--color-silver)"} label={`Presupuesto de ${b.name}`} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Card>
            <CardHeader title="Ahorro" icon={<PiggyBank className="size-3.5" />} href="/finance/savings" />
            <p className="tabular text-xl font-semibold">{formatMoney(totalSaved, currency, 0)}</p>
            <p className="text-xs text-dim">en {pots.length} huchas</p>
          </Card>
          <Card>
            <CardHeader title="Suscripciones" icon={<CalendarClock className="size-3.5" />} href="/finance/subscriptions" />
            <p className="tabular text-xl font-semibold">{formatMoney(subsMonthly, currency, 0)}<span className="text-sm text-dim">/mes</span></p>
            <p className="truncate text-xs text-dim">{upcoming.length ? `Próximo: ${upcoming[0].name} ${relativeDay(upcoming[0].next_charge_on!, today)}` : `${subs?.length ?? 0} activas`}</p>
          </Card>
        </div>
        {month !== current && <p className="px-1 text-xs text-dim">Mostrando {formatMonth(monthStart(from))}. El ahorro total y las suscripciones son siempre los actuales.</p>}
      </div>
    </>
  );
}
