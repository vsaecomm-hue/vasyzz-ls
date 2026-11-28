import type { Metadata } from "next";
import { Apple, Droplet, Moon, Scale } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { List, PeriodNav, Row } from "@/components/ui/list";
import { ProgressBar } from "@/components/ui/progress";
import { HealthTabs } from "@/features/health/health-tabs";
import { DeleteButton } from "@/features/logging/delete-button";
import { QuickAddButton, QuickAddLink } from "@/features/logging/quick-buttons";
import { EntryRow, MealActions, type DiaryEntry } from "@/features/nutrition/diary";
import { MEAL_OPTIONS } from "@/features/nutrition/types";
import { getUserContext } from "@/features/profile/queries";
import { addDays, formatLongDate, formatShortDate, relativeDay } from "@/lib/dates";
import { formatDuration, formatNumber, pct, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Health" };

export default async function HealthPage({ searchParams }: PageProps<"/health">) {
  const { supabase, today, tz } = await getUserContext();
  const sp = await searchParams;
  const requested = typeof sp.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.day) ? sp.day : today;
  const day = requested > today ? today : requested;
  const isToday = day === today;

  const [food, water, weights, sleep, targets] = await Promise.all([
    supabase
      .from("food_entries")
      .select("id, meal, name, state, quantity, unit, unit_label, grams, kcal, protein_g, carbs_g, fat_g")
      .eq("eaten_on", day)
      .order("created_at"),
    supabase.from("water_logs").select("id, amount_ml, logged_at").eq("day", day).order("logged_at"),
    supabase.from("body_weights").select("id, measured_on, weight_kg, body_fat_pct").order("measured_on", { ascending: false }).limit(5),
    supabase.from("sleep_logs").select("id, night_of, duration_min, quality").order("night_of", { ascending: false }).limit(5),
    supabase.from("user_targets").select("kcal, protein_g, carbs_g, fat_g, water_ml").maybeSingle(),
  ]);

  const entries: DiaryEntry[] = (food.data ?? []).map((e) => ({
    ...e,
    quantity: toNumber(e.quantity), grams: toNumber(e.grams), kcal: toNumber(e.kcal),
    protein_g: toNumber(e.protein_g), carbs_g: toNumber(e.carbs_g), fat_g: toNumber(e.fat_g),
  }));
  const totals = entries.reduce((a, e) => ({ kcal: a.kcal + e.kcal, p: a.p + e.protein_g, c: a.c + e.carbs_g, f: a.f + e.fat_g }), { kcal: 0, p: 0, c: 0, f: 0 });
  const t = targets.data;
  const waterTotal = (water.data ?? []).reduce((a, w) => a + w.amount_ml, 0);
  const macros = [
    { l: "Proteína", v: totals.p, t: t?.protein_g, c: "var(--color-protein)" },
    { l: "Carbos", v: totals.c, t: t?.carbs_g, c: "var(--color-carbs)" },
    { l: "Grasas", v: totals.f, t: t?.fat_g, c: "var(--color-fat)" },
  ];

  return (
    <>
      <PageHeader eyebrow="Nutrición · cuerpo · descanso" title="Health" />
      <HealthTabs />
      <PeriodNav
        label={isToday ? `Hoy · ${formatShortDate(day)}` : formatLongDate(day)}
        prevHref={`/health?day=${addDays(day, -1)}`}
        nextHref={day < today ? `/health?day=${addDays(day, 1)}` : null}
      />

      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title="Resumen del día" icon={<Apple className="size-3.5 text-nutrition" />} action={<QuickAddButton kind="food" label="Añadir alimento" />} />
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="tabular text-[32px] font-semibold leading-none tracking-tight">{formatNumber(totals.kcal)}</p>
              <p className="mt-1 text-xs text-dim">kcal consumidas{t?.kcal ? ` de ${formatNumber(t.kcal)}` : ""}</p>
            </div>
            {t?.kcal ? (
              <div className="text-right">
                <p className="tabular text-xl font-semibold">{formatNumber(Math.abs(t.kcal - totals.kcal))}</p>
                <p className="text-xs text-dim">{t.kcal - totals.kcal >= 0 ? "restantes" : "por encima"}</p>
              </div>
            ) : null}
          </div>
          {t?.kcal ? <ProgressBar className="mt-3" value={pct(totals.kcal, t.kcal)} color="var(--color-nutrition)" label="Calorías sobre objetivo" /> : null}
          <div className="mt-4 grid grid-cols-3 gap-3">
            {macros.map((m) => (
              <div key={m.l}>
                <p className="tabular text-sm font-semibold">{formatNumber(m.v)}<span className="text-dim">{m.t ? ` / ${m.t}` : ""} g</span></p>
                <p className="mb-1.5 text-[11px] text-dim">{m.l}</p>
                <ProgressBar value={pct(m.v, m.t)} color={m.c} label={`${m.l} sobre objetivo`} />
              </div>
            ))}
          </div>
        </Card>

        {MEAL_OPTIONS.map(({ value, label }) => {
          const items = entries.filter((e) => e.meal === value);
          if (value === "other" && !items.length) return null;
          const kcal = items.reduce((a, e) => a + e.kcal, 0);
          return (
            <Card key={value}>
              <div className="mb-1 flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-silver">
                  {label}
                  {items.length > 0 && <span className="tabular ml-2 text-dim">{formatNumber(kcal)} kcal</span>}
                </h2>
                <MealActions day={day} prevDay={addDays(day, -1)} meal={value} label={label} hasEntries={items.length > 0} canWrite={day <= today} />
              </div>
              {items.length === 0 ? (
                <p className="py-2 text-sm text-dim">Vacío.{isToday && <> <QuickAddLink kind="food">Añadir alimento</QuickAddLink></>}</p>
              ) : (
                <ul className="divide-y divide-line">{items.map((e) => <EntryRow key={e.id} entry={e} day={day} today={today} />)}</ul>
              )}
            </Card>
          );
        })}

        <Card>
          <CardHeader title={`Agua · ${formatNumber(waterTotal / 1000, 2)} L${t?.water_ml ? ` de ${formatNumber(t.water_ml / 1000, 1)}` : ""}`} icon={<Droplet className="size-3.5 text-water" />} action={isToday ? <QuickAddButton kind="water" label="Registrar agua" /> : undefined} />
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

        <div className="grid grid-cols-2 gap-3">
          <Card>
            <CardHeader title="Peso" icon={<Scale className="size-3.5 text-silver" />} href="/health/body" />
            {(weights.data ?? []).length === 0 ? (
              <p className="text-sm text-dim">Sin registros.</p>
            ) : (
              <>
                <p className="tabular text-xl font-semibold">{formatNumber(toNumber(weights.data![0].weight_kg), 1)} <span className="text-sm text-dim">kg</span></p>
                <p className="text-xs text-dim">{relativeDay(weights.data![0].measured_on, today)}</p>
              </>
            )}
          </Card>
          <Card>
            <CardHeader title="Sueño" icon={<Moon className="size-3.5 text-sleep" />} action={<QuickAddButton kind="sleep" label="Registrar sueño" />} />
            {(sleep.data ?? []).length === 0 ? (
              <p className="text-sm text-dim">Sin registros.</p>
            ) : (
              <>
                <p className="tabular text-xl font-semibold">{formatDuration(sleep.data![0].duration_min)}</p>
                <p className="text-xs text-dim">noche del {relativeDay(sleep.data![0].night_of, today)}{sleep.data![0].quality ? ` · ${sleep.data![0].quality}/5` : ""}</p>
              </>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
