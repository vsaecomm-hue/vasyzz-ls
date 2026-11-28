import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { List, Row } from "@/components/ui/list";
import { BizTabs, EditCampaignButton, NewAdButton, NewCampaignButton } from "@/features/business/components";
import { PLATFORM_LABEL } from "@/features/business/types";
import { DeleteButton } from "@/features/logging/delete-button";
import { getUserContext } from "@/features/profile/queries";
import { addDays, relativeDay } from "@/lib/dates";
import { formatMoney, formatNumber, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Publicidad" };

export default async function AdsPage() {
  const { supabase, today, currency } = await getUserContext();
  const [{ data: rows }, { data: campaigns }, { data: products }] = await Promise.all([
    supabase.from("biz_ad_spend").select("id, platform, day, spend, impressions, clicks, purchases, attributed_revenue, biz_campaigns(name)").gte("day", addDays(today, -59)).order("day", { ascending: false }).order("platform"),
    supabase.from("biz_campaigns").select("id, platform, name, status, product_id").order("status").order("name"),
    supabase.from("biz_products").select("id, name").order("name"),
  ]);
  const camp = (campaigns ?? []).map((c) => ({ id: c.id, name: c.name, platform: c.platform }));
  const last30 = (rows ?? []).filter((r) => r.day > addDays(today, -30));
  const spend30 = last30.reduce((a, r) => a + toNumber(r.spend), 0);

  return (
    <>
      <PageHeader eyebrow="VSA Trends" title="Publicidad" />
      <BizTabs />
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title={`Gasto 30 días · ${formatMoney(spend30, currency)}`} action={<NewAdButton campaigns={camp} today={today} />} />
          {!rows?.length ? (
            <EmptyState title="Sin datos de anuncios" text="Registra cada día el gasto y resultados de Meta Ads y TikTok Ads (copiados del administrador de anuncios)." />
          ) : (
            <List>
              {rows.map((r) => {
                const spend = toNumber(r.spend);
                const rev = toNumber(r.attributed_revenue);
                return (
                  <Row key={r.id}
                    title={`${PLATFORM_LABEL[r.platform]}${r.biz_campaigns?.name ? ` · ${r.biz_campaigns.name}` : ""}`}
                    meta={[relativeDay(r.day, today), r.purchases ? `${r.purchases} compras` : null, rev && spend ? `ROAS ${formatNumber(rev / spend, 2)}×` : null, r.impressions && r.clicks ? `CTR ${formatNumber((r.clicks / r.impressions) * 100, 2)} %` : null].filter(Boolean).join(" · ")}
                    value={formatMoney(spend, currency)}
                    action={<DeleteButton table="biz_ad_spend" id={r.id} label="registro de publicidad" />} />
                );
              })}
            </List>
          )}
        </Card>
        <Card>
          <CardHeader title="Campañas" action={<NewCampaignButton products={products ?? []} />} />
          {!campaigns?.length ? <p className="text-sm text-dim">Opcional: crea campañas para desglosar el gasto por campaña.</p> : (
            <ul className="divide-y divide-line">
              {campaigns.map((c) => (
                <li key={c.id} className="flex min-h-12 items-center gap-2 py-1.5">
                  <span className="min-w-0 flex-1"><span className="block truncate text-[15px]">{c.name}</span><span className="block text-xs text-dim">{PLATFORM_LABEL[c.platform]} · {c.status === "active" ? "activa" : c.status === "paused" ? "pausada" : "finalizada"}</span></span>
                  <EditCampaignButton campaign={c} products={products ?? []} />
                  <DeleteButton table="biz_campaigns" id={c.id} label={c.name} />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <p className="px-1 text-xs text-dim">Conexión automática con Meta Ads y TikTok Ads: no activada. Requiere tu autorización expresa y credenciales de cada plataforma.</p>
      </div>
    </>
  );
}
