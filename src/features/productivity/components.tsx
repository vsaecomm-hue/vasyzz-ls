"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { Check, Flame, Minus, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Segmented, Select, Textarea } from "@/components/ui/field";
import { ProgressBar } from "@/components/ui/progress";
import { SheetButton } from "@/components/ui/sheet-button";
import { useToast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { archiveHabit, saveEvent, saveGoal, saveHabit, setGoalProgress, setGoalStatus, setHabitCount } from "./actions";
import { METRIC_LABEL, PERIOD_LABEL } from "./types";

const TABS = [
  { href: "/progress", label: "Tareas" },
  { href: "/progress/habits", label: "Hábitos" },
  { href: "/progress/goals", label: "Objetivos" },
  { href: "/progress/calendar", label: "Calendario" },
  { href: "/stats", label: "Estadísticas" },
];

export function ProgressTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Secciones de Progress" className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4">
      {TABS.map((t) => {
        const active = t.href === "/progress" ? path === "/progress" : path.startsWith(t.href);
        // "/stats" lives outside /progress but belongs to this hub.
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={cn("flex h-9 shrink-0 items-center rounded-full px-4 text-sm font-medium transition-colors", active ? "bg-fg text-bg" : "border border-line text-silver hover:text-fg")}>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

// ---------------------------------------------------------------------------
// Habits
// ---------------------------------------------------------------------------
export type HabitView = {
  id: string; name: string; frequency: "daily" | "weekly"; target_count: number; days_of_week: number[] | null; remind_time: string | null;
  week: { day: string; label: string; count: number; scheduled: boolean; future: boolean }[];
  todayCount: number; weekTotal: number; current: number; best: number; consistency: number | null; scheduledToday: boolean;
};
const DOW = ["L", "M", "X", "J", "V", "S", "D"];

export function HabitCard({ habit, today }: { habit: HabitView; today: string }) {
  const [counts, setCounts] = useOptimistic(new Map(habit.week.map((w) => [w.day, w.count])), (m: Map<string, number>, u: { day: string; count: number }) => new Map(m).set(u.day, u.count));
  const [, start] = useTransition();
  const toast = useToast();
  const set = (day: string, count: number) =>
    start(async () => {
      setCounts({ day, count });
      const r = await setHabitCount(habit.id, day, count);
      if (r && !r.ok) toast("error", r.message);
    });
  const todayCount = counts.get(today) ?? 0;
  const multi = habit.target_count > 1;
  const doneToday = habit.frequency === "daily" ? todayCount >= habit.target_count : false;
  const weekTotal = habit.week.reduce((a, w) => a + (counts.get(w.day) ?? 0), 0);

  return (
    <section className="rounded-[var(--radius-card)] border border-line bg-card p-4" aria-label={`Hábito ${habit.name}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate text-[17px] font-semibold">{habit.name}</h2>
          <p className="tabular text-xs text-dim">
            {habit.frequency === "daily" ? `${multi ? `${habit.target_count}× al día` : "Diario"}${habit.days_of_week ? ` · ${habit.days_of_week.map((d) => DOW[d - 1]).join(" ")}` : ""}` : `${habit.target_count}× por semana · llevas ${weekTotal}`}
            {habit.consistency !== null ? ` · ${habit.consistency} % constancia (30 d)` : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="tabular flex items-center gap-1 rounded-lg bg-card-hi px-2 py-1 text-sm font-semibold" aria-label={`Racha actual ${habit.current}, mejor ${habit.best}`}>
            <Flame className={cn("size-4", habit.current > 0 ? "text-nutrition" : "text-dim")} aria-hidden />
            {habit.current}
          </span>
          <EditHabitButton habit={habit} />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-7 gap-1.5" role="group" aria-label="Últimos 7 días">
        {habit.week.map((w) => {
          const c = counts.get(w.day) ?? 0;
          const done = habit.frequency === "daily" ? c >= habit.target_count : c > 0;
          return (
            <button
              key={w.day}
              type="button"
              disabled={w.future}
              aria-pressed={done}
              aria-label={`${w.label} ${w.day}${c ? `: ${c} ${c === 1 ? "vez" : "veces"}` : ": sin marcar"}`}
              onClick={() => set(w.day, multi ? (c >= habit.target_count ? 0 : c + 1) : done ? 0 : 1)}
              className={cn(
                "flex aspect-square flex-col items-center justify-center rounded-xl border text-[11px] font-medium transition-colors",
                done ? "border-fg bg-fg text-bg" : c > 0 ? "border-silver/60 bg-card-hi text-fg" : "border-line text-dim",
                !w.scheduled && !done && "border-dashed opacity-50",
                w.day === today && !done && "border-silver",
              )}
            >
              <span>{w.label}</span>
              {multi && c > 0 && !done ? <span className="tabular text-[10px]">{c}/{habit.target_count}</span> : done ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : null}
            </button>
          );
        })}
      </div>

      {habit.scheduledToday && (
        <div className="mt-3 flex items-center gap-2">
          {multi && (
            <Button variant="secondary" size="icon" aria-label={`Restar una vez a ${habit.name}`} disabled={todayCount === 0} onClick={() => set(today, Math.max(0, todayCount - 1))}>
              <Minus className="size-4" />
            </Button>
          )}
          <Button
            className="flex-1"
            variant={doneToday ? "secondary" : "primary"}
            size="sm"
            onClick={() => set(today, multi ? todayCount + 1 : doneToday ? 0 : 1)}
            aria-label={multi ? `Sumar una vez a ${habit.name} hoy` : doneToday ? `Desmarcar ${habit.name} hoy` : `Marcar ${habit.name} hoy`}
          >
            {multi ? <><Plus className="size-4" /> Hoy {todayCount}/{habit.target_count}</> : doneToday ? <><Check className="size-4" /> Hecho hoy</> : "Marcar hoy"}
          </Button>
        </div>
      )}
      <p className="mt-2 text-[11px] text-dim">Mejor racha: {habit.best} {habit.frequency === "daily" ? "días" : "semanas"}</p>
    </section>
  );
}

function HabitForm({ habit, onDone }: { habit?: HabitView; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveHabit, { onSuccess: onDone });
  const [freq, setFreq] = useState(habit?.frequency ?? "daily");
  const [archiving, start] = useTransition();
  const toast = useToast();
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      {habit && <input type="hidden" name="id" value={habit.id} />}
      <Field label="Hábito" error={e.name}><Input name="name" defaultValue={habit?.name ?? ""} placeholder="p. ej. Leer 20 min, Creatina, Meditar" required maxLength={80} /></Field>
      <Segmented name="frequency" defaultValue={freq} onChange={(v) => setFreq(v as "daily" | "weekly")} options={[{ value: "daily", label: "Diario" }, { value: "weekly", label: "Semanal" }]} />
      <Field label={freq === "daily" ? "Veces al día" : "Veces por semana"} error={e.target_count}><Input name="target_count" inputMode="numeric" defaultValue={habit?.target_count ?? (freq === "daily" ? 1 : 3)} required /></Field>
      {freq === "daily" && (
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium text-silver">Días (ninguno = todos)</legend>
          <div className="grid grid-cols-7 gap-1.5">
            {DOW.map((l, i) => (
              <label key={l} className="cursor-pointer">
                <input type="checkbox" name="dow" value={i + 1} defaultChecked={habit?.days_of_week?.includes(i + 1)} className="peer sr-only" />
                <span className="grid h-10 place-items-center rounded-lg border border-line text-sm text-silver peer-checked:border-fg peer-checked:bg-fg peer-checked:text-bg peer-focus-visible:outline-2 peer-focus-visible:outline-silver">{l}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <Field label="Recordatorio" hint="Opcional. Te aviso a esa hora si aún no lo has hecho ese día." error={e.remind_time}><Input name="remind_time" type="time" defaultValue={habit?.remind_time?.slice(0, 5) ?? ""} /></Field>
      <Button type="submit" pending={pending}>{habit ? "Guardar hábito" : "Crear hábito"}</Button>
      {habit && (
        <Button type="button" variant="ghost" pending={archiving} onClick={() => start(async () => {
          if (!confirm(`¿Archivar «${habit.name}»? Su historial se conserva.`)) return;
          const r = await archiveHabit(habit.id);
          if (r) toast(r.ok ? "success" : "error", r.message);
          if (r?.ok) onDone();
        })}>Archivar hábito</Button>
      )}
    </form>
  );
}
export function NewHabitButton() {
  return <SheetButton title="Nuevo hábito" label="Hábito" icon={<Plus className="size-4" aria-hidden />}>{(close) => <HabitForm onDone={close} />}</SheetButton>;
}
function EditHabitButton({ habit }: { habit: HabitView }) {
  return <SheetButton title="Editar hábito" label="" ariaLabel={`Editar ${habit.name}`} icon={<Pencil className="size-4" />} variant="ghost" size="icon">{(close) => <HabitForm habit={habit} onDone={close} />}</SheetButton>;
}

// ---------------------------------------------------------------------------
// Goals
// ---------------------------------------------------------------------------
export type GoalView = {
  id: string; title: string; period: string; period_start: string; period_end: string; target_value: number | null; unit: string | null;
  status: string; metric: string | null; progress: number; area: string;
};

export function GoalCard({ goal, today }: { goal: GoalView; today: string }) {
  const [pending, start] = useTransition();
  const [value, setValue] = useState(String(goal.progress).replace(".", ","));
  const toast = useToast();
  const reached = goal.target_value !== null && goal.progress >= goal.target_value;
  const overdue = goal.status === "active" && goal.period_end < today;
  const run = (fn: () => Promise<{ ok: boolean; message: string } | null>) => start(async () => { const r = await fn(); if (r) toast(r.ok ? "success" : "error", r.message); });

  return (
    <section className={cn("rounded-[var(--radius-card)] border bg-card p-4", goal.status === "done" ? "border-good/40" : "border-line", goal.status !== "active" && "opacity-75")} aria-label={`Objetivo ${goal.title}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold leading-snug">{goal.title}</h2>
          <p className="text-xs text-dim">
            {PERIOD_LABEL[goal.period]} · hasta {goal.period_end}{goal.metric ? " · automático" : ""}
            {goal.status === "done" ? " · completado" : goal.status === "abandoned" ? " · descartado" : overdue ? " · vencido" : ""}
          </p>
        </div>
        {goal.status === "active" && <EditGoalButton goal={goal} />}
      </div>
      {goal.target_value !== null && (
        <>
          <div className="tabular mt-3 flex items-baseline justify-between text-sm">
            <span className="text-lg font-semibold">{formatNumber(goal.progress, 2)} <span className="text-sm text-dim">/ {formatNumber(goal.target_value, 2)} {goal.unit ?? ""}</span></span>
            <span className="text-xs text-silver">{Math.min(100, Math.round((goal.progress / goal.target_value) * 100))} %</span>
          </div>
          <ProgressBar className="mt-1.5" value={(goal.progress / goal.target_value) * 100} color={reached ? "var(--color-good)" : "var(--color-fg)"} label={`Progreso de ${goal.title}`} />
        </>
      )}
      {goal.status === "active" && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {!goal.metric && (
            <form className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); run(() => setGoalProgress(goal.id, Number(value.replace(",", ".")) || 0)); }}>
              <Input aria-label={`Nuevo valor para ${goal.title}`} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} className="h-9 w-24 text-center" />
              <Button type="submit" size="sm" variant="secondary" pending={pending}>Actualizar</Button>
            </form>
          )}
          <Button size="sm" variant={reached ? "primary" : "ghost"} disabled={pending} onClick={() => run(() => setGoalStatus(goal.id, "done"))}><Check className="size-4" /> Completado</Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setGoalStatus(goal.id, "abandoned"))}>Descartar</Button>
        </div>
      )}
      {goal.status !== "active" && <Button className="mt-3" size="sm" variant="ghost" disabled={pending} onClick={() => run(() => setGoalStatus(goal.id, "active"))}>Reactivar</Button>}
    </section>
  );
}

