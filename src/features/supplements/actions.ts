"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActionContext } from "@/features/profile/queries";
import { syncEntityReminder } from "@/features/reminders/sync";
import { type ActionResult, fail, formToObject, handleError, ok, zClientId, zDate, zNum, zodFail } from "@/lib/actions";
import { SUPPLEMENT_UNITS } from "./types";

const refresh = () => revalidatePath("/", "layout");
const zTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:00)?$/, "Hora no válida");

const supplementSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().min(1, "Obligatorio").max(80),
  default_amount: zNum(0.01, 100000, "Cantidad no válida"),
  unit: z.enum(Object.keys(SUPPLEMENT_UNITS) as [keyof typeof SUPPLEMENT_UNITS]),
  schedule_time: zTime.optional(),
  remind: z.literal("on").optional(),
  active: z.literal("on").optional(),
});

export async function saveSupplement(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = supplementSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  if (v.remind && !v.schedule_time) return fail("Indica la hora para el recordatorio.", { schedule_time: "Necesaria para recordarte" });
  try {
    const { user, supabase } = await getActionContext();
    const row = { name: v.name, default_amount: v.default_amount, unit: v.unit, schedule_time: v.schedule_time ?? null, active: v.id ? Boolean(v.active) : true };
    let id = v.id;
    if (id) {
      const { error, count } = await supabase.from("supplements").update(row, { count: "exact" }).eq("id", id);
      if (error) throw error;
      if (!count) return fail("Suplemento no encontrado.");
    } else {
      const { data, error } = await supabase.from("supplements").insert({ ...row, user_id: user.id }).select("id").single();
      if (error) throw error;
      id = data.id;
    }
    await syncEntityReminder(supabase, user.id, "supplement", id, v.name, v.remind && row.active ? v.schedule_time! : null);
    refresh();
    return ok(v.id ? "Suplemento actualizado" : "Suplemento añadido");
  } catch (e) {
    return handleError(e);
  }
}

const takeSchema = z.object({ client_id: zClientId, supplement_id: z.uuid(), day: zDate.optional(), amount: zNum(0.01, 100000).optional() });

export async function takeSupplement(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = takeSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  try {
    const { user, supabase, today } = await getActionContext();
    const day = v.day ?? today;
    if (day > today) return fail("No puedes registrar tomas futuras.");
    const { data: s } = await supabase.from("supplements").select("name, default_amount, unit").eq("id", v.supplement_id).maybeSingle();
    if (!s) return fail("Suplemento no encontrado.");
    const { error } = await supabase
      .from("supplement_logs")
      .upsert(
        { user_id: user.id, client_id: v.client_id, supplement_id: v.supplement_id, day, amount: v.amount ?? s.default_amount, unit: s.unit },
        { onConflict: "user_id,client_id", ignoreDuplicates: true },
      );
    if (error) throw error;
    refresh();
    return ok(`${s.name} registrado`);
  } catch (e) {
    return handleError(e);
  }
}

/** Removes the most recent intake of that supplement on that day. */
export async function undoSupplement(supplementId: string, day: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(supplementId).success || !zDate.safeParse(day).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await getActionContext();
    const { data } = await supabase.from("supplement_logs").select("id").eq("supplement_id", supplementId).eq("day", day).order("taken_at", { ascending: false }).limit(1).maybeSingle();
    if (!data) return fail("No hay tomas que deshacer.");
    const { error } = await supabase.from("supplement_logs").delete().eq("id", data.id);
    if (error) throw error;
    refresh();
    return ok("Toma deshecha");
  } catch (e) {
    return handleError(e);
  }
}
