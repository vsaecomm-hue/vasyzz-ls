import type { Metadata } from "next";
import Link from "next/link";
import { Briefcase, Megaphone } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { IncomeExpenseChart } from "@/components/charts/charts";
import { BizTabs } from "@/features/business/components";
import { PLATFORM_LABEL, sumBiz } from "@/features/business/types";
import { getUserContext } from "@/features/profile/queries";
import { addDays, addMonthsStart, formatMonth, monthEnd } from "@/lib/dates";
import { cn } from "@/lib/cn";
import { formatMoney, formatNumber, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "VSA Trends" };

const PERIODS = { month: "Este mes", prev: "Mes anterior", "30": "30 días", year: "Este año" } as const;
type Period = keyof typeof PERIODS;

export default async function BusinessPage({ searchParams }: PageProps<"/business">) {
  const { supabase, today, currency } = await getUserContext();
  const sp = await searchParams;
  const period: Period = typeof sp.p === "string" && sp.p in PERIODS ? (sp.p as Period) : "month";
  const thisMonth = `${today.slice(0, 7)}-01`;
  const [from, to] =
    period === "prev" ? [addMonthsStart(today, -1), addDays(thisMonth, -1)]
    : period === "30" ? [addDays(today, -29), today]
    : period === "year" ? [`${today.slice(0, 4)}-01-01`, today]
    : [thisMonth, today];
  const sixFrom = addMonthsStart(today, -5);

  const [{ data: rows }, { data: six }, { data: ads }] = await Promise.all([
    supabase.from("v_biz_daily").select("*").gte("day", from).lte("day", to),
    supabase.from("v_biz_daily").select("day, net_revenue, net_profit").gte("day", sixFrom).lte("day", monthEnd(thisMonth)),
    supabase.from("biz_ad_spend").select("platform, spend, impressions, clicks, purchases, attributed_revenue").gte("day", from).lte("day", to),
  ]);
  const t = sumBiz(rows ?? []);
  const margin = t.net_revenue > 0 ? (t.net_profit / t.net_revenue) * 100 : null;
  const mer = t.ad_spend > 0 ? t.net_revenue / t.ad_spend : null;
  const aov = t.orders > 0 ? t.net_revenue / t.orders : null;
  const cpa = t.orders > 0 && t.ad_spend > 0 ? t.ad_spend / t.orders : null;

  const platforms = new Map<string, { spend: number; impressions: number; clicks: number; purchases: number; revenue: number }>();
  for (const a of ads ?? []) {
    const p = platforms.get(a.platform) ?? { spend: 0, impressions: 0, clicks: 0, purchases: 0, revenue: 0 };
    p.spend += toNumber(a.spend); p.impressions += a.impressions ?? 0; p.clicks += a.clicks ?? 0; p.purchases += a.purchases ?? 0; p.revenue += toNumber(a.attributed_revenue);
    platforms.set(a.platform, p);
  }
  const chart = Array.from({ length: 6 }, (_, i) => {
    const m = addMonthsStart(sixFrom, i).slice(0, 7);
    const inM = (six ?? []).filter((r) => r.day!.startsWith(m));
    const name = formatMonth(`${m}-01`);
    return { key: m, label: name.slice(0, 3), title: name, income: inM.reduce((a, r) => a + toNumber(r.net_revenue), 0), expense: inM.reduce((a, r) => a + toNumber(r.net_profit), 0) };
  });
  const empty = t.orders === 0 && t.ad_spend === 0 && t.other_expenses === 0;
  const steps: { l: string; v: number; strong?: boolean; sign?: "-" }[] = [
    { l: "Facturación bruta", v: t.revenue },
    { l: "Reembolsos", v: t.refunds, sign: "-" },
    { l: "Facturación neta", v: t.net_revenue, strong: true },
    { l: "Coste de producto", v: t.cogs, sign: "-" },
    { l: "Envíos", v: t.shipping, sign: "-" },
    { l: "Comisiones", v: t.fees, sign: "-" },
    { l: "Beneficio bruto", v: t.gross_profit, strong: true },
    { l: "Publicidad", v: t.ad_spend, sign: "-" },
    { l: "Otros gastos", v: t.other_expenses, sign: "-" },
    { l: "Beneficio neto", v: t.net_profit, strong: true },
  ];

  return (
    <>
      <PageHeader eyebrow="Negocio · ecommerce" title="VSA Trends" />
      <BizTabs />
      <div className="no-scrollbar -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4" role="tablist" aria-label="Periodo">
        {(Object.keys(PERIODS) as Period[]).map((p) => (
          <Link key={p} href={`/business?p=${p}`} role="tab" aria-selected={p === period} className={cn("flex h-9 shrink-0 items-center rounded-xl px-3.5 text-sm font-medium", p === period ? "bg-fg text-bg" : "border border-line text-silver")}>
            {PERIODS[p]}
          </Link>
        ))}
      </div>

      {empty ? (
        <Card>
          <EmptyState icon={<Briefcase className="size-5" />} title="Sin datos en este periodo" text="Registra pedidos y el gasto diario de Meta y TikTok para ver la rentabilidad real." action={<Link href="/business/orders" className="text-sm font-medium underline decoration-line-hi underline-offset-4">Añadir pedidos</Link>} />
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <Card>
              <p className="tabular text-2xl font-semibold">{formatMoney(t.net_revenue, currency, 0)}</p>
              <p className="text-xs text-dim">Facturación neta · {t.orders} pedidos</p>
            </Card>
            <Card className={t.net_profit < 0 ? "border-bad/40" : undefined}>
              <p className={cn("tabular text-2xl font-semibold", t.net_profit < 0 && "text-bad")}>{formatMoney(t.net_profit, currency, 0)}</p>
              <p className="text-xs text-dim">Beneficio neto{margin !== null ? ` · margen ${formatNumber(margin, 1)} %` : ""}</p>
            </Card>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { l: "ROAS total (MER)", v: mer !== null ? `${formatNumber(mer, 2)}×` : "—" },
              { l: "Ticket medio", v: aov !== null ? formatMoney(aov, currency) : "—" },
              { l: "Coste por pedido", v: cpa !== null ? formatMoney(cpa, currency) : "—" },
            ].map((k) => (
              <Card key={k.l} className="p-3.5"><p className="tabular text-base font-semibold">{k.v}</p><p className="text-[11px] text-dim">{k.l}</p></Card>
            ))}
          </div>

          <Card>
            <CardHeader title="De facturación a beneficio" />
            <ul className="tabular text-sm">
              {steps.map((s) => (
                <li key={s.l} className={cn("flex justify-between py-1.5", s.strong ? "border-t border-line font-semibold" : "text-silver")}>
                  <span>{s.sign ? `− ${s.l}` : s.l}</span>
                  <span className={cn(s.strong && s.v < 0 && "text-bad")}>{formatMoney(s.v, currency)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-dim">La facturación no es beneficio: el beneficio neto descuenta producto, envío, comisiones, publicidad y otros gastos.</p>
          </Card>

          {platforms.size > 0 && (
            <Card>
              <CardHeader title="Publicidad por plataforma" icon={<Megaphone className="size-3.5" />} href="/business/ads" />
              <ul className="divide-y divide-line">
                {[...platforms.entries()].map(([k, p]) => (
                  <li key={k} className="py-2.5">
                    <div className="flex justify-between text-[15px]"><span>{PLATFORM_LABEL[k]}</span><span className="tabular font-semibold">{formatMoney(p.spend, currency)}</span></div>
                    <p className="tabular text-xs text-dim">
                      {p.revenue ? `ROAS atribuido ${formatNumber(p.revenue / p.spend, 2)}× · ` : ""}
                      {p.purchases ? `CPA ${formatMoney(p.spend / p.purchases, currency)} · ` : ""}
                      {p.impressions ? `CTR ${formatNumber((p.clicks / p.impressions) * 100, 2)} % · ` : ""}
                      {p.clicks ? `CPC ${formatMoney(p.spend / p.clicks, currency)}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-dim">ROAS atribuido = lo que dice cada plataforma. El ROAS total (MER) usa tus pedidos reales.</p>
            </Card>
          )}

          <Card>
            <CardHeader title="Últimos 6 meses" />
            <IncomeExpenseChart data={chart} currency={currency} aLabel="Facturación neta" bLabel="Beneficio neto" showBalance={false} />
          </Card>
        </div>
      )}
    </>
  );
}
