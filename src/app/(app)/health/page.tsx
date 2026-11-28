import type { Metadata } from "next";
import { Apple, Droplet, Moon, Scale } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { List, PeriodNav, Row } from "@/components/ui/list";
import { EmptyState } from "@/components/ui/empty-state";
import { DeleteButton } from "@/features/logging/delete-button";
import { QuickAddButton, QuickAddLink } from "@/features/logging/quick-buttons";
import { getUserContext } from "@/features/profile/queries";
import { addDays, formatLongDate, formatShortDate, relativeDay } from "@/lib/dates";
import { formatDuration, formatNumber, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Health" };

const MEALS = [
  { key: "breakfast", label: "Desayuno" },
  { key: "lunch", label: "Comida" },
  { key: "snack", label: "Merienda" },
  { key: "dinner", label: "Cena" },
  { key: "other", label: "Otros" },
] as const;
const STATE_LABEL = { raw: "crudo", cooked: "cocinado", na: null } as const;

export default async function HealthPage({ searchParams }: PageProps<"/health">) {
  const { supabase, today, tz } = await getUserContext();
  const sp = await searchParams;
  const requested = typeof sp.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.day) ? sp.day : today;
  const day = requested > today ? today : requested;

  const [food, water, weights, sleep, targets] = await Promise.all([
    supabase.from("food_entries").select("id, meal, name, state, grams, kcal, protein_g, carbs_g, fat_g").eq("eaten_on", day).order("created_at"),
    supabase.from("water_logs").select("id, amount_ml, logged_at").eq("day", day).order("logged_at"),
    supabase.from("body_weights").select("id, measured_on, weight_kg, body_fat_pct").order("measured_on", { ascending: false }).limit(10),
    supabase.from("sleep_logs").select("id, night_of, duration_min, quality").order("night_of", { ascending: false }).limit(7),
    supabase.from("user_targets").select("kcal, protein_g").maybeSingle(),
  ]);

  const entries = food.data ?? [];
  const totals = entries.reduce(
    (a, e) => ({ kcal: a.kcal + toNumber(e.kcal), p: a.p + toNumber(e.protein_g), c: a.c + toNumber(e.carbs_g), f: a.f + toNumber(e.fat_g) }),
    { kcal: 0, p: 0, c: 0, f: 0 },
  );
  const waterTotal = (water.data ?? []).reduce((a, w) => a + w.amount_ml, 0);
  const kcalTarget = targets.data?.kcal ?? null;

  return (
    <>
      <PageHeader eyebrow="Nutrición · cuerpo · descanso" title="Health" />
      <PeriodNav
        label={day === today ? `Hoy · ${formatShortDate(day)}` : formatLongDate(day)}
        prevHref={`/health?day=${addDays(day, -1)}`}
        nextHref={day < today ? `/health?day=${addDays(day, 1)}` : null}
      />

      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title="Nutrición" icon={<Apple className="size-3.5 text-nutrition" />} action={day === today ? <QuickAddButton kind="food" label="Añadir comida" /> : undefined} />
          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              { l: "kcal", v: formatNumber(totals.kcal), sub: kcalTarget ? `de ${formatNumber(kcalTarget)}` : "" },
              { l: "Proteína", v: `${formatNumber(totals.p)} g`, sub: "" },
              { l: "Carbos", v: `${formatNumber(totals.c)} g`, sub: "" },
              { l: "Grasas", v: `${formatNumber(totals.f)} g`, sub: "" },
            ].map((m) => (
              <div key={m.l} className="rounded-xl bg-card-hi px-1 py-2.5">
                <p className="tabular text-[15px] font-semibold">{m.v}</p>
                <p className="text-[11px] text-dim">{m.sub || m.l}</p>
              </div>
            ))}
          </div>

          {entries.length === 0 ? (
            <EmptyState title="Sin comidas este día" text="Registra lo que comes para ver calorías y macros." />
          ) : (
            MEALS.map(({ key, label }) => {
              const items = entries.filter((e) => e.meal === key);
              if (!items.length) return null;
              const kcal = items.reduce((a, e) => a + toNumber(e.kcal), 0);
              return (
                <div key={key} className="mt-4">
                  <p className="flex justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-silver">
                    {label}
                    <span className="tabular">{formatNumber(kcal)} kcal</span>
                  </p>
                  <List>
                    {items.map((e) => (
                      <Row
                        key={e.id}
                        title={e.name}
                        meta={`${formatNumber(toNumber(e.grams))} g${STATE_LABEL[e.state] ? ` ${STATE_LABEL[e.state]}` : ""} · P ${formatNumber(toNumber(e.protein_g))} · C ${formatNumber(toNumber(e.carbs_g))} · G ${formatNumber(toNumber(e.fat_g))}`}
                        value={`${formatNumber(toNumber(e.kcal))} kcal`}
                        action={<DeleteButton table="food_entries" id={e.id} label={e.name} />}
                      />
                    ))}
                  </List>
                </div>
              );
            })
          )}
        </Card>

        <Card>
          <CardHeader title={`Agua · ${formatNumber(waterTotal / 1000, 2)} L`} icon={<Droplet className="size-3.5 text-water" />} action={day === today ? <QuickAddButton kind="water" label="Registrar agua" /> : undefined} />
          {(water.data ?? []).length === 0 ? (
            <p className="text-sm text-dim">Sin registros de agua este día.</p>
          ) : (
            <List>
              {(water.data ?? []).map((w) => (
                <Row
                  key={w.id}
                  title={`${w.amount_ml} ml`}
                  meta={new Date(w.logged_at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: tz })}
                  action={<DeleteButton table="water_logs" id={w.id} label={`${w.amount_ml} ml de agua`} />}
                />
              ))}
            </List>
          )}
        </Card>

        <Card>
          <CardHeader title="Peso · últimos registros" icon={<Scale className="size-3.5 text-silver" />} action={<QuickAddButton kind="weight" label="Registrar peso" />} />
          {(weights.data ?? []).length === 0 ? (
            <p className="text-sm text-dim">
              Aún no hay pesos. <QuickAddLink kind="weight">Registrar el primero</QuickAddLink>
            </p>
          ) : (
            <List>
              {(weights.data ?? []).map((w) => (
                <Row
                  key={w.id}
                  title={`${formatNumber(toNumber(w.weight_kg), 2)} kg`}
                  meta={`${relativeDay(w.measured_on, today)}${w.body_fat_pct ? ` · ${formatNumber(toNumber(w.body_fat_pct), 1)} % grasa` : ""}`}
                  action={<DeleteButton table="body_weights" id={w.id} label={`peso del ${w.measured_on}`} />}
                />
              ))}
            </List>
          )}
          <p className="mt-3 text-xs text-dim">Medidas, fotos de progreso y comparativas: Fase 2 (Body Tracker).</p>
        </Card>

        <Card>
          <CardHeader title="Sueño · últimas noches" icon={<Moon className="size-3.5 text-sleep" />} action={<QuickAddButton kind="sleep" label="Registrar sueño" />} />
          {(sleep.data ?? []).length === 0 ? (
            <p className="text-sm text-dim">Sin registros de sueño.</p>
          ) : (
            <List>
              {(sleep.data ?? []).map((s) => (
                <Row key={s.id} title={formatDuration(s.duration_min)} meta={`Noche del ${relativeDay(s.night_of, today)}`} value={s.quality ? `${s.quality}/5` : "—"} />
              ))}
            </List>
          )}
        </Card>
      </div>
    </>
  );
}
