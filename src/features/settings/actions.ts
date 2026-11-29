"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authedClient } from "@/lib/auth";
import { type ActionResult, formToObject, handleError, ok, zDate, zOptNum, zodFail } from "@/lib/actions";

const TIMEZONES = new Set(Intl.supportedValuesOf("timeZone"));

const profileSchema = z.object({
  display_name: z.string().max(60).optional(),
  height_cm: zOptNum(50, 260, "Entre 50 y 260 cm"),
  birth_date: zDate.optional(),
  sex: z.enum(["male", "female", "other"]).optional(),
  timezone: z.string().refine((tz) => TIMEZONES.has(tz) || tz === "UTC", "Zona horaria no válida"),
  currency: z.enum(["EUR", "USD", "GBP", "IDR"]),
});

export async function updateProfile(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  try {
    const { user, supabase } = await authedClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        display_name: v.display_name ?? null,
        height_cm: v.height_cm ?? null,
        birth_date: v.birth_date ?? null,
        sex: v.sex ?? null,
        timezone: v.timezone,
        currency: v.currency,
      })
      .eq("user_id", user.id);
    if (error) throw error;
    revalidatePath("/", "layout");
    return ok("Perfil guardado");
  } catch (e) {
    return handleError(e);
  }
}

const int = (min: number, max: number) => zOptNum(min, max).pipe(z.number().int("Número entero").optional());
const targetsSchema = z.object({
  kcal: int(500, 10000),
  protein_g: int(0, 1000),
  carbs_g: int(0, 2000),
  fat_g: int(0, 1000),
  water_ml: int(0, 20000),
  steps: int(0, 200000),
  sleep_hours: zOptNum(0, 24),
  target_weight_kg: zOptNum(20, 400),
  workouts_per_week: int(0, 14),
  english_minutes_week: int(0, 10000),
  monthly_savings: zOptNum(0, 10_000_000),
});

export async function updateTargets(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = targetsSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  try {
    const { user, supabase } = await authedClient();
    const d = parsed.data;
    // Explicit nulls clear targets the user emptied.
    const row = {
      kcal: d.kcal ?? null, protein_g: d.protein_g ?? null, carbs_g: d.carbs_g ?? null, fat_g: d.fat_g ?? null,
      water_ml: d.water_ml ?? null, steps: d.steps ?? null, sleep_hours: d.sleep_hours ?? null,
      target_weight_kg: d.target_weight_kg ?? null, workouts_per_week: d.workouts_per_week ?? null,
      english_minutes_week: d.english_minutes_week ?? null, monthly_savings: d.monthly_savings ?? null,
    };
    const { error } = await supabase.from("user_targets").update(row).eq("user_id", user.id);
    if (error) throw error;
    revalidatePath("/", "layout");
    return ok("Objetivos guardados");
  } catch (e) {
    return handleError(e);
  }
}

const WIDGET_KEYS = ["nutrition", "activity", "training", "weight", "sleep", "water", "finance", "goals", "habits", "business", "tasks"] as const;
const widgetsSchema = z
  .array(z.object({ key: z.enum(WIDGET_KEYS), visible: z.boolean() }))
  .length(WIDGET_KEYS.length)
  .refine((a) => new Set(a.map((w) => w.key)).size === a.length, "Tarjetas duplicadas");

export async function updateWidgets(widgets: { key: string; visible: boolean }[]): Promise<ActionResult> {
  const parsed = widgetsSchema.safeParse(widgets);
  if (!parsed.success) return zodFail(parsed.error);
  try {
    const { user, supabase } = await authedClient();
    const rows = parsed.data.map((w, i) => ({ user_id: user.id, widget_key: w.key, visible: w.visible, position: i }));
    const { error } = await supabase.from("dashboard_widgets").upsert(rows, { onConflict: "user_id,widget_key" });
    if (error) throw error;
    revalidatePath("/", "layout");
    return ok("Dashboard actualizado");
  } catch (e) {
    return handleError(e);
  }
}

export async function setBusinessModule(enabled: boolean): Promise<ActionResult> {
  try {
    const { user, supabase } = await authedClient();
    const { error } = await supabase.from("profiles").update({ show_business: Boolean(enabled) }).eq("user_id", user.id);
    if (error) throw error;
    revalidatePath("/", "layout");
    return ok(enabled ? "Módulo de negocio activado" : "Módulo de negocio oculto");
  } catch (e) {
    return handleError(e);
  }
}
