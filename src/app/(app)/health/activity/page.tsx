import type { Metadata } from "next";
import { Apple, Footprints, HeartPulse } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { List, Row } from "@/components/ui/list";
import { BarTrend } from "@/components/charts/charts";
import { CardioButton } from "@/features/activity/cardio-form";
import { CARDIO_LABEL, type CardioKind } from "@/features/activity/types";
import { HealthTabs } from "@/features/health/health-tabs";
import { DeleteButton } from "@/features/logging/delete-button";
import { QuickAddButton } from "@/features/logging/quick-buttons";
import { getUserContext } from "@/features/profile/queries";
import { addDays, formatShortDate, parseISODate, relativeDay } from "@/lib/dates";
import { formatDuration, formatNumber, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Actividad" };

export default async function ActivityPage() {
  const { supabase, today } = await getUserContext();
  const from = addDays(today, -29);
  const weekStart = addDays(today, 1 - (parseISODate(today).getUTCDay() || 7));

  const [{ data: days }, { data: cardio }, { data: targets }] = await Promise.all([
    supabase.from("activity_days").select("id, day, steps, distance_km, active_kcal, active_minutes, source").gte("day", from).lte("day", today).order("day"),
    supabase.from("cardio_sessions").select("id, day, kind, duration_min, distance_km, kcal, avg_hr, max_hr, note, source").order("day", { ascending: false }).order("created_at", { ascending: false }).limit(40),
    supabase.from("user_targets").select("steps").maybeSingle(),
  ]);

  const byDay = new Map((days ?? []).map((d) => [d.day, d]));
  const steps = Array.from({ length: 30 }, (_, i) => {
    const d = addDays(from, i);
    const r = byDay.get(d);
    return { key: d, label: d.slice(8), title: formatShortDate(d), value: r?.steps ?? null };
  });
  const withSteps = (days ?? []).filter((d) => d.steps !== null);
  const last7 = withSteps.filter((d) => d.day > addDays(today, -7));
  const avg7 = last7.length ? last7.reduce((a, d) => a + (d.steps ?? 0), 0) / last7.length : null;
  const weekCardio = (cardio ?? []).filter((c) => c.day >= weekStart && c.day <= today);
  const weekMin = weekCardio.reduce((a, c) => a + toNumber(c.duration_min), 0);
  const weekKm = weekCardio.reduce((a, c) => a + toNumber(c.distance_km), 0);

  return (
    <>
      <PageHeader eyebrow="Fitness" title="Actividad" />
      <HealthTabs />
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-3 gap-3">
          <Card className="p-3.5">
            <p className="tabular text-xl font-semibold">{formatNumber(avg7)}</p>
            <p className="text-[11px] text-dim">pasos/día · 7 d{last7.length && last7.length < 7 ? ` (${last7.length} días)` : ""}</p>
          </Card>
          <Card className="p-3.5">
            <p className="tabular text-xl font-semibold">{formatDuration(weekMin)}</p>
            <p className="text-[11px] text-dim">cardio esta semana</p>
          </Card>
          <Card className="p-3.5">
            <p className="tabular text-xl font-semibold">{formatNumber(weekKm, 1)}</p>
            <p className="text-[11px] text-dim">km esta semana</p>
          </Card>
        </div>

        <Card>
          <CardHeader title="Pasos · 30 días" icon={<Footprints className="size-3.5 text-activity" />} action={<QuickAddButton kind="activity" label="Registrar pasos" />} />
          {withSteps.length === 0 ? (
            <p className="text-sm text-dim">Sin pasos registrados en los últimos 30 días.</p>
          ) : (
            <>
              <BarTrend data={steps} target={targets?.steps ?? null} unit="pasos" color="var(--color-activity)" ariaLabel="Pasos de los últimos 30 días" />
              <p className="mt-2 text-xs text-dim">Días sin registro aparecen vacíos{targets?.steps ? ` · línea: objetivo ${formatNumber(targets.steps)}` : ""}.</p>
            </>
          )}
        </Card>

        <Card>
          <CardHeader title="Cardio" icon={<HeartPulse className="size-3.5 text-activity" />} action={<CardioButton today={today} />} />
          {!cardio?.length ? (
            <p className="text-sm text-dim">Sin sesiones de cardio.</p>
          ) : (
            <List>
              {cardio.map((c) => (
                <Row
                  key={c.id}
                  title={`${CARDIO_LABEL[c.kind as CardioKind]} · ${formatDuration(toNumber(c.duration_min))}`}
                  meta={[relativeDay(c.day, today), c.distance_km ? `${formatNumber(toNumber(c.distance_km), 2)} km` : null, c.avg_hr ? `FC ${c.avg_hr}${c.max_hr ? `/${c.max_hr}` : ""} ppm` : null, c.note].filter(Boolean).join(" · ")}
                  value={c.kcal ? `${formatNumber(c.kcal)} kcal` : undefined}
                  action={<DeleteButton table="cardio_sessions" id={c.id} label="sesión de cardio" />}
                />
              ))}
            </List>
          )}
        </Card>

        {withSteps.length > 0 && (
          <Card>
            <CardHeader title="Registro diario" />
            <List>
              {[...(days ?? [])].reverse().slice(0, 14).map((d) => (
                <Row
                  key={d.id}
                  title={d.steps !== null ? `${formatNumber(d.steps)} pasos` : "Actividad"}
                  meta={[relativeDay(d.day, today), d.distance_km ? `${formatNumber(toNumber(d.distance_km), 1)} km` : null, d.active_kcal ? `${d.active_kcal} kcal activas` : null, d.active_minutes ? `${d.active_minutes} min` : null, d.source === "manual" ? "manual" : "Apple Health"].filter(Boolean).join(" · ")}
                  action={<DeleteButton table="activity_days" id={d.id} label={`actividad del ${d.day}`} />}
                />
              ))}
            </List>
          </Card>
        )}

        <Card className="border-dashed">
          <CardHeader title="Apple Health" icon={<Apple className="size-3.5" />} />
          <p className="text-sm text-silver">
            Safari no puede leer Apple Health: Apple solo lo permite a apps nativas de iOS. VASYZZ LS ya guarda el origen de cada dato y evita
            duplicados por identificador externo, así que una futura app nativa podrá sincronizar pasos, entrenos, FC y sueño sin tocar tus registros manuales.
          </p>
          <p className="mt-2 text-xs text-dim">Estado: no conectado. Planificado tras la Fase 5.</p>
        </Card>
      </div>
    </>
  );
}
