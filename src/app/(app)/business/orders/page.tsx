import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PeriodNav } from "@/components/ui/list";
import { BizTabs, EditOrderButton, NewOrderButton, type Order } from "@/features/business/components";
import { CHANNEL_LABEL, ORDER_STATUS_LABEL } from "@/features/business/types";
import { DeleteButton } from "@/features/logging/delete-button";
import { getUserContext } from "@/features/profile/queries";
import { addDays, formatMonth, monthEnd, relativeDay } from "@/lib/dates";
import { formatMoney, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Pedidos" };

export default async function OrdersPage({ searchParams }: PageProps<"/business/orders">) {
  const { supabase, today, currency } = await getUserContext();
  const sp = await searchParams;
  const current = today.slice(0, 7);
  const month = typeof sp.month === "string" && /^\d{4}-\d{2}$/.test(sp.month) && sp.month <= current ? sp.month : current;
  const from = `${month}-01`;
  const to = monthEnd(from);
  const [{ data }, { data: prods }] = await Promise.all([
    supabase.from("biz_orders").select("id, ordered_on, order_number, channel, status, revenue, refunds, product_cost, shipping_cost, fees, note, biz_order_items(product_id, quantity)").gte("ordered_on", from).lte("ordered_on", to).order("ordered_on", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("biz_products").select("id, name, unit_cost, shipping_cost").eq("active", true).order("name"),
  ]);
  const products = (prods ?? []).map((p) => ({ id: p.id, name: p.name, unit_cost: p.unit_cost === null ? null : toNumber(p.unit_cost), shipping_cost: p.shipping_cost === null ? null : toNumber(p.shipping_cost) }));
  const orders: Order[] = (data ?? []).map((o) => ({
    id: o.id, ordered_on: o.ordered_on, order_number: o.order_number, channel: o.channel, status: o.status, note: o.note,
    revenue: toNumber(o.revenue), refunds: toNumber(o.refunds), product_cost: toNumber(o.product_cost), shipping_cost: toNumber(o.shipping_cost), fees: toNumber(o.fees),
    product_id: o.biz_order_items[0]?.product_id ?? null, quantity: o.biz_order_items[0]?.quantity ?? null,
  }));
  const counted = orders.filter((o) => ["paid", "fulfilled", "refunded"].includes(o.status));

  return (
    <>
      <PageHeader eyebrow="VSA Trends" title="Pedidos" />
      <BizTabs />
      <PeriodNav label={formatMonth(from)} prevHref={`/business/orders?month=${addDays(from, -1).slice(0, 7)}`} nextHref={month < current ? `/business/orders?month=${addDays(to, 1).slice(0, 7)}` : null} />
      <Card>
        <CardHeader title={`${counted.length} pedidos · ${formatMoney(counted.reduce((a, o) => a + o.revenue - o.refunds, 0), currency, 0)} netos`} action={<NewOrderButton products={products} today={today} />} />
        {orders.length === 0 ? (
          <EmptyState title="Sin pedidos este mes" text="Añádelos a mano. La importación automática desde Shopify llegará con la integración (preparada en la base de datos)." />
        ) : (
          <ul className="divide-y divide-line">
            {orders.map((o) => {
              const gross = o.revenue - o.refunds - o.product_cost - o.shipping_cost - o.fees;
              return (
                <li key={o.id} className="flex min-h-14 items-center gap-2 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px]">{o.order_number || "Pedido"} · {formatMoney(o.revenue, currency)}</p>
                    <p className="tabular truncate text-xs text-dim">
                      {relativeDay(o.ordered_on, today)} · {CHANNEL_LABEL[o.channel]} · {ORDER_STATUS_LABEL[o.status]}{o.refunds ? ` · reemb. ${formatMoney(o.refunds, currency)}` : ""}
                    </p>
                  </div>
                  <span className={`tabular shrink-0 text-right text-xs ${gross < 0 ? "text-bad" : "text-silver"}`}>bruto<br /><span className="text-sm font-semibold">{formatMoney(gross, currency)}</span></span>
                  <EditOrderButton order={o} products={products} today={today} />
                  <DeleteButton table="biz_orders" id={o.id} label={`pedido ${o.order_number ?? ""}`} />
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
