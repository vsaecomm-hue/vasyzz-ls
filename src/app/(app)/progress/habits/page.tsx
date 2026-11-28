import type { Metadata } from "next";
import { Repeat } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { HabitCard, NewHabitButton, ProgressTabs, type HabitView } from "@/features/productivity/components";
import { getUserContext } from "@/features/profile/queries";
import { addDays, formatWeekday, parseISODate } from "@/lib/dates";
import { habitStats } from "@/lib/habits";

export const metadata: Metadata = { title: "Hábitos" };

export default async function HabitsPage() {
  const { supabase, today, tz } = await getUserContext();
  const [{ data: habits }, { data: logs }, { data: rems }] = await Promise.all([
    supabase.from("habits").select("id, name, frequency, target_count, days_of_week, created_at").eq("archived", false).order("position").order("created_at"),
    supabase.from("habit_logs").select("habit_id, day, count").gte("day", addDays(today, -400)),
    supabase.from("reminders").select("entity_id, remind_time").eq("entity_type", "habit").eq("enabled", true),
  ]);
  const remindAt = new Map((rems ?? []).map((r) => [r.entity_id, r.remind_time]));
  const dow = (d: string) => parseISODate(d).getUTCDay() || 7;
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const views: HabitView[] = (habits ?? []).map((h) => {
    const counts = new Map((logs ?? []).filter((l) => l.habit_id === h.id).map((l) => [l.day, l.count]));
    const createdOn = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(h.created_at));
    const def = { frequency: h.frequency as "daily" | "weekly", target_count: h.target_count, days_of_week: h.days_of_week, created_on: createdOn };
    const s = habitStats(def, counts, today);
    return {
      id: h.id, name: h.name, frequency: def.frequency, target_count: h.target_count, days_of_week: h.days_of_week, remind_time: remindAt.get(h.id) ?? null,
      week: week.map((d) => ({ day: d, label: d === today ? "Hoy" : formatWeekday(d).slice(0, 2), count: counts.get(d) ?? 0, scheduled: def.frequency === "weekly" || !h.days_of_week?.length || h.days_of_week.includes(dow(d)), future: d > today })),
      todayCount: counts.get(today) ?? 0, weekTotal: 0, current: s.current, best: s.best, consistency: s.consistency, scheduledToday: s.scheduledToday,
    };
  });
  const daily = views.filter((v) => v.frequency === "daily" && v.scheduledToday);
  const doneToday = daily.filter((v) => v.todayCount >= v.target_count).length;

  return (
    <>
      <PageHeader eyebrow={daily.length ? `Hoy: ${doneToday} de ${daily.length} hechos` : "Productividad"} title="Hábitos" />
      <ProgressTabs />
      <div className="mb-3 flex justify-end"><NewHabitButton /></div>
      {views.length === 0 ? (
        <Card><EmptyState icon={<Repeat className="size-5" />} title="Sin hábitos" text="Crea hábitos diarios o semanales y márcalos con un toque. Verás tu racha y tu constancia." /></Card>
      ) : (
        <div className="flex flex-col gap-3">{views.map((h) => <HabitCard key={h.id} habit={h} today={today} />)}</div>
      )}
      <p className="mt-4 px-1 text-xs text-dim">Puedes corregir los últimos 7 días tocando cada casilla. Los recordatorios con notificación llegan en la Fase 5 (notificaciones push).</p>
    </>
  );
}
