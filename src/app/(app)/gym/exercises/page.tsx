import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { ExerciseLibrary, type LibraryExercise } from "@/features/gym/exercise-library";
import { GymTabs } from "@/features/gym/gym-tabs";
import { getExerciseOptions } from "@/features/gym/queries";
import { getUserContext } from "@/features/profile/queries";
import { toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Ejercicios" };

export default async function ExercisesPage() {
  const { supabase } = await getUserContext();
  const [options, { data: prs }] = await Promise.all([
    getExerciseOptions(supabase),
    supabase.from("v_exercise_prs").select("exercise_id, max_weight_kg, sessions"),
  ]);
  const pr = new Map((prs ?? []).map((p) => [p.exercise_id, p]));
  const list: LibraryExercise[] = options
    .map((o) => ({ ...o, maxWeight: pr.get(o.id)?.max_weight_kg != null ? toNumber(pr.get(o.id)!.max_weight_kg) : null, sessions: pr.get(o.id)?.sessions ?? 0 }))
    .sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name, "es"));
  return (
    <>
      <PageHeader eyebrow="Gym" title="Ejercicios" />
      <GymTabs />
      <Card><ExerciseLibrary exercises={list} /></Card>
    </>
  );
}
