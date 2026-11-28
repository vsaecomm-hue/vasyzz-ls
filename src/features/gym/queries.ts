import "server-only";
import type { ServerClient } from "@/lib/supabase/server";
import { toNumber } from "@/lib/format";
import { formatShortDate } from "@/lib/dates";
import type { ExerciseOption } from "./components";
import type { LoggerItem, LoggerWorkout, LoggedSet } from "./workout-logger";
import type { SetType } from "./types";

export async function getExerciseOptions(supabase: ServerClient): Promise<ExerciseOption[]> {
  const { data } = await supabase.from("exercises").select("id, name, muscle_group, equipment, user_id").order("name");
  return (data ?? []).map((e) => ({ id: e.id, name: e.name, muscle_group: e.muscle_group, equipment: e.equipment, custom: e.user_id !== null }));
}

export async function getWorkoutDetail(supabase: ServerClient, id: string): Promise<{ workout: LoggerWorkout; items: LoggerItem[] } | null> {
  const { data: w } = await supabase
    .from("workouts")
    .select("id, name, notes, status, started_at, performed_on, duration_min, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!w) return null;

  const [{ data: wes }, { data: sets }] = await Promise.all([
    supabase
      .from("workout_exercises")
      .select("id, position, target_sets, target_reps_min, target_reps_max, rest_seconds, exercises(id, name, muscle_group)")
      .eq("workout_id", id)
      .order("position")
      .order("created_at"),
    supabase.from("workout_sets").select("id, workout_exercise_id, set_number, set_type, weight_kg, reps, rpe").eq("workout_id", id).order("set_number"),
  ]);

  const exerciseIds = (wes ?? []).map((we) => we.exercises!.id);
  // Last completed session of each exercise (for "Última vez" + prefill).
  const { data: history } = exerciseIds.length
    ? await supabase
        .from("workout_sets")
        .select("exercise_id, workout_id, set_number, set_type, weight_kg, reps, workouts!inner(performed_on, status, created_at)")
        .in("exercise_id", exerciseIds)
        .neq("workout_id", id)
        .eq("workouts.status", "done")
        // "Last time" = sessions on or before this workout's date (not later ones).
        .lte("workouts.performed_on", w.performed_on)
        .order("performed_on", { referencedTable: "workouts", ascending: false })
        .limit(400)
    : { data: [] };

  const lastByExercise = new Map<string, { workoutId: string; date: string; sets: { weight_kg: number | null; reps: number | null; set_type: string; n: number }[] }>();
  for (const h of history ?? []) {
    // Same-day sessions only count if they were started before this one.
    if (h.workouts.performed_on === w.performed_on && h.workouts.created_at >= w.created_at) continue;
    const date = h.workouts.performed_on;
    const cur = lastByExercise.get(h.exercise_id);
    if (!cur || date > cur.date) lastByExercise.set(h.exercise_id, { workoutId: h.workout_id, date, sets: [] });
    const entry = lastByExercise.get(h.exercise_id)!;
    if (entry.workoutId === h.workout_id) entry.sets.push({ weight_kg: h.weight_kg === null ? null : toNumber(h.weight_kg), reps: h.reps, set_type: h.set_type, n: h.set_number });
  }

  const items: LoggerItem[] = (wes ?? []).map((we) => {
    const last = lastByExercise.get(we.exercises!.id);
    return {
      weId: we.id,
      exercise: we.exercises!,
      target_sets: we.target_sets,
      target_reps_min: we.target_reps_min,
      target_reps_max: we.target_reps_max,
      rest_seconds: we.rest_seconds,
      sets: (sets ?? [])
        .filter((s) => s.workout_exercise_id === we.id)
        .map((s): LoggedSet => ({ id: s.id, set_number: s.set_number, set_type: s.set_type as SetType, weight_kg: s.weight_kg === null ? null : toNumber(s.weight_kg), reps: s.reps, rpe: s.rpe === null ? null : toNumber(s.rpe) })),
      last: last ? { date: formatShortDate(last.date), sets: last.sets.sort((a, b) => a.n - b.n) } : null,
    };
  });

  const workout: LoggerWorkout = {
    id: w.id, name: w.name, notes: w.notes, status: w.status as LoggerWorkout["status"],
    started_at: w.started_at, performed_on: w.performed_on, duration_min: w.duration_min,
  };
  return { workout, items };
}
