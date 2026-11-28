"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { authedClient } from "@/lib/auth";
import { type ActionResult, fail, formToObject, handleError, ok, zodFail } from "@/lib/actions";
import { pushConfigured, sendPush } from "@/lib/push";

const refresh = () => revalidatePath("/settings/notifications");

const subSchema = z.object({
  endpoint: z.url().startsWith("https://").max(1000),
  p256dh: z.string().min(40).max(200),
  auth: z.string().min(10).max(100),
  device: z.string().max(120).optional(),
});

export async function savePushSubscription(input: unknown): Promise<ActionResult> {
  const parsed = subSchema.safeParse(input);
  if (!parsed.success) return fail("Suscripción no válida");
  try {
    const { user, supabase } = await authedClient();
    const { error } = await supabase
      .from("push_subscriptions")
      .upsert({ ...parsed.data, device: parsed.data.device ?? null, user_id: user.id }, { onConflict: "endpoint" });
    if (error) throw error;
    refresh();
    return ok("Notificaciones activadas en este dispositivo");
  } catch (e) {
    return handleError(e);
  }
}

export async function removePushSubscription(endpoint: string): Promise<ActionResult> {
  if (!z.url().safeParse(endpoint).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
    refresh();
    return ok("Notificaciones desactivadas en este dispositivo");
  } catch (e) {
    return handleError(e);
  }
}

export async function sendTestPush(): Promise<ActionResult> {
  if (!pushConfigured()) return fail("Las notificaciones no están configuradas en el servidor (claves VAPID).");
  try {
    const { supabase } = await authedClient();
    const { data: subs } = await supabase.from("push_subscriptions").select("id, endpoint, p256dh, auth");
    if (!subs?.length) return fail("No hay ningún dispositivo con notificaciones activadas.");
    const res = await sendPush(subs, { title: "VASYZZ LS", body: "Notificación de prueba: todo funciona ✅", url: "/settings/notifications", tag: "test" });
    if (res.gone.length) await supabase.from("push_subscriptions").delete().in("id", res.gone);
    refresh();
    if (!res.sent.length) return fail("No se pudo entregar en ningún dispositivo. Vuelve a activarlas.");
    return ok(`Enviada a ${res.sent.length} dispositivo${res.sent.length > 1 ? "s" : ""}`);
  } catch (e) {
    return handleError(e);
  }
}

const reminderSchema = z.object({
  id: z.uuid().optional(),
  kind: z.enum(["water", "custom"]),
  title: z.string().trim().min(1, "Obligatorio").max(120),
  remind_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:00)?$/, "Hora no válida"),
});

export async function saveReminder(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = reminderSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  const days = formData.getAll("dow").map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 7);
  const days_of_week = days.length > 0 && days.length < 7 ? [...new Set(days)].sort() : null;
  try {
    const { user, supabase } = await authedClient();
    const row = { title: v.title, remind_time: v.remind_time, days_of_week, enabled: true, entity_type: v.kind };
    const { error } = v.id
      ? await supabase.from("reminders").update(row).eq("id", v.id).in("entity_type", ["water", "custom"])
      : await supabase.from("reminders").insert({ ...row, user_id: user.id });
    if (error) throw error;
    refresh();
    return ok(v.id ? "Recordatorio actualizado" : "Recordatorio creado");
  } catch (e) {
    return handleError(e);
  }
}

export async function toggleReminder(id: string, enabled: boolean): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    const { error } = await supabase.from("reminders").update({ enabled }).eq("id", id);
    if (error) throw error;
    refresh();
    return ok(enabled ? "Recordatorio activado" : "Recordatorio en pausa");
  } catch (e) {
    return handleError(e);
  }
}
