import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress";
import { CategoryActions, FinanceTabs, NewCategoryButton } from "@/features/finance/components";
import { getCategories } from "@/features/finance/queries";
import { getUserContext } from "@/features/profile/queries";
import { formatMonth, monthEnd } from "@/lib/dates";
import { formatMoney, pct, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Presupuestos" };

export default async function BudgetsPage() {
  const { supabase, today, currency } = await getUserContext();
  const from = `${today.slice(0, 7)}-01`;
  const [categories, { data: txns }] = await Promise.all([
    getCategories(supabase),
    supabase.from("transactions").select("kind, amount, category_id").gte("occurred_on", from).lte("occurred_on", monthEnd(from)),
  ]);
  const by = new Map<string, number>();
  for (const t of txns ?? []) if (t.category_id) by.set(t.category_id, (by.get(t.category_id) ?? 0) + toNumber(t.amount));
  const totalBudget = categories.reduce((a, c) => a + (c.kind === "expense" ? (c.monthly_budget ?? 0) : 0), 0);

  return (
    <>
      <PageHeader eyebrow={`Finanzas · ${formatMonth(from)}`} title="Presupuestos" />
      <FinanceTabs />
      <div className="flex flex-col gap-3">
        {(["expense", "income"] as const).map((kind) => (
          <Card key={kind}>
            <CardHeader title={kind === "expense" ? `Gastos${totalBudget ? ` · presupuesto ${formatMoney(totalBudget, currency, 0)}/mes` : ""}` : "Ingresos"} action={kind === "expense" ? <NewCategoryButton /> : undefined} />
            <ul className="divide-y divide-line">
              {categories.filter((c) => c.kind === kind).map((c) => {
                const spent = by.get(c.id) ?? 0;
                const overBudget = c.monthly_budget !== null && spent > c.monthly_budget;
                return (
                  <li key={c.id} className="py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px]">{c.name}</p>
                        <p className="tabular text-xs text-dim">
                          {formatMoney(spent, currency)} este mes{c.monthly_budget ? ` · presupuesto ${formatMoney(c.monthly_budget, currency, 0)}` : kind === "expense" ? " · sin presupuesto" : ""}
                          {overBudget ? " · superado" : ""}
                        </p>
                      </div>
                      <CategoryActions category={c} />
                    </div>
                    {c.monthly_budget ? <ProgressBar className="mt-2" value={pct(spent, c.monthly_budget)} color={overBudget ? "var(--color-bad)" : "var(--color-silver)"} label={`Presupuesto de ${c.name}`} /> : null}
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}
