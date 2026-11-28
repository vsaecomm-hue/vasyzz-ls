import "server-only";
import type { ServerClient } from "@/lib/supabase/server";

type Entity = "supplement" | "habit" | "task" | "water";

/**
 * Keeps the single reminder linked to an entity in sync with its form:
 * a time → one enabled daily reminder; no time → no reminder.
 */
export async function syncEntityReminder(
  supabase: ServerClient,
  userId: string,
  entity: Entity,
  entityId: string,
  title: string,
  time: string | null,
  daysOfWeek: number[] | null = null,
) {
  const { data: existing } = await supabase.from("reminders").select("id").eq("entity_type", entity).eq("entity_id", entityId);
  if (!time) {
    if (existing?.length) await supabase.from("reminders").delete().eq("entity_type", entity).eq("entity_id", entityId);
    return;
  }
  const row = { title: title.slice(0, 120), remind_time: time, days_of_week: daysOfWeek, enabled: true };
  if (existing?.length) {
    const { error } = await supabase.from("reminders").update(row).eq("id", existing[0].id);
    if (error) throw error;
    if (existing.length > 1) await supabase.from("reminders").delete().in("id", existing.slice(1).map((r) => r.id));
  } else {
    const { error } = await supabase.from("reminders").insert({ ...row, user_id: userId, entity_type: entity, entity_id: entityId });
    if (error) throw error;
  }
}
