"use server";

import { revalidatePath } from "next/cache";
import { syncEntityReminder } from "@/features/reminders/sync";
import { z } from "zod";
import { getActionContext } from "@/features/profile/queries";
import { authedClient } from "@/lib/auth";
import { type ActionResult, fail, formToObject, handleError, ok, zDate, zNum, zOptNum, zodFail } from "@/lib/actions";
import { addDays, monthEnd, monthStart, parseISODate, zonedToUtc } from "@/lib/dates";
import { GOAL_METRICS } from "./types";

const refresh = () => revalidatePath("/", "layout");
const id = z.uuid();

// ---------------------------------------------------------------------------
// Habits
// ---------------------------------------------------------------------------
const habitSchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(1, "Nombre obligatorio").max(80),
  frequency: z.enum(["daily", "weekly"]),
  target_count: zNum(1, 100, "Entre 1 y 100").pipe(z.number().int()),
  remind_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:00)?$/, "Hora no válida").optional(),
});

export async function saveHabit(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = habitSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const { id: hid, remind_time, ...v } = parsed.data;
  // Checkboxes: dow=1..7 (only for daily habits). None or all = every day.
  const days = formData.getAll("dow").map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 7);
  const days_of_week = v.frequency === "daily" && days.length > 0 && days.length < 7 ? [...new Set(days)].sort() : null;
  try {
    const { user, supabase } = await authedClient();
    const row = { ...v, days_of_week };
    let habitId = hid;
    if (hid) {
      const { error } = await supabase.from("habits").update(row).eq("id", hid);
      if (error) throw error;
    } else {
      const { count } = await supabase.from("habits").select("id", { count: "exact", head: true });
      const { data, error } = await supabase.from("habits").insert({ ...row, user_id: user.id, position: count ?? 0 }).select("id").single();
      if (error) throw error;
      habitId = data.id;
    }
    // Weekly habits are reminded every day at that time until done that day.
    await syncEntityReminder(supabase, user.id, "habit", habitId!, v.name, remind_time ?? null, days_of_week);
    refresh();
    return ok(hid ? "Hábito actualizado" : "Hábito creado");
  } catch (e) {
    return handleError(e);
  }
}

export async function archiveHabit(habitId: string): Promise<ActionResult> {
  if (!id.safeParse(habitId).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    const { data: u } = await supabase.auth.getClaims();
    const { error } = await supabase.from("habits").update({ archived: true }).eq("id", habitId);
    if (!error && u?.claims?.sub) await syncEntityReminder(supabase, u.claims.sub, "habit", habitId, "", null);
    if (error) throw error;
    refresh();
    return ok("Hábito archivado (su historial se conserva)");
  } catch (e) {
    return handleError(e);
  }
}

