"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getActionContext } from "@/features/profile/queries";
import { authedClient } from "@/lib/auth";
import { type ActionResult, fail, formToObject, handleError, ok, zClientId, zNum, zOptNum, zodFail } from "@/lib/actions";
import { MUSCLES, EQUIPMENT, e1rm } from "./types";

const refresh = () => revalidatePath("/", "layout");
const id = z.uuid();

// ---------------------------------------------------------------------------
// Workouts
// ---------------------------------------------------------------------------
export async function startWorkout(input: { routineId?: string; fromWorkoutId?: string; name?: string; clientId: string }) {
  const p = z
    .object({ routineId: id.optional(), fromWorkoutId: id.optional(), name: z.string().max(80).optional(), clientId: zClientId })
    .safeParse(input);
  if (!p.success) return fail("Solicitud no válida");
  let workoutId: string;
  try {
    const { supabase, today } = await getActionContext();
    const { data: active } = await supabase.from("workouts").select("id").eq("status", "in_progress").limit(1).maybeSingle();
    if (active) return fail("Ya tienes un entrenamiento en curso. Termínalo antes de empezar otro.", { workout: active.id });
    const { data, error } = await supabase.rpc("start_workout", {
      p_name: p.data.name ?? "",
      p_day: today,
      p_routine_id: p.data.routineId ?? null,
      p_from_workout_id: p.data.fromWorkoutId ?? null,
      p_client_id: p.data.clientId,
    } as never);
    if (error) throw error;
    workoutId = data as string;
  } catch (e) {
    return handleError(e);
  }
  refresh();
  redirect(`/gym/workouts/${workoutId}`);
}

export async function finishWorkout(workoutId: string): Promise<ActionResult> {
  if (!id.safeParse(workoutId).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    const { data: w } = await supabase.from("workouts").select("started_at, status").eq("id", workoutId).maybeSingle();
    if (!w) return fail("El entrenamiento ya no existe.");
    const { count } = await supabase.from("workout_sets").select("id", { count: "exact", head: true }).eq("workout_id", workoutId);
    if (!count) return fail("Registra al menos una serie antes de terminar (o elimina el entrenamiento).");
    const end = new Date();
    const minutes = w.started_at ? Math.max(1, Math.round((end.getTime() - new Date(w.started_at).getTime()) / 60000)) : null;
    const { error } = await supabase
      .from("workouts")
      .update({ status: "done", ended_at: end.toISOString(), duration_min: minutes !== null ? Math.min(minutes, 600) : null })
      .eq("id", workoutId);
    if (error) throw error;
    refresh();
    return ok("Entrenamiento guardado");
  } catch (e) {
    return handleError(e);
  }
}

export async function renameWorkout(workoutId: string, name: string, notes: string): Promise<ActionResult> {
  const p = z.object({ id, name: z.string().trim().min(1).max(80), notes: z.string().max(1000) }).safeParse({ id: workoutId, name, notes });
  if (!p.success) return fail("Nombre no válido");
  try {
    const { supabase } = await authedClient();
    const { error } = await supabase.from("workouts").update({ name: p.data.name, notes: p.data.notes || null }).eq("id", workoutId);
    if (error) throw error;
    refresh();
    return ok("Guardado");
  } catch (e) {
    return handleError(e);
  }
}

export async function addWorkoutExercise(workoutId: string, exerciseId: string): Promise<ActionResult> {
  if (!id.safeParse(workoutId).success || !id.safeParse(exerciseId).success) return fail("Solicitud no válida");
  try {
    const { user, supabase } = await authedClient();
    const { data: last } = await supabase.from("workout_exercises").select("position").eq("workout_id", workoutId).order("position", { ascending: false }).limit(1).maybeSingle();
    const { error } = await supabase
      .from("workout_exercises")
      .insert({ user_id: user.id, workout_id: workoutId, exercise_id: exerciseId, position: (last?.position ?? -1) + 1 });
    if (error) throw error;
    refresh();
    return ok("Ejercicio añadido");
  } catch (e) {
    return handleError(e);
  }
}

