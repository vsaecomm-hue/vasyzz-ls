import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PeriodNav } from "@/components/ui/list";
import { FinanceTabs, TransactionRow, type Txn } from "@/features/finance/components";
import { getCategories } from "@/features/finance/queries";
import { QuickAddButton, QuickAddLink } from "@/features/logging/quick-buttons";
import { getUserContext } from "@/features/profile/queries";
import { addDays, formatMonth, monthEnd, relativeDay } from "@/lib/dates";
import { formatMoney, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Movimientos" };

export default async function MovementsPage({ searchParams }: PageProps<"/finance/movements">) {
  const { supabase, today, currency } = await getUserContext();
  const sp = await searchParams;
  const current = today.slice(0, 7);
  const month = typeof sp.month === "string" && /^\d{4}-\d{2}$/.test(sp.month) && sp.month <= current ? sp.month : current;
  const kind = sp.kind === "income" || sp.kind === "expense" ? sp.kind : null;
  const cat = typeof sp.cat === "string" && /^[0-9a-f-]{36}$/.test(sp.cat) ? sp.cat : null;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 60) : "";
  const from = `${month}-01`;
  const to = monthEnd(from);

  let query = supabase
    .from("transactions")
    .select("id, kind, amount, occurred_on, description, category_id, subscription_id, finance_categories(name)")
    .gte("occurred_on", from)
    .lte("occurred_on", to)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (kind) query = query.eq("kind", kind);
  if (cat) query = query.eq("category_id", cat);
  if (q) query = query.ilike("description", `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
  const [{ data }, categories] = await Promise.all([query, getCategories(supabase)]);

  const txns: Txn[] = (data ?? []).map((t) => ({
    id: t.id, kind: t.kind, amount: toNumber(t.amount), occurred_on: t.occurred_on, description: t.description,
    category_id: t.category_id, category: t.finance_categories?.name ?? null, subscription: !!t.subscription_id,
  }));
  const total = txns.reduce((a, t) => a + (t.kind === "income" ? t.amount : -t.amount), 0);
  const qs = (m: string) => `/finance/movements?month=${m}${kind ? `&kind=${kind}` : ""}${cat ? `&cat=${cat}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <>
      <PageHeader eyebrow="Finanzas" title="Movimientos" />
      <FinanceTabs />
      <PeriodNav label={formatMonth(from)} prevHref={qs(addDays(from, -1).slice(0, 7))} nextHref={month < current ? qs(addDays(to, 1).slice(0, 7)) : null} />
      <form method="get" className="mb-3 grid grid-cols-2 gap-2" role="search" aria-label="Filtrar movimientos">
        <input type="hidden" name="month" value={month} />
        <select name="kind" defaultValue={kind ?? ""} aria-label="Tipo" className="h-11 rounded-xl border border-line bg-card px-3 text-fg">
          <option value="">Todos</option><option value="expense">Gastos</option><option value="income">Ingresos</option>
        </select>
        <select name="cat" defaultValue={cat ?? ""} aria-label="Categoría" className="h-11 rounded-xl border border-line bg-card px-3 text-fg">
          <option value="">Todas las categorías</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input name="q" defaultValue={q} placeholder="Buscar concepto…" aria-label="Buscar concepto" className="h-11 rounded-xl border border-line bg-card px-3 text-fg placeholder:text-dim" />
        <button type="submit" className="h-11 rounded-xl border border-line text-sm font-medium text-silver hover:text-fg">Filtrar</button>
      </form>
      <Card>
        <CardHeader title={`${txns.length} movimientos · ${total >= 0 ? "+" : "−"}${formatMoney(Math.abs(total), currency)}`} action={<QuickAddButton kind="money" label="Añadir movimiento" />} />
        {txns.length === 0 ? (
          <EmptyState title="Sin movimientos" text={kind || cat || q ? "Ninguno coincide con el filtro." : "Este mes aún no tiene movimientos."} action={<QuickAddLink kind="money">Añadir gasto o ingreso</QuickAddLink>} />
        ) : (
          <ul className="divide-y divide-line">
            {txns.map((t) => (
              <TransactionRow key={t.id} t={t} categories={categories} currency={currency} today={today}
                meta={[relativeDay(t.occurred_on, today), t.description ? t.category : null, t.subscription ? "suscripción" : null].filter(Boolean).join(" · ")} />
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
