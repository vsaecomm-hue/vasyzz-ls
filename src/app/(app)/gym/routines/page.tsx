import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ListChecks } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { GymTabs } from "@/features/gym/gym-tabs";
import { StartWorkoutButton } from "@/features/gym/components";
import { NewRoutineForm } from "@/features/gym/routine-editor";
import { getUserContext } from "@/features/profile/queries";

export const metadata: Metadata = { title: "Rutinas" };

export default async function RoutinesPage() {
  const { supabase } = await getUserContext();
  const { data: routines } = await supabase
    .from("routines")
    .select("id, name, notes, routine_exercises(exercises(name))")
    .eq("archived", false)
    .order("position")
    .order("created_at");

  return (
    <>
      <PageHeader eyebrow="Gym" title="Rutinas" />
      <GymTabs />
      <div className="flex flex-col gap-3">
        <Card><NewRoutineForm /></Card>
        {!routines?.length ? (
          <Card><p className="text-sm text-dim">Aún no tienes rutinas. Crea una (p. ej. «Push», «Pierna») y añade sus ejercicios.</p></Card>
        ) : (
          routines.map((r) => (
            <Card key={r.id}>
              <Link href={`/gym/routines/${r.id}`} className="flex items-center gap-2">
                <ListChecks className="size-4 shrink-0 text-silver" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-semibold">{r.name}</span>
                  <span className="block truncate text-xs text-dim">{r.routine_exercises.map((x) => x.exercises?.name).join(" · ") || "Sin ejercicios"}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-dim" aria-hidden />
              </Link>
              {r.routine_exercises.length > 0 && <StartWorkoutButton routineId={r.id} label="Empezar" variant="secondary" size="sm" className="mt-3 w-full" />}
            </Card>
          ))
        )}
      </div>
    </>
  );
}