function GoalForm({ goal, onDone }: { goal?: GoalView; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveGoal, { onSuccess: onDone });
  const [period, setPeriod] = useState(goal?.period ?? "weekly");
  const [metric, setMetric] = useState(goal?.metric ?? "manual");
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      {goal && <input type="hidden" name="id" value={goal.id} />}
      <Field label="Objetivo" error={e.title}><Input name="title" defaultValue={goal?.title ?? ""} placeholder="p. ej. Entrenar 4 días" required maxLength={160} /></Field>
      <Segmented name="period" defaultValue={period} onChange={setPeriod} options={[{ value: "daily", label: "Diario" }, { value: "weekly", label: "Semanal" }, { value: "monthly", label: "Mensual" }, { value: "yearly", label: "Anual" }, { value: "custom", label: "Fechas" }]} />
      {period === "custom" && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Desde" error={e.start}><Input name="start" type="date" defaultValue={goal?.period_start} required /></Field>
          <Field label="Hasta" error={e.end}><Input name="end" type="date" defaultValue={goal?.period_end} required /></Field>
        </div>
      )}
      <Field label="Cómo se mide">
        <Select name="metric" value={metric} onChange={(ev) => setMetric(ev.target.value)}>
          {Object.entries(METRIC_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Meta" error={e.target_value} hint={metric === "manual" ? "Opcional" : undefined}><Input name="target_value" inputMode="decimal" defaultValue={goal?.target_value ?? ""} required={metric !== "manual"} /></Field>
        {metric === "manual" && <Field label="Unidad" error={e.unit}><Input name="unit" defaultValue={goal?.unit ?? ""} placeholder="libros, km…" maxLength={20} /></Field>}
      </div>
      {metric !== "manual" && <p className="text-xs text-dim">Se calcula solo con tus registros reales dentro del periodo.</p>}
      <Button type="submit" pending={pending}>{goal ? "Guardar objetivo" : "Crear objetivo"}</Button>
    </form>
  );
}
export function NewGoalButton() {
  return <SheetButton title="Nuevo objetivo" label="Objetivo" icon={<Plus className="size-4" aria-hidden />}>{(close) => <GoalForm onDone={close} />}</SheetButton>;
}
function EditGoalButton({ goal }: { goal: GoalView }) {
  return <SheetButton title="Editar objetivo" label="" ariaLabel={`Editar ${goal.title}`} icon={<Pencil className="size-4" />} variant="ghost" size="icon">{(close) => <GoalForm goal={goal} onDone={close} />}</SheetButton>;
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
function EventForm({ day, onDone }: { day: string; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveEvent, { onSuccess: onDone });
  const [allDay, setAllDay] = useState(false);
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <Field label="Título" error={e.title}><Input name="title" required maxLength={160} autoFocus /></Field>
      <Field label="Fecha" error={e.day}><Input name="day" type="date" defaultValue={day} required /></Field>
      <label className="flex items-center gap-2 text-sm text-silver"><input type="checkbox" name="all_day" checked={allDay} onChange={(ev) => setAllDay(ev.target.checked)} className="size-4 accent-white" /> Todo el día</label>
      {!allDay && (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Empieza" error={e.start_time}><Input name="start_time" type="time" defaultValue="10:00" required /></Field>
          <Field label="Termina" error={e.end_time}><Input name="end_time" type="time" defaultValue="11:00" /></Field>
        </div>
      )}
      <Field label="Notas" error={e.notes}><Textarea name="notes" maxLength={2000} className="min-h-16" /></Field>
      <Button type="submit" pending={pending}>Crear evento</Button>
    </form>
  );
}
export function NewEventButton({ day }: { day: string }) {
  return <SheetButton title="Nuevo evento" label="Evento" icon={<Plus className="size-4" aria-hidden />}>{(close) => <EventForm day={day} onDone={close} />}</SheetButton>;
}
