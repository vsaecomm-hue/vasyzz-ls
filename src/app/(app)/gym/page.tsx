import type { Metadata } from "next";
import { Dumbbell } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { List, Row } from "@/components/ui/list";
import { EmptyState } from "@/components/ui/empty-state";
import { DeleteButton } from "@/features/logging/delete-button";
import { QuickAddButton, QuickAddLink } from "@/features/logging/quick-buttons";
import { getUserContext } from "@/features/profile/queries";
import { addDays, monthStart, parseISODate, relativeDay } from "@/lib/dates";
import { formatDuration } from "@/lib/format";

export const metadata: Metadata = { title: "Gym" };

export default async function GymPage() {
  const { supabase, today } = await getUserContext();
  const isoDow = parseISODate(today).getUTCDay() || 7;
  const weekStart = addDays(today, 1 - isoDow);

  const [{ data: workouts }, { data: targets }] = await Promise.all([
    supabase.from("workouts").select("id, name, performed_on, duration_min, notes").order("performed_on", { ascending: false }).order("created_at", { ascending: false }).limit(40),
    supabase.from("user_targets").select("workouts_per_week").maybeSingle(),
  ]);
  const list = workouts ?? [];
  const week = list.filter((w) => w.performed_on >= weekStart && w.performed_on <= today).length;
  const month = list.filter((w) => w.performed_on >= monthStart(today) && w.performed_on <= today).length;

  return (
    <>
      <PageHeader eyebrow="Entrenamiento" title="Gym" />
      <div className="mb-3 grid grid-cols-2 gap-3">
        <Card>
          <p className="tabular text-[28px] font-semibold leading-tight">
            {week}
            {targets?.workouts_per_week ? <span className="text-base text-dim"> / {targets.workouts_per_week}</span> : null}
          </p>
          <p className="text-xs text-dim">esta semana</p>
        </Card>
        <Card>
          <p className="tabular text-[28px] font-semibold leading-tight">{month}</p>
          <p className="text-xs text-dim">este mes</p>
        </Card>
      </div>
      <Card>
        <CardHeader title="Historial" icon={<Dumbbell className="size-3.5 text-activity" />} action={<QuickAddButton kind="workout" label="Registrar entrenamiento" />} />
        {list.length === 0 ? (
          <EmptyState
            icon={<Dumbbell className="size-5" />}
            title="Sin entrenamientos"
            text="Registra tu primera sesión."
            action={<QuickAddLink kind="workout">Registrar entrenamiento</QuickAddLink>}
          />
        ) : (
          <List>
            {list.map((w) => (
              <Row
                key={w.id}
                title={w.name}
                meta={[relativeDay(w.performed_on, today), w.notes].filter(Boolean).join(" · ")}
                value={w.duration_min ? formatDuration(w.duration_min) : undefined}
                action={<DeleteButton table="workouts" id={w.id} label={w.name} />}
              />
            ))}
          </List>
        )}
      </Card>
      <p className="mt-4 px-1 text-xs text-dim">
        Rutinas, biblioteca de ejercicios, series, cargas, récords y gráficos de progresión: Fase 2.
      </p>
    </>
  );
}
