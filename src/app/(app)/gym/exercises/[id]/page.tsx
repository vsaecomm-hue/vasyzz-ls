import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Trophy } from "lucide-react";
import { z } from "zod";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { ProgressionChart } from "@/components/charts/charts";
import { GymTabs } from "@/features/gym/gym-tabs";
import { EQUIPMENT_LABEL, MUSCLE_LABEL, SET_TYPE_LABEL, type Muscle, type SetType } from "@/features/gym/types";
import { getUserContext } from "@/features/profile/queries";
import { relativeDay } from "@/lib/dates";
import { formatNumber, toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Ejercicio" };

export default async function ExercisePage({ params }: PageProps<"/gym/exercises/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase, today } = await getUserContext();
  const [{ data: ex }, { data: sessions }, { data: pr }, { data: sets }] = await Promise.all([
    supabase.from("exercises").select("id, name, muscle_group, equipment, notes, user_id").eq("id", id).maybeSingle(),
    supabase.from("v_exercise_sessions").select("workout_id, performed_on, workout_name, top_weight_kg, best_e1rm_kg, volume_kg, work_sets, max_reps").eq("exercise_id", id).order("performed_on"),
    supabase.from("v_exercise_prs").select("max_weight_kg, best_e1rm_kg, max_reps, sessions").eq("exercise_id", id).maybeSingle(),
    supabase.from("workout_sets").select("workout_id, set_number, set_type, weight_kg, reps, rpe").eq("exercise_id", id).order("set_number"),
  ]);
  if (!ex) notFound();
  const list = sessions ?? [];
  const chart = list.map((s) => ({ day: s.performed_on!, e1rm: s.best_e1rm_kg === null ? null : toNumber(s.best_e1rm_kg), top: s.top_weight_kg === null ? null : toNumber(s.top_weight_kg) }));
  const setsBy = new Map<string, NonNullable<typeof sets>>();
  for (const s of sets ?? []) setsBy.set(s.workout_id, [...(setsBy.get(s.workout_id) ?? []), s]);

  return (
    <>
      <PageHeader eyebrow={`${MUSCLE_LABEL[ex.muscle_group as Muscle]}${ex.equipment ? ` · ${EQUIPMENT_LABEL[ex.equipment as keyof typeof EQUIPMENT_LABEL]}` : ""}`} title={ex.name} />
      <GymTabs />
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-3 gap-3">
          {[
            { l: "peso máximo", v: pr?.max_weight_kg != null ? `${formatNumber(toNumber(pr.max_weight_kg), 1)} kg` : "—" },
            { l: "1RM estimado", v: pr?.best_e1rm_kg != null ? `${formatNumber(toNumber(pr.best_e1rm_kg), 1)} kg` : "—" },
            { l: "sesiones", v: String(pr?.sessions ?? 0) },
          ].map((m) => (
            <Card key={m.l} className="p-3.5">
              <p className="tabular text-lg font-semibold">{m.v}</p>
              <p className="text-[11px] text-dim">{m.l}</p>
            </Card>
          ))}
        </div>
        <Card>
          <CardHeader title="Progresión" icon={<Trophy className="size-3.5" />} />
          {chart.filter((c) => c.e1rm !== null || c.top !== null).length > 1 ? (
            <>
              <ProgressionChart data={chart} />
              <p className="mt-2 text-xs text-dim">1RM estimado con la fórmula de Epley (series de 1–12 reps, sin calentamientos).</p>
            </>
          ) : (
            <p className="text-sm text-dim">Registra este ejercicio en al menos dos sesiones para ver la progresión.</p>
          )}
        </Card>
        <Card>
          <CardHeader title="Historial" />
          {!list.length ? (
            <p className="text-sm text-dim">Sin series registradas.</p>
          ) : (
            <ul className="divide-y divide-line">
              {[...list].reverse().map((s) => (
                <li key={s.workout_id} className="py-2.5">
                  <Link href={`/gym/workouts/${s.workout_id}`} className="flex min-h-11 items-center justify-between gap-2">
                    <span className="truncate text-[15px]">{s.workout_name} · <span className="text-dim">{relativeDay(s.performed_on!, today)}</span></span>
                    <span className="tabular shrink-0 text-xs text-dim">{formatNumber(toNumber(s.volume_kg))} kg vol.</span>
                  </Link>
                  <p className="tabular mt-1 text-sm text-silver">
                    {(setsBy.get(s.workout_id!) ?? []).map((x) => `${x.set_type !== "normal" ? `${SET_TYPE_LABEL[x.set_type as SetType]} ` : ""}${x.weight_kg !== null ? formatNumber(toNumber(x.weight_kg), 2) : "PC"}×${x.reps}`).join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
