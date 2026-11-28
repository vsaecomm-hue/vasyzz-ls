import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/layout/page-header";
import { GymTabs } from "@/features/gym/gym-tabs";
import { getExerciseOptions } from "@/features/gym/queries";
import { RoutineEditor, type RoutineRow } from "@/features/gym/routine-editor";
import { getUserContext } from "@/features/profile/queries";

export const metadata: Metadata = { title: "Rutina" };

export default async function RoutinePage({ params }: PageProps<"/gym/routines/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase } = await getUserContext();
  const [{ data: routine }, { data: rows }, exercises] = await Promise.all([
    supabase.from("routines").select("id, name, notes, archived").eq("id", id).maybeSingle(),
    supabase
      .from("routine_exercises")
      .select("id, target_sets, target_reps_min, target_reps_max, rest_seconds, exercises(id, name, muscle_group)")
      .eq("routine_id", id)
      .order("position")
      .order("id"),
    getExerciseOptions(supabase),
  ]);
  if (!routine || routine.archived) notFound();
  const list: RoutineRow[] = (rows ?? []).map((r) => ({ ...r, exercise: r.exercises! }));
  return (
    <>
      <PageHeader eyebrow="Rutina" title={routine.name} />
      <GymTabs />
      <RoutineEditor routine={routine} rows={list} exercises={exercises} />
    </>
  );
}
