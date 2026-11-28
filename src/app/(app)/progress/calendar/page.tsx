import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, Dumbbell } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { PeriodNav } from "@/components/ui/list";
import { DeleteButton } from "@/features/logging/delete-button";
import { NewEventButton, ProgressTabs } from "@/features/productivity/components";
import { TaskCheck } from "@/features/productivity/task-check";
import { getUserContext } from "@/features/profile/queries";
import { addDays, formatLongDate, formatMonth, monthEnd, parseISODate } from "@/lib/dates";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Calendario" };

export default async function CalendarPage({ searchParams }: PageProps<"/progress/calendar">) {
  const { supabase, today, tz } = await getUserContext();
  const sp = await searchParams;
  const sel = typeof sp.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.day) ? sp.day : today;
  const month = sel.slice(0, 7);
  const from = `${month}-01`;
  const to = monthEnd(from);
  const localDay = (ts: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(ts));
  const time = (ts: string) => new Date(ts).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: tz });

  const [{ data: events }, { data: tasks }, { data: workouts }] = await Promise.all([
    supabase.from("events").select("id, title, starts_at, ends_at, all_day, notes").gte("starts_at", `${addDays(from, -1)}T00:00:00Z`).lte("starts_at", `${addDays(to, 1)}T23:59:59Z`).order("starts_at"),
    supabase.from("tasks").select("id, title, due_on, status").gte("due_on", from).lte("due_on", to),
    supabase.from("workouts").select("id, name, performed_on").gte("performed_on", from).lte("performed_on", to),
  ]);
  const ev = (events ?? []).map((e) => ({ ...e, day: localDay(e.starts_at) })).filter((e) => e.day >= from && e.day <= to);
  const marks = new Map<string, { e: number; t: number; w: number }>();
  const bump = (d: string, k: "e" | "t" | "w") => marks.set(d, { ...(marks.get(d) ?? { e: 0, t: 0, w: 0 }), [k]: (marks.get(d)?.[k] ?? 0) + 1 });
  ev.forEach((e) => bump(e.day, "e"));
  (tasks ?? []).forEach((t) => bump(t.due_on!, "t"));
  (workouts ?? []).forEach((w) => bump(w.performed_on, "w"));

  const lead = (parseISODate(from).getUTCDay() || 7) - 1;
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: Number(to.slice(8)) }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  const dayEvents = ev.filter((e) => e.day === sel);
  const dayTasks = (tasks ?? []).filter((t) => t.due_on === sel);
  const dayWorkouts = (workouts ?? []).filter((w) => w.performed_on === sel);
  const prevM = addDays(from, -1).slice(0, 7);
  const nextM = addDays(to, 1).slice(0, 7);

  return (
    <>
      <PageHeader eyebrow="Productividad" title="Calendario" />
      <ProgressTabs />
      <div className="flex flex-col gap-3">
        <Card>
          <PeriodNav label={formatMonth(from)} prevHref={`/progress/calendar?day=${prevM}-01`} nextHref={`/progress/calendar?day=${nextM}-01`} />
          <div className="grid grid-cols-7 gap-1 text-center">
            {["L", "M", "X", "J", "V", "S", "D"].map((d) => <span key={d} className="pb-1 text-[11px] font-medium text-dim">{d}</span>)}
            {cells.map((d, i) =>
              d ? (
                <Link key={d} href={`/progress/calendar?day=${d}`} aria-label={`${d}${marks.get(d) ? `: ${marks.get(d)!.e} eventos, ${marks.get(d)!.t} tareas, ${marks.get(d)!.w} entrenos` : ""}`} aria-current={d === sel ? "date" : undefined}
                  className={cn("flex aspect-square flex-col items-center justify-center gap-0.5 rounded-lg text-sm", d === sel ? "bg-fg font-semibold text-bg" : "text-silver hover:bg-card-hi", d === today && d !== sel && "outline outline-1 outline-fg")}>
                  <span className="tabular">{Number(d.slice(8))}</span>
                  <span className="flex h-1.5 gap-0.5" aria-hidden>
                    {marks.get(d)?.e ? <span className="size-1.5 rounded-full bg-water" /> : null}
                    {marks.get(d)?.t ? <span className="size-1.5 rounded-full bg-sleep" /> : null}
                    {marks.get(d)?.w ? <span className="size-1.5 rounded-full bg-activity" /> : null}
                  </span>
                </Link>
              ) : <span key={`e${i}`} />,
            )}
          </div>
          <div className="mt-3 flex gap-4 text-[11px] text-dim" aria-hidden>
            <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-water" />Eventos</span>
            <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-sleep" />Tareas</span>
            <span className="flex items-center gap-1"><span className="size-1.5 rounded-full bg-activity" />Entrenos</span>
          </div>
        </Card>

        <Card>
          <CardHeader title={formatLongDate(sel)} icon={<CalendarDays className="size-3.5" />} action={<NewEventButton day={sel} />} />
          {dayEvents.length + dayTasks.length + dayWorkouts.length === 0 ? (
            <p className="text-sm text-dim">Nada este día.</p>
          ) : (
            <ul className="divide-y divide-line">
              {dayEvents.map((e) => (
                <li key={e.id} className="flex min-h-12 items-center gap-3 py-2">
                  <span className="tabular w-12 shrink-0 text-xs text-water">{e.all_day ? "Todo el día" : time(e.starts_at)}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[15px]">{e.title}</span>{e.notes && <span className="block truncate text-xs text-dim">{e.notes}</span>}</span>
                  <DeleteButton table="events" id={e.id} label={e.title} />
                </li>
              ))}
              {dayTasks.map((t) => (
                <li key={t.id} className="flex min-h-12 items-center gap-3 py-2">
                  <TaskCheck id={t.id} done={t.status === "done"} title={t.title} />
                  <span className={cn("min-w-0 flex-1 truncate text-[15px]", t.status === "done" && "text-dim line-through")}>{t.title}</span>
                </li>
              ))}
              {dayWorkouts.map((w) => (
                <li key={w.id}>
                  <Link href={`/gym/workouts/${w.id}`} className="flex min-h-12 items-center gap-3 py-2">
                    <Dumbbell className="size-4 shrink-0 text-activity" aria-hidden />
                    <span className="truncate text-[15px]">{w.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
