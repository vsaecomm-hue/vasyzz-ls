"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActionContext } from "@/features/profile/queries";
import { CARDIO_KINDS } from "./types";
import { type ActionResult, fail, formToObject, handleError, ok, zClientId, zDate, zNum, zOptNum, zodFail } from "@/lib/actions";


const cardioSchema = z.object({
  client_id: zClientId,
  day: zDate,
  kind: z.enum(CARDIO_KINDS),
  duration_min: zNum(1, 1440, "Entre 1 y 1440 min"),
  distance_km: zOptNum(0, 500),
  kcal: zOptNum(0, 20000),
  avg_hr: zOptNum(20, 250, "Entre 20 y 250 ppm"),
  max_hr: zOptNum(20, 250, "Entre 20 y 250 ppm"),
  note: z.string().max(500).optional(),
});

export async function logCardio(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = cardioSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  if (v.avg_hr && v.max_hr && v.avg_hr > v.max_hr) return fail("La FC media no puede superar la máxima.", { avg_hr: "Mayor que la máxima" });
  try {
    const { user, supabase, today } = await getActionContext();
    if (v.day > today) return fail("No puedes registrar actividad futura.", { day: "Fecha futura" });
    const { error } = await supabase.from("cardio_sessions").upsert(
      {
        user_id: user.id, client_id: v.client_id, day: v.day, kind: v.kind, duration_min: v.duration_min,
        distance_km: v.distance_km ?? null, kcal: v.kcal !== undefined ? Math.round(v.kcal) : null,
        avg_hr: v.avg_hr !== undefined ? Math.round(v.avg_hr) : null, max_hr: v.max_hr !== undefined ? Math.round(v.max_hr) : null,
        note: v.note ?? null, source: "manual",
      },
      { onConflict: "user_id,client_id", ignoreDuplicates: true },
    );
    if (error) throw error;
    revalidatePath("/", "layout");
    return ok("Sesión de cardio guardada");
  } catch (e) {
    return handleError(e);
  }
}
