import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { DeleteButton } from "@/features/logging/delete-button";
import { CYCLE_LABEL, ChargeButton, EditSubscriptionButton, FinanceTabs, NewSubscriptionButton, type Subscription } from "@/features/finance/components";
import { getCategories, monthlyEquivalent } from "@/features/finance/queries";
import { getUserContext } from "@/features/profile/queries";
import { addDays, relativeDay } from "@/lib/dates";
import { formatMoney, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Suscripciones" };

export default async function SubscriptionsPage() {
  const { supabase, today, currency } = await getUserContext();
  const [{ data }, categories] = await Promise.all([
    supabase.from("subscriptions").select("id, name, amount, billing_cycle, next_charge_on, last_charged_on, category_id, active").order("active", { ascending: false }).order("next_charge_on", { nullsFirst: false }),
    getCategories(supabase),
  ]);
  const subs: Subscription[] = (data ?? []).map((s) => ({ ...s, amount: toNumber(s.amount) }));
  const active = subs.filter((s) => s.active);
  const monthly = active.reduce((a, s) => a + monthlyEquivalent(s.amount, s.billing_cycle), 0);

  return (
    <>
      <PageHeader eyebrow="Finanzas" title="Suscripciones" />
      <FinanceTabs />
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Card><p className="tabular text-2xl font-semibold">{formatMoney(monthly, currency)}</p><p className="text-xs text-dim">al mes ({active.length} {active.length === 1 ? "activa" : "activas"})</p></Card>
          <Card><p className="tabular text-2xl font-semibold">{formatMoney(monthly * 12, currency, 0)}</p><p className="text-xs text-dim">al año</p></Card>
        </div>
        <Card>
          <CardHeader title="Tus suscripciones" action={<NewSubscriptionButton categories={categories} today={today} />} />
          {subs.length === 0 ? (
            <EmptyState title="Sin suscripciones" text="Añade Spotify, Shopify, el gimnasio… para ver cuánto pagas al mes y registrar cada cobro con un toque." />
          ) : (
            <ul className="divide-y divide-line">
              {subs.map((s) => {
                const due = s.active && s.next_charge_on !== null && s.next_charge_on <= today;
                return (
                  <li key={s.id} className={`py-3 ${s.active ? "" : "opacity-60"}`}>
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px]">{s.name}{s.active ? "" : " · pausada"}</p>
                        <p className="tabular text-xs text-dim">
                          {formatMoney(s.amount, currency)} {CYCLE_LABEL[s.billing_cycle]}
                          {s.next_charge_on ? ` · ${due ? "toca cobro" : "próximo"} ${relativeDay(s.next_charge_on, today)}` : ""}
                          {s.last_charged_on ? ` · último ${relativeDay(s.last_charged_on, today)}` : ""}
                        </p>
                      </div>
                      <EditSubscriptionButton sub={s} categories={categories} today={today} />
                      <DeleteButton table="subscriptions" id={s.id} label={s.name} />
                    </div>
                    {/* Charge only when due within a week: after charging, the next date moves on and the button hides (no accidental double charge). */}
                    {s.active && (!s.next_charge_on || s.next_charge_on <= addDays(today, 7)) && <div className="mt-2"><ChargeButton sub={s} /></div>}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-3 text-xs text-dim">«Registrar cobro» crea el gasto en Movimientos y avanza la fecha del siguiente. No se conecta a tu banco.</p>
        </Card>
      </div>
    </>
  );
}
