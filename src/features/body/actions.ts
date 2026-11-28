"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActionContext } from "@/features/profile/queries";
import { authedClient } from "@/lib/auth";
import { type ActionResult, fail, formToObject, handleError, ok, zDate, zOptNum, zodFail } from "@/lib/actions";
import { uuid } from "@/lib/uuid";

const refresh = () => revalidatePath("/", "layout");

// ---------------------------------------------------------------------------
// Body measurements (one row per day; logging again that day updates it)
// ---------------------------------------------------------------------------
const FIELDS = ["neck_cm", "shoulders_cm", "chest_cm", "waist_cm", "hips_cm", "arm_l_cm", "arm_r_cm", "thigh_l_cm", "thigh_r_cm", "calf_cm"] as const;
const RANGES: Record<(typeof FIELDS)[number], [number, number]> = {
  neck_cm: [10, 100], shoulders_cm: [40, 250], chest_cm: [40, 250], waist_cm: [40, 250], hips_cm: [40, 250],
  arm_l_cm: [10, 100], arm_r_cm: [10, 100], thigh_l_cm: [20, 150], thigh_r_cm: [20, 150], calf_cm: [10, 100],
};

const measurementSchema = z.object({
  day: zDate,
  note: z.string().max(300).optional(),
  ...Object.fromEntries(FIELDS.map((f) => [f, zOptNum(RANGES[f][0], RANGES[f][1], `Entre ${RANGES[f][0]} y ${RANGES[f][1]} cm`)])),
}) as z.ZodType<{ day: string; note?: string } & Partial<Record<(typeof FIELDS)[number], number>>>;

export async function saveMeasurements(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = measurementSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  if (!FIELDS.some((f) => v[f] !== undefined)) return fail("Introduce al menos una medida.", { waist_cm: "Obligatorio si no hay otras" });
  try {
    const { user, supabase, today } = await getActionContext();
    if (v.day > today) return fail("No puedes registrar medidas en el futuro.", { day: "Fecha futura" });
    const row = { user_id: user.id, measured_on: v.day, note: v.note ?? null, ...Object.fromEntries(FIELDS.map((f) => [f, v[f] ?? null])) };
    const { error } = await supabase.from("body_measurements").upsert(row, { onConflict: "user_id,measured_on" });
    if (error) throw error;
    refresh();
    return ok("Medidas guardadas");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Progress photos — private bucket, path <user_id>/<uuid>.jpg
// ---------------------------------------------------------------------------
const MAX_BYTES = 3.5 * 1024 * 1024;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function uploadProgressPhoto(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const file = formData.get("photo");
  const meta = z
    .object({ day: zDate, pose: z.enum(["front", "side", "back", "other"]), note: z.string().max(300).optional() })
    .safeParse(formToObject(formData));
  if (!meta.success) return zodFail(meta.error);
  if (!(file instanceof File) || file.size === 0) return fail("Elige una foto.", { photo: "Obligatoria" });
  if (!TYPES.has(file.type)) return fail("Formato no admitido (JPG, PNG o WebP).", { photo: "Formato" });
  if (file.size > MAX_BYTES) return fail("La foto es demasiado grande.", { photo: "Máx. 3,5 MB" });

  try {
    const { user, supabase, today } = await getActionContext();
    if (meta.data.day > today) return fail("No puedes usar una fecha futura.", { day: "Fecha futura" });
    // Verify the bytes really are an image (magic numbers), not just the declared type.
    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const isJpeg = head[0] === 0xff && head[1] === 0xd8;
    const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    const isWebp = String.fromCharCode(...head.slice(0, 4)) === "RIFF" && String.fromCharCode(...head.slice(8, 12)) === "WEBP";
    if (!isJpeg && !isPng && !isWebp) return fail("El archivo no es una imagen válida.", { photo: "Archivo no válido" });

    const ext = isJpeg ? "jpg" : isPng ? "png" : "webp";
    const path = `${user.id}/${uuid()}.${ext}`;
    const up = await supabase.storage.from("progress-photos").upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) throw up.error;
    const { error } = await supabase
      .from("progress_photos")
      .insert({ user_id: user.id, taken_on: meta.data.day, pose: meta.data.pose, note: meta.data.note ?? null, storage_path: path });
    if (error) {
      await supabase.storage.from("progress-photos").remove([path]); // keep storage and DB consistent
      throw error;
    }
    refresh();
    return ok("Foto guardada de forma privada");
  } catch (e) {
    return handleError(e);
  }
}

export async function deleteProgressPhoto(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    const { data: photo } = await supabase.from("progress_photos").select("storage_path").eq("id", id).maybeSingle();
    if (!photo) return fail("La foto ya no existe.");
    const rm = await supabase.storage.from("progress-photos").remove([photo.storage_path]);
    if (rm.error) throw rm.error;
    const { error } = await supabase.from("progress_photos").delete().eq("id", id);
    if (error) throw error;
    refresh();
    return ok("Foto eliminada");
  } catch (e) {
    return handleError(e);
  }
}
