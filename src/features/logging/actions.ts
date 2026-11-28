"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActionContext } from "@/features/profile/queries";
import { zonedToUtc } from "@/lib/dates";
import {
  type ActionResult,
  fail,
  formToObject,
  handleError,
  ok,
  zClientId,
  zDate,
  zNum,
  zOptNum,
  zodFail,
} from "@/lib/actions";

const refresh = () => revalidatePath("/", "layout");

// ---------------------------------------------------------------------------
// Food (manual quick entry — full search / barcode / natural language: Phase 2)
// ---------------------------------------------------------------------------
const foodSchema = z.object({
  client_id: zClientId,
  day: zDate.optional(),
  meal: z.enum(["breakfast", "lunch", "snack", "dinner", "other"]),
  name: z.string().min(1, "Escribe el alimento").max(160),
  state: z.enum(["raw", "cooked", "na"]).default("na"),
  grams: zNum(0.1, 10000, "Entre 0,1 y 10.000 g"),
  kcal: zNum(0, 10000, "Calorías no válidas"),
  protein_g: zOptNum(0, 1000),
  carbs_g: zOptNum(0, 1000),
  fat_g: zOptNum(0, 1000),
});

export async function addFoodEntry(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = foodSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  if ((v.protein_g ?? 0) + (v.carbs_g ?? 0) + (v.fat_g ?? 0) > v.grams + 0.5) {
    return fail("Los macros suman más que el peso del alimento.", { protein_g: "Revisa los macros" });
  }
  try {
    const { user, supabase, today } = await getActionContext();
    const { error } = await supabase.from("food_entries").upsert(
      {
        user_id: user.id,
        client_id: v.client_id,
        eaten_on: v.day ?? today,
        meal: v.meal,
        name: v.name,
        state: v.state,
        quantity: v.grams,
        unit: "g",
        grams: v.grams,
        kcal: v.kcal,
        protein_g: v.protein_g ?? 0,
        carbs_g: v.carbs_g ?? 0,
        fat_g: v.fat_g ?? 0,
        source: "manual",
      },
      { onConflict: "user_id,client_id", ignoreDuplicates: true },
    );
    if (error) throw error;
    refresh();
    return ok(`${v.name} añadido · ${Math.round(v.kcal)} kcal`);
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Water
// ---------------------------------------------------------------------------
const waterSchema = z.object({
  client_id: zClientId,
  amount_ml: zNum(1, 5000, "Entre 1 y 5000 ml").pipe(z.number().int("Usa ml enteros")),
});

export async function logWater(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const input = formToObject(formData);
  // Preset buttons send amount_ml=250…; the "Añadir" button sends the typed amount.
  if (input.amount_ml === "custom") input.amount_ml = input.amount_ml_custom;
  const parsed = waterSchema.safeParse(input);
  if (!parsed.success) return zodFail(parsed.error);
  try {
    const { user, supabase, today } = await getActionContext();
    const { error } = await supabase
      .from("water_logs")
      .upsert(
        { user_id: user.id, client_id: parsed.data.client_id, day: today, amount_ml: parsed.data.amount_ml },
        { onConflict: "user_id,client_id", ignoreDuplicates: true },
      );
    if (error) throw error;
    refresh();
    return ok(`+${parsed.data.amount_ml} ml de agua`);
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Body weight — one weigh-in per day; logging again the same day updates it.
// ---------------------------------------------------------------------------
const weightSchema = z.object({
  day: zDate.optional(),
  weight_kg: zNum(20, 400, "Entre 20 y 400 kg"),
  body_fat_pct: zOptNum(2, 70, "Entre 2 y 70 %"),
});

export async function logWeight(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = weightSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  try {
    const { user, supabase, today } = await getActionContext();
    const day = v.day ?? today;
    if (day > today) return fail("No puedes registrar un peso en el futuro.", { day: "Fecha futura" });
    const { error } = await supabase.from("body_weights").upsert(
      { user_id: user.id, measured_on: day, weight_kg: v.weight_kg, body_fat_pct: v.body_fat_pct ?? null },
      { onConflict: "user_id,measured_on" },
    );
    if (error) throw error;
    refresh();
    return ok(`Peso guardado · ${v.weight_kg.toLocaleString("es-ES")} kg`);
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Workout (quick log; sets/routines builder arrives in Phase 2)
// ---------------------------------------------------------------------------
const workoutSchema = z.object({
  client_id: zClientId,
  day: zDate.optional(),
  name: z.string().min(1, "Ponle nombre").max(80),
  duration_min: zOptNum(1, 600, "Entre 1 y 600 min"),
  notes: z.string().max(1000).optional(),
});

export async function logWorkout(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = workoutSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  try {
    const { user, supabase, today } = await getActionContext();
    const { error } = await supabase.from("workouts").upsert(
      {
        user_id: user.id,
        client_id: v.client_id,
        name: v.name,
        performed_on: v.day ?? today,
        duration_min: v.duration_min ? Math.round(v.duration_min) : null,
        notes: v.notes ?? null,
      },
      { onConflict: "user_id,client_id", ignoreDuplicates: true },
    );
    if (error) throw error;
    refresh();
    return ok(`Entrenamiento «${v.name}» registrado`);
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Transaction (income / expense)
// ---------------------------------------------------------------------------
const txnSchema = z.object({
  client_id: zClientId,
  kind: z.enum(["income", "expense"]),
  amount: zNum(0.01, 99_999_999, "Importe no válido"),
  category_id: z.uuid().optional(),
  description: z.string().max(200).optional(),
  day: zDate.optional(),
});

export async function addTransaction(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = txnSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  try {
    const { user, supabase, today } = await getActionContext();
    const { error } = await supabase.from("transactions").upsert(
      {
        user_id: user.id,
        client_id: v.client_id,
        kind: v.kind,
        amount: Math.round(v.amount * 100) / 100,
        category_id: v.category_id ?? null,
        description: v.description ?? null,
        occurred_on: v.day ?? today,
      },
      { onConflict: "user_id,client_id", ignoreDuplicates: true },
    );
    if (error) throw error;
    refresh();
    return ok(v.kind === "expense" ? "Gasto guardado" : "Ingreso guardado");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------
const taskSchema = z.object({
  client_id: zClientId,
  title: z.string().min(1, "Escribe la tarea").max(200),
  due_on: zDate.optional(),
  priority: z.coerce.number().int().min(1).max(3).default(2),
});

export async function createTask(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = taskSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  try {
    const { user, supabase } = await getActionContext();
    const { error } = await supabase
      .from("tasks")
      .upsert(
        { user_id: user.id, client_id: v.client_id, title: v.title, due_on: v.due_on ?? null, priority: v.priority },
        { onConflict: "user_id,client_id", ignoreDuplicates: true },
      );
    if (error) throw error;
    refresh();
    return ok("Tarea creada");
  } catch (e) {
    return handleError(e);
  }
}

export async function setTaskDone(id: string, done: boolean): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Tarea no válida");
  try {
    const { supabase } = await getActionContext();
    const { error, count } = await supabase
      .from("tasks")
      .update({ status: done ? "done" : "todo", completed_at: done ? new Date().toISOString() : null }, { count: "exact" })
      .eq("id", id);
    if (error) throw error;
    if (!count) return fail("La tarea ya no existe.");
    refresh();
    return ok(done ? "Tarea completada" : "Tarea reabierta");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Delete (allow-listed tables only; RLS guarantees ownership)
// ---------------------------------------------------------------------------
const DELETABLE = {
  food_entries: "Comida eliminada",
  water_logs: "Registro de agua eliminado",
  body_weights: "Peso eliminado",
  workouts: "Entrenamiento eliminado",
  transactions: "Movimiento eliminado",
  tasks: "Tarea eliminada",
  body_measurements: "Medidas eliminadas",
  cardio_sessions: "Sesión de cardio eliminada",
  activity_days: "Actividad del día eliminada",
  sleep_logs: "Registro de sueño eliminado",
} as const;
export type DeletableTable = keyof typeof DELETABLE;

export async function deleteRecord(table: DeletableTable, id: string): Promise<ActionResult> {
  if (!(table in DELETABLE) || !z.uuid().safeParse(id).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await getActionContext();
    const { error, count } = await supabase.from(table).delete({ count: "exact" }).eq("id", id);
    if (error) throw error;
    if (!count) return fail("El registro ya no existe.");
    refresh();
    return ok(DELETABLE[table]);
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Daily activity (manual; Apple Health sync prepared via `source`)
// ---------------------------------------------------------------------------
const activitySchema = z.object({
  day: zDate.optional(),
  steps: zOptNum(0, 200000, "Entre 0 y 200.000").pipe(z.number().int("Pasos enteros").optional()),
  distance_km: zOptNum(0, 500),
  active_kcal: zOptNum(0, 20000),
  active_minutes: zOptNum(0, 1440),
});

export async function logActivity(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = activitySchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  if (v.steps === undefined && v.distance_km === undefined && v.active_kcal === undefined && v.active_minutes === undefined) {
    return fail("Introduce al menos un dato.", { steps: "Obligatorio si no hay otros datos" });
  }
  try {
    const { user, supabase, today } = await getActionContext();
    const day = v.day ?? today;
    if (day > today) return fail("No puedes registrar actividad futura.", { day: "Fecha futura" });
    // Only overwrite the fields that were provided.
    const row: Record<string, unknown> = { user_id: user.id, day, source: "manual" };
    if (v.steps !== undefined) row.steps = v.steps;
    if (v.distance_km !== undefined) row.distance_km = v.distance_km;
    if (v.active_kcal !== undefined) row.active_kcal = Math.round(v.active_kcal);
    if (v.active_minutes !== undefined) row.active_minutes = Math.round(v.active_minutes);
    const { error } = await supabase.from("activity_days").upsert(row as never, { onConflict: "user_id,day" });
    if (error) throw error;
    refresh();
    return ok("Actividad guardada");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Sleep — one record per night (date you woke up)
// ---------------------------------------------------------------------------
const sleepSchema = z.object({
  day: zDate,
  bed_time: z.string().regex(/^\d{2}:\d{2}$/, "Hora no válida"),
  wake_time: z.string().regex(/^\d{2}:\d{2}$/, "Hora no válida"),
  quality: z.coerce.number().int().min(1).max(5).optional(),
});

export async function logSleep(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = sleepSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  let duration = toMin(v.wake_time) - toMin(v.bed_time);
  if (duration <= 0) duration += 24 * 60; // went to bed the previous evening
  if (duration > 20 * 60) return fail("Duración de sueño poco realista.", { wake_time: "Revisa las horas" });
  try {
    const { user, supabase, today, tz } = await getActionContext();
    if (v.day > today) return fail("No puedes registrar una noche futura.", { day: "Fecha futura" });
    const wakeAt = zonedToUtc(v.day, v.wake_time, tz);
    const bedAt = new Date(wakeAt.getTime() - duration * 60000);
    const { error } = await supabase
      .from("sleep_logs")
      .upsert(
        {
          user_id: user.id,
          night_of: v.day,
          bed_at: bedAt.toISOString(),
          wake_at: wakeAt.toISOString(),
          duration_min: duration,
          quality: v.quality ?? null,
        },
        { onConflict: "user_id,night_of" },
      );
    if (error) throw error;
    refresh();
    const h = Math.floor(duration / 60);
    const m = duration % 60;
    return ok(`Sueño guardado · ${h} h${m ? ` ${m} min` : ""}`);
  } catch (e) {
    return handleError(e);
  }
}