export async function removeWorkoutExercise(workoutExerciseId: string): Promise<ActionResult> {
  if (!id.safeParse(workoutExerciseId).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    const { error } = await supabase.from("workout_exercises").delete().eq("id", workoutExerciseId);
    if (error) throw error;
    refresh();
    return ok("Ejercicio quitado (y sus series)");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Sets
// ---------------------------------------------------------------------------
const setSchema = z.object({
  client_id: zClientId,
  workout_exercise_id: id,
  weight_kg: zOptNum(0, 1000, "0–1000 kg"),
  reps: zNum(0, 500, "0–500").pipe(z.number().int("Reps enteras")),
  rpe: zOptNum(1, 10, "RPE 1–10"),
  set_type: z.enum(["warmup", "normal", "dropset", "failure"]).default("normal"),
  rest_seconds: zOptNum(0, 1800).pipe(z.number().int().optional()),
});

export async function logSet(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = setSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  try {
    const { user, supabase } = await authedClient();
    const { data: we } = await supabase.from("workout_exercises").select("workout_id, exercise_id, position").eq("id", v.workout_exercise_id).maybeSingle();
    if (!we) return fail("El ejercicio ya no está en este entrenamiento.");

    // Previous best (other workouts) to flag a personal record honestly.
    const { data: prev } = await supabase
      .from("v_exercise_sessions")
      .select("best_e1rm_kg, top_weight_kg, workout_id")
      .eq("exercise_id", we.exercise_id)
      .neq("workout_id", we.workout_id);
    const { data: same } = await supabase
      .from("workout_sets")
      .select("set_number, weight_kg, reps, set_type")
      .eq("workout_exercise_id", v.workout_exercise_id)
      .order("set_number", { ascending: false });

    const nextNumber = (same?.[0]?.set_number ?? 0) + 1;
    const { error } = await supabase.from("workout_sets").upsert(
      {
        user_id: user.id, client_id: v.client_id, workout_id: we.workout_id, workout_exercise_id: v.workout_exercise_id,
        exercise_id: we.exercise_id, exercise_order: we.position, set_number: nextNumber, set_type: v.set_type,
        reps: v.reps, weight_kg: v.weight_kg ?? null, rpe: v.rpe ?? null, rest_seconds: v.rest_seconds ?? null,
      },
      { onConflict: "user_id,client_id", ignoreDuplicates: true },
    );
    if (error) throw error;

    let pr: string | null = null;
    if (v.set_type !== "warmup" && v.weight_kg && v.reps > 0 && (prev?.length ?? 0) > 0) {
      const best = Math.max(0, ...(prev ?? []).map((r) => Number(r.best_e1rm_kg ?? 0)), ...(same ?? []).filter((s) => s.set_type !== "warmup").map((s) => e1rm(Number(s.weight_kg ?? 0), s.reps ?? 0) ?? 0));
      const topW = Math.max(0, ...(prev ?? []).map((r) => Number(r.top_weight_kg ?? 0)));
      const now = e1rm(v.weight_kg, v.reps);
      if (v.weight_kg > topW) pr = `¡Récord de peso! ${v.weight_kg} kg`;
      else if (now && now > best) pr = `¡Récord de 1RM estimado! ${now.toFixed(1)} kg`;
    }
    refresh();
    return ok(pr ?? `Serie ${nextNumber} guardada`, { prMessage: pr });
  } catch (e) {
    return handleError(e);
  }
}

const updateSetSchema = z.object({
  id,
  weight_kg: zOptNum(0, 1000),
  reps: zNum(0, 500).pipe(z.number().int()),
  rpe: zOptNum(1, 10),
  set_type: z.enum(["warmup", "normal", "dropset", "failure"]),
});

export async function updateSet(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = updateSetSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const { id: setId, ...v } = parsed.data;
  try {
    const { supabase } = await authedClient();
    const { error } = await supabase.from("workout_sets").update({ ...v, weight_kg: v.weight_kg ?? null, rpe: v.rpe ?? null }).eq("id", setId);
    if (error) throw error;
    refresh();
    return ok("Serie actualizada");
  } catch (e) {
    return handleError(e);
  }
}

export async function deleteSet(setId: string): Promise<ActionResult> {
  if (!id.safeParse(setId).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    const { error } = await supabase.from("workout_sets").delete().eq("id", setId);
    if (error) throw error;
    refresh();
    return ok("Serie eliminada");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Exercise library (own exercises; the global library is read-only)
// ---------------------------------------------------------------------------
const exerciseSchema = z.object({
  name: z.string().trim().min(1, "Nombre obligatorio").max(100),
  muscle_group: z.enum(MUSCLES),
  equipment: z.enum(EQUIPMENT).optional(),
  notes: z.string().max(500).optional(),
});

export async function createExercise(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = exerciseSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  try {
    const { user, supabase } = await authedClient();
    const { data: dupe } = await supabase.from("exercises").select("id").ilike("name", parsed.data.name.replace(/[\\%_]/g, (c) => `\\${c}`)).maybeSingle();
    if (dupe) return fail("Ya existe un ejercicio con ese nombre.", { name: "Duplicado" });
    const { data, error } = await supabase
      .from("exercises")
      .insert({ ...parsed.data, equipment: parsed.data.equipment ?? null, notes: parsed.data.notes ?? null, user_id: user.id })
      .select("id, name, muscle_group, equipment")
      .single();
    if (error) throw error;
    refresh();
    return ok("Ejercicio creado", { exercise: data });
  } catch (e) {
    return handleError(e);
  }
}

export async function deleteExercise(exerciseId: string): Promise<ActionResult> {
  if (!id.safeParse(exerciseId).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    const { error, count } = await supabase.from("exercises").delete({ count: "exact" }).eq("id", exerciseId);
    if (error?.code === "23503") return fail("No se puede eliminar: tiene series o rutinas asociadas.");
    if (error) throw error;
    if (!count) return fail("Solo puedes eliminar ejercicios creados por ti.");
    refresh();
    return ok("Ejercicio eliminado");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Routines
// ---------------------------------------------------------------------------
export async function createRoutine(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = z.object({ name: z.string().trim().min(1, "Ponle nombre").max(80), notes: z.string().max(1000).optional() }).safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  let routineId: string;
  try {
    const { user, supabase } = await authedClient();
    const { data, error } = await supabase.from("routines").insert({ user_id: user.id, name: parsed.data.name, notes: parsed.data.notes ?? null }).select("id").single();
    if (error) throw error;
    routineId = data.id;
  } catch (e) {
    return handleError(e);
  }
  refresh();
  redirect(`/gym/routines/${routineId}`);
}

export async function updateRoutine(routineId: string, name: string, notes: string): Promise<ActionResult> {
  const p = z.object({ id, name: z.string().trim().min(1).max(80), notes: z.string().max(1000) }).safeParse({ id: routineId, name, notes });
  if (!p.success) return fail("Nombre no válido");
  try {
    const { supabase } = await authedClient();
    const { error } = await supabase.from("routines").update({ name: p.data.name, notes: p.data.notes || null }).eq("id", routineId);
    if (error) throw error;
    refresh();
    return ok("Rutina guardada");
  } catch (e) {
    return handleError(e);
  }
}

export async function archiveRoutine(routineId: string): Promise<ActionResult> {
  if (!id.safeParse(routineId).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    // Archive (not delete) so past workouts keep their link to the routine.
    const { error } = await supabase.from("routines").update({ archived: true }).eq("id", routineId);
    if (error) throw error;
    refresh();
    return ok("Rutina archivada");
  } catch (e) {
    return handleError(e);
  }
}

const routineExerciseSchema = z.object({
  routine_id: id,
  exercise_id: id,
  target_sets: zNum(1, 20).pipe(z.number().int()),
  target_reps_min: zOptNum(1, 100).pipe(z.number().int().optional()),
  target_reps_max: zOptNum(1, 100).pipe(z.number().int().optional()),
  rest_seconds: zOptNum(0, 1800).pipe(z.number().int().optional()),
});

export async function addRoutineExercise(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = routineExerciseSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  if (v.target_reps_min && v.target_reps_max && v.target_reps_min > v.target_reps_max) return fail("El mínimo de reps supera al máximo.", { target_reps_max: "Revisa el rango" });
  try {
    const { user, supabase } = await authedClient();
    const { data: last } = await supabase.from("routine_exercises").select("position").eq("routine_id", v.routine_id).order("position", { ascending: false }).limit(1).maybeSingle();
    const { error } = await supabase.from("routine_exercises").insert({
      user_id: user.id, routine_id: v.routine_id, exercise_id: v.exercise_id, position: (last?.position ?? -1) + 1,
      target_sets: v.target_sets, target_reps_min: v.target_reps_min ?? null, target_reps_max: v.target_reps_max ?? null, rest_seconds: v.rest_seconds ?? null,
    });
    if (error) throw error;
    refresh();
    return ok("Ejercicio añadido a la rutina");
  } catch (e) {
    return handleError(e);
  }
}

export async function removeRoutineExercise(rowId: string): Promise<ActionResult> {
  if (!id.safeParse(rowId).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    const { error } = await supabase.from("routine_exercises").delete().eq("id", rowId);
    if (error) throw error;
    refresh();
    return ok("Quitado de la rutina");
  } catch (e) {
    return handleError(e);
  }
}

export async function moveRoutineExercise(rowId: string, dir: -1 | 1): Promise<ActionResult> {
  if (!id.safeParse(rowId).success || ![1, -1].includes(dir)) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    const { data: row } = await supabase.from("routine_exercises").select("routine_id").eq("id", rowId).maybeSingle();
    if (!row) return fail("No encontrado");
    const { data: rows } = await supabase.from("routine_exercises").select("id, position").eq("routine_id", row.routine_id).order("position").order("id");
    const list = rows ?? [];
    const i = list.findIndex((r) => r.id === rowId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return ok("Sin cambios");
    [list[i], list[j]] = [list[j], list[i]];
    // Renumber all rows so positions stay dense and unique.
    for (const [pos, r] of list.entries()) {
      const { error } = await supabase.from("routine_exercises").update({ position: pos }).eq("id", r.id);
      if (error) throw error;
    }
    refresh();
    return ok("Orden actualizado");
  } catch (e) {
    return handleError(e);
  }
}
