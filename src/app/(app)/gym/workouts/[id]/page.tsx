import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PageHeader } from "@/components/layout/page-header";
import { GymTabs } from "@/features/gym/gym-tabs";
import { getExerciseOptions, getWorkoutDetail } from "@/features/gym/queries";
import { WorkoutLogger } from "@/features/gym/workout-logger";
import { getUserContext } from "@/features/profile/queries";
import { formatLongDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Entrenamiento" };

export default async function WorkoutPage({ params }: PageProps<"/gym/workouts/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { supabase } = await getUserContext();
  const [detail, exercises] = await Promise.all([getWorkoutDetail(supabase, id), getExerciseOptions(supabase)]);
  if (!detail) notFound();
  return (
    <>
      <PageHeader eyebrow={formatLongDate(detail.workout.performed_on)} title="Entreno" />
      <GymTabs />
      <WorkoutLogger workout={detail.workout} items={detail.items} exercises={exercises} />
    </>
  );
}