/** Sets how many times a habit was done on a day (0 removes the check-in). */
export async function setHabitCount(habitId: string, day: string, count: number): Promise<ActionResult> {
  const p = z.object({ id, day: zDate, count: z.number().int().min(0).max(100) }).safeParse({ id: habitId, day, count });
  if (!p.success) return fail("Solicitud no válida");
  try {
    const { user, supabase, today } = await getActionContext();
    if (p.data.day > today) return fail("No puedes marcar días futuros.");
    if (p.data.day < addDays(today, -60)) return fail("Solo puedes corregir los últimos 60 días.");
    const { error } =
      p.data.count === 0
        ? await supabase.from("habit_logs").delete().eq("habit_id", habitId).eq("day", p.data.day)
        : await supabase.from("habit_logs").upsert({ user_id: user.id, habit_id: habitId, day: p.data.day, count: p.data.count }, { onConflict: "habit_id,day" });
    if (error) throw error;
    refresh();
    return ok("Hecho");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Goals (daily / weekly / monthly / yearly / custom). Automatic metrics are
// computed in the database (public.goal_progress) from real records.
// ---------------------------------------------------------------------------

const goalSchema = z.object({
  id: id.optional(),
  title: z.string().trim().min(1, "Escribe el objetivo").max(160),
  period: z.enum(["daily", "weekly", "monthly", "yearly", "custom"]),
  start: zDate.optional(),
  end: zDate.optional(),
  metric: z.enum(["manual", ...GOAL_METRICS]),
  target_value: zOptNum(0.01, 1e9, "Valor no válido"),
  unit: z.string().max(20).optional(),
  area: z.enum(["general", "health", "gym", "finance", "business", "english", "personal"]).default("general"),
});

const METRIC_UNIT: Record<(typeof GOAL_METRICS)[number], string> = {
  workouts: "entrenos", english_minutes: "min", savings: "€", steps_total: "pasos", tasks_done: "tareas", cardio_minutes: "min",
};

export async function saveGoal(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = goalSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  if (v.metric !== "manual" && !v.target_value) return fail("Un objetivo automático necesita un valor meta.", { target_value: "Obligatorio" });
  try {
    const { user, supabase, today } = await getActionContext();
    let start = today;
    let end = today;
    if (v.period === "weekly") { start = addDays(today, 1 - (parseISODate(today).getUTCDay() || 7)); end = addDays(start, 6); }
    if (v.period === "monthly") { start = monthStart(today); end = monthEnd(today); }
    if (v.period === "yearly") { start = `${today.slice(0, 4)}-01-01`; end = `${today.slice(0, 4)}-12-31`; }
    if (v.period === "custom") {
      if (!v.start || !v.end) return fail("Indica las fechas de inicio y fin.", { end: "Obligatoria" });
      if (v.end < v.start) return fail("La fecha de fin es anterior al inicio.", { end: "Revisa la fecha" });
      start = v.start; end = v.end;
    }
    const row = {
      title: v.title, period: v.period, area: v.area,
      metric: v.metric === "manual" ? null : v.metric,
      target_value: v.target_value ?? null,
      unit: v.metric === "manual" ? (v.unit ?? null) : METRIC_UNIT[v.metric],
      ...(v.id ? {} : { period_start: start, period_end: end }),
      ...(v.id && v.period === "custom" ? { period_start: start, period_end: end } : {}),
    };
    const res = v.id ? await supabase.from("goals").update(row).eq("id", v.id) : await supabase.from("goals").insert({ ...row, user_id: user.id, period_start: start, period_end: end });
    if (res.error) throw res.error;
    refresh();
    return ok(v.id ? "Objetivo actualizado" : "Objetivo creado");
  } catch (e) {
    return handleError(e);
  }
}

export async function setGoalProgress(goalId: string, value: number): Promise<ActionResult> {
  const p = z.object({ id, value: z.number().min(0).max(1e9) }).safeParse({ id: goalId, value });
  if (!p.success) return fail("Valor no válido");
  try {
    const { supabase } = await authedClient();
    const { data: g } = await supabase.from("goals").select("metric").eq("id", goalId).maybeSingle();
    if (!g) return fail("El objetivo ya no existe.");
    if (g.metric) return fail("Este objetivo se mide solo con tus datos.");
    const { error } = await supabase.from("goals").update({ current_value: Math.round(value * 100) / 100 }).eq("id", goalId);
    if (error) throw error;
    refresh();
    return ok("Progreso actualizado");
  } catch (e) {
    return handleError(e);
  }
}

export async function setGoalStatus(goalId: string, status: "active" | "done" | "abandoned"): Promise<ActionResult> {
  const p = z.object({ id, status: z.enum(["active", "done", "abandoned"]) }).safeParse({ id: goalId, status });
  if (!p.success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    const { error } = await supabase.from("goals").update({ status, completed_at: status === "done" ? new Date().toISOString() : null }).eq("id", goalId);
    if (error) throw error;
    refresh();
    return ok(status === "done" ? "¡Objetivo completado!" : status === "abandoned" ? "Objetivo descartado" : "Objetivo reactivado");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Calendar events (times entered in the user's timezone)
// ---------------------------------------------------------------------------
const eventSchema = z.object({
  title: z.string().trim().min(1, "Título obligatorio").max(160),
  day: zDate,
  all_day: z.enum(["on"]).optional(),
  start_time: z.string().regex(/^\d{2}:\d{2}$/, "Hora no válida").optional(),
  end_time: z.string().regex(/^\d{2}:\d{2}$/, "Hora no válida").optional(),
  notes: z.string().max(2000).optional(),
});

export async function saveEvent(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = eventSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  const allDay = v.all_day === "on" || !v.start_time;
  if (!allDay && v.end_time && v.end_time <= v.start_time!) return fail("La hora de fin debe ser posterior al inicio.", { end_time: "Revisa la hora" });
  try {
    const { user, supabase, tz } = await getActionContext();
    const startsAt = zonedToUtc(v.day, allDay ? "00:00" : v.start_time!, tz);
    const endsAt = !allDay && v.end_time ? zonedToUtc(v.day, v.end_time, tz) : null;
    const { error } = await supabase.from("events").insert({
      user_id: user.id, title: v.title, starts_at: startsAt.toISOString(), ends_at: endsAt?.toISOString() ?? null, all_day: allDay, notes: v.notes ?? null,
    });
    if (error) throw error;
    refresh();
    return ok("Evento creado");
  } catch (e) {
    return handleError(e);
  }
}
