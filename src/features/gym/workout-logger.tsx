"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronRight, Loader2, Pencil, Plus, Timer, Trash2, Trophy, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Segmented, Textarea } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { deleteRecord } from "@/features/logging/actions";
import { useActionForm } from "@/hooks/use-action-form";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { addWorkoutExercise, deleteSet, finishWorkout, logSet, removeWorkoutExercise, renameWorkout, updateSet } from "./actions";
import { ExercisePicker, type ExerciseOption } from "./components";
import { MUSCLE_LABEL, SET_TYPE_LABEL, e1rm, type Muscle, type SetType } from "./types";

export type LoggedSet = { id: string; set_number: number; set_type: SetType; weight_kg: number | null; reps: number | null; rpe: number | null };
export type LoggerItem = {
  weId: string;
  exercise: { id: string; name: string; muscle_group: string };
  target_sets: number | null;
  target_reps_min: number | null;
  target_reps_max: number | null;
  rest_seconds: number | null;
  sets: LoggedSet[];
  last: { date: string; sets: { weight_kg: number | null; reps: number | null; set_type: string }[] } | null;
};
export type LoggerWorkout = { id: string; name: string; notes: string | null; status: "in_progress" | "done"; started_at: string | null; performed_on: string; duration_min: number | null };

const SET_TYPES = (Object.keys(SET_TYPE_LABEL) as SetType[]).map((k) => ({ value: k, label: SET_TYPE_LABEL[k] }));

export function WorkoutLogger({ workout, items, exercises }: { workout: LoggerWorkout; items: LoggerItem[]; exercises: ExerciseOption[] }) {
  const [rest, setRest] = useState<{ until: number; total: number } | null>(null);
  const [picker, setPicker] = useState(false);
  const [adding, startAdding] = useTransition();
  const [finishing, startFinish] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const live = workout.status === "in_progress";
  const totalSets = items.reduce((a, i) => a + i.sets.filter((s) => s.set_type !== "warmup").length, 0);
  const volume = items.reduce((a, i) => a + i.sets.filter((s) => s.set_type !== "warmup").reduce((v, s) => v + (s.weight_kg ?? 0) * (s.reps ?? 0), 0), 0);

  return (
    <div className="flex flex-col gap-3">
      <WorkoutHeader workout={workout} totalSets={totalSets} volume={volume} />

      {items.length === 0 && (
        <Card>
          <p className="text-sm text-dim">Añade el primer ejercicio para empezar a registrar series.</p>
        </Card>
      )}
      {items.map((it) => (
        <ExerciseCard key={it.weId} item={it} live={live} onLogged={(secs) => live && secs > 0 && setRest({ until: Date.now() + secs * 1000, total: secs })} />
      ))}

      <Button variant="secondary" onClick={() => setPicker(true)} pending={adding}>
        <Plus className="size-4" aria-hidden /> Añadir ejercicio
      </Button>
      <ExercisePicker
        open={picker}
        onClose={() => setPicker(false)}
        exercises={exercises}
        busy={adding}
        onPick={(ex) =>
          startAdding(async () => {
            const r = await addWorkoutExercise(workout.id, ex.id);
            if (r && !r.ok) toast("error", r.message);
            else setPicker(false);
          })
        }
      />

      {live ? (
        <Button
          pending={finishing}
          onClick={() =>
            startFinish(async () => {
              const r = await finishWorkout(workout.id);
              if (r) toast(r.ok ? "success" : "error", r.message);
              if (r?.ok) setRest(null);
            })
          }
        >
          <Check className="size-4" aria-hidden /> Terminar entrenamiento
        </Button>
      ) : null}
      <DeleteWorkout id={workout.id} onDeleted={() => router.push("/gym")} />

      {rest && <RestTimer key={rest.until} until={rest.until} total={rest.total} onDone={() => setRest(null)} onAdd={(s) => setRest({ until: rest.until + s * 1000, total: rest.total + s })} />}
    </div>
  );
}

function WorkoutHeader({ workout, totalSets, volume }: { workout: LoggerWorkout; totalSets: number; volume: number }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(workout.name);
  const [notes, setNotes] = useState(workout.notes ?? "");
  const [pending, start] = useTransition();
  const toast = useToast();
  const elapsed = useElapsed(workout.status === "in_progress" ? workout.started_at : null);

  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-silver">
            {workout.status === "in_progress" ? <span className="text-good">● En curso</span> : "Completado"}
          </p>
          <h2 className="truncate text-xl font-semibold">{workout.name}</h2>
        </div>
        <button type="button" onClick={() => setEditing(true)} aria-label="Editar nombre y notas" className="grid size-9 place-items-center rounded-lg text-dim hover:bg-card-hi hover:text-fg">
          <Pencil className="size-4" />
        </button>
      </div>
      <div className="tabular mt-3 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-card-hi py-2">
          <p className="text-lg font-semibold">{workout.status === "in_progress" ? elapsed : workout.duration_min ? `${workout.duration_min} min` : "—"}</p>
          <p className="text-[11px] text-dim">duración</p>
        </div>
        <div className="rounded-xl bg-card-hi py-2">
          <p className="text-lg font-semibold">{totalSets}</p>
          <p className="text-[11px] text-dim">series efectivas</p>
        </div>
        <div className="rounded-xl bg-card-hi py-2">
          <p className="text-lg font-semibold">{formatNumber(volume)}</p>
          <p className="text-[11px] text-dim">kg de volumen</p>
        </div>
      </div>
      {workout.notes && <p className="mt-3 text-sm text-silver">{workout.notes}</p>}
      <Sheet open={editing} onClose={() => setEditing(false)} title="Entrenamiento">
        {editing && (
          <form
            className="flex flex-col gap-4 pb-2"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await renameWorkout(workout.id, name, notes);
                if (r) toast(r.ok ? "success" : "error", r.message);
                if (r?.ok) setEditing(false);
              });
            }}
          >
            <Field label="Nombre"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required /></Field>
            <Field label="Notas"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} /></Field>
            <Button type="submit" pending={pending}>Guardar</Button>
          </form>
        )}
      </Sheet>
    </Card>
  );
}

function useElapsed(startedAt: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startedAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [startedAt]);
  if (!startedAt) return "—";
  const s = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${String(m).padStart(2, "0")} h` : `${m}:${String(s % 60).padStart(2, "0")}`;
}

function targetLabel(it: LoggerItem) {
  const reps = it.target_reps_min && it.target_reps_max && it.target_reps_min !== it.target_reps_max ? `${it.target_reps_min}–${it.target_reps_max}` : (it.target_reps_min ?? it.target_reps_max);
  return [it.target_sets ? `${it.target_sets} series` : null, reps ? `${reps} reps` : null, it.rest_seconds ? `descanso ${it.rest_seconds} s` : null].filter(Boolean).join(" · ");
}

function ExerciseCard({ item, live, onLogged }: { item: LoggerItem; live: boolean; onLogged: (restSeconds: number) => void }) {
  const toast = useToast();
  const [removing, startRemove] = useTransition();
  const last = item.sets.at(-1);
  const lastWork = item.sets.filter((s) => s.set_type !== "warmup").at(-1);
  const best = Math.max(0, ...item.sets.filter((s) => s.set_type !== "warmup").map((s) => e1rm(s.weight_kg ?? 0, s.reps ?? 0) ?? 0));
  const target = targetLabel(item);
  const { onSubmit, pending, formRef, fieldErrors: e } = useActionForm(logSet, {
    resetOnSuccess: false,
    silent: true,
    // Runs once the set's values are already captured in the FormData, so the
    // next set starts as "Normal" without RPE — and a choice made while the
    // previous request is still in flight is never overwritten by its response.
    // kg/reps are kept as the starting point for the next set.
    transform: () => {
      const f = formRef.current;
      if (!f) return;
      (f.querySelector('input[name="set_type"][value="normal"]') as HTMLInputElement | null)?.click();
      const rpe = f.querySelector('input[name="rpe"]') as HTMLInputElement | null;
      if (rpe) rpe.value = "";
    },
    onSuccess: (data) => {
      // Routine sets are confirmed silently (the row appears); records are celebrated.
      if (data?.prMessage) toast("success", String(data.prMessage));
      onLogged(item.rest_seconds ?? 90);
    },
  });

  return (
    <Card>
      <div className="flex items-start justify-between gap-2">
        <Link href={`/gym/exercises/${item.exercise.id}`} className="group min-w-0">
          <p className="flex items-center gap-1 truncate text-[17px] font-semibold">
            {item.exercise.name}
            <ChevronRight className="size-4 shrink-0 text-dim" aria-hidden />
          </p>
          <p className="text-xs text-dim">{MUSCLE_LABEL[item.exercise.muscle_group as Muscle]}{target ? ` · ${target}` : ""}</p>
        </Link>
        <button
          type="button"
          disabled={removing}
          onClick={() => {
            if (item.sets.length && !confirm(`¿Quitar ${item.exercise.name} y sus ${item.sets.length} series?`)) return;
            startRemove(async () => {
              const r = await removeWorkoutExercise(item.weId);
              if (r) toast(r.ok ? "success" : "error", r.message);
            });
          }}
          aria-label={`Quitar ${item.exercise.name}`}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-dim hover:bg-card-hi hover:text-bad"
        >
          {removing ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" />}
        </button>
      </div>

      {item.last && (
        <p className="tabular mt-2 rounded-lg bg-card-hi px-2.5 py-1.5 text-xs text-silver">
          Última vez ({item.last.date}):{" "}
          {item.last.sets.filter((s) => s.set_type !== "warmup").map((s) => `${formatNumber(s.weight_kg ?? 0, 2)}×${s.reps ?? 0}`).join(" · ") || "sin series efectivas"}
        </p>
      )}

      {item.sets.length > 0 && (
        <ol className="mt-3 divide-y divide-line">
          {item.sets.map((s) => <SetRow key={s.id} set={s} isBest={best > 0 && e1rm(s.weight_kg ?? 0, s.reps ?? 0) === best && s.set_type !== "warmup"} />)}
        </ol>
      )}

      <form ref={formRef} onSubmit={onSubmit} className="mt-3 flex flex-col gap-2 border-t border-line pt-3" aria-label={`Nueva serie de ${item.exercise.name}`}>
        <input type="hidden" name="workout_exercise_id" value={item.weId} />
        <input type="hidden" name="rest_seconds" value={item.rest_seconds ?? ""} />
        <div className="grid grid-cols-[1fr_1fr_0.8fr_auto] items-end gap-2">
          <Field label="kg" error={e.weight_kg}>
            <Input name="weight_kg" inputMode="decimal" defaultValue={lastWork?.weight_kg ?? last?.weight_kg ?? item.last?.sets.find((s) => s.set_type !== "warmup")?.weight_kg ?? ""} aria-invalid={!!e.weight_kg} className="text-center text-lg font-semibold" />
          </Field>
          <Field label="Reps" error={e.reps}>
            <Input name="reps" inputMode="numeric" defaultValue={lastWork?.reps ?? item.target_reps_max ?? ""} required aria-invalid={!!e.reps} className="text-center text-lg font-semibold" />
          </Field>
          <Field label="RPE" error={e.rpe}>
            <Input name="rpe" inputMode="decimal" placeholder="—" className="text-center" />
          </Field>
          <Button type="submit" pending={pending} className="h-12 w-12 px-0" aria-label={`Guardar serie de ${item.exercise.name}`}>
            {!pending && <Check className="size-5" />}
          </Button>
        </div>
        <Segmented name="set_type" defaultValue="normal" options={SET_TYPES} />
        {!live && <p className="text-[11px] text-dim">Entreno completado: puedes añadir o corregir series igualmente.</p>}
      </form>
    </Card>
  );
}

function SetRow({ set, isBest }: { set: LoggedSet; isBest: boolean }) {
  const [editing, setEditing] = useState(false);
  const [deleting, startDelete] = useTransition();
  const toast = useToast();
  const est = set.set_type !== "warmup" ? e1rm(set.weight_kg ?? 0, set.reps ?? 0) : null;
  return (
    <li className={cn("flex min-h-11 items-center gap-2 py-1.5", set.set_type === "dropset" && "pl-4")}>
      <span className="tabular w-6 text-center text-xs text-dim">{set.set_type === "dropset" ? "↳" : set.set_number}</span>
      <button type="button" onClick={() => setEditing(true)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left" aria-label={`Editar serie ${set.set_number}`}>
        <span className="tabular text-[15px] font-semibold">
          {set.weight_kg !== null ? `${formatNumber(set.weight_kg, 2)} kg` : "Peso corporal"} × {set.reps}
        </span>
        {set.set_type !== "normal" && <span className="rounded-md bg-card-hi px-1.5 py-0.5 text-[10px] font-medium uppercase text-silver">{SET_TYPE_LABEL[set.set_type]}</span>}
        {set.rpe !== null && <span className="text-xs text-dim">RPE {formatNumber(set.rpe, 1)}</span>}
        {isBest && <Trophy className="size-3.5 text-silver" aria-label="Mejor serie" />}
      </button>
      {est && <span className="tabular shrink-0 text-xs text-dim">1RM≈{formatNumber(est, 1)}</span>}
      <button
        type="button"
        disabled={deleting}
        onClick={() => startDelete(async () => {
          const r = await deleteSet(set.id);
          if (r && !r.ok) toast("error", r.message);
        })}
        aria-label={`Eliminar serie ${set.set_number}`}
        className="grid size-8 shrink-0 place-items-center rounded-lg text-dim hover:text-bad"
      >
        {deleting ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
      </button>
      <Sheet open={editing} onClose={() => setEditing(false)} title={`Serie ${set.set_number}`}>
        {editing && <EditSetForm set={set} onDone={() => setEditing(false)} />}
      </Sheet>
    </li>
  );
}

function EditSetForm({ set, onDone }: { set: LoggedSet; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(updateSet, { onSuccess: onDone, resetOnSuccess: false });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <input type="hidden" name="id" value={set.id} />
      <div className="grid grid-cols-3 gap-3">
        <Field label="kg" error={e.weight_kg}><Input name="weight_kg" inputMode="decimal" defaultValue={set.weight_kg ?? ""} /></Field>
        <Field label="Reps" error={e.reps}><Input name="reps" inputMode="numeric" defaultValue={set.reps ?? ""} required /></Field>
        <Field label="RPE" error={e.rpe}><Input name="rpe" inputMode="decimal" defaultValue={set.rpe ?? ""} /></Field>
      </div>
      <Segmented name="set_type" defaultValue={set.set_type} options={SET_TYPES} />
      <Button type="submit" pending={pending}>Guardar serie</Button>
    </form>
  );
}

function RestTimer({ until, total, onDone, onAdd }: { until: number; total: number; onDone: () => void; onAdd: (s: number) => void }) {
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (left > 0) return;
    navigator.vibrate?.([200, 100, 200]);
    const t = setTimeout(onDone, 1500);
    return () => clearTimeout(t);
  }, [left, onDone]);
  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={`Descanso: ${left} segundos`}
      className="fixed inset-x-3 z-30 mx-auto flex max-w-xl items-center gap-3 rounded-2xl border border-line-hi bg-card-hi/95 px-4 py-3 shadow-2xl shadow-black/60 backdrop-blur"
      style={{ bottom: "calc(var(--safe-bottom) + 76px)" }}
    >
      <Timer className="size-5 shrink-0 text-silver" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="tabular text-xl font-semibold leading-none">{left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "¡A por la siguiente!"}</p>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-fg transition-[width] duration-300" style={{ width: `${(left / total) * 100}%` }} />
        </div>
      </div>
      <button type="button" onClick={() => onAdd(15)} className="h-9 rounded-lg border border-line px-2.5 text-xs font-medium text-silver">+15 s</button>
      <button type="button" onClick={onDone} className="h-9 rounded-lg bg-fg px-3 text-xs font-semibold text-bg">Saltar</button>
    </div>
  );
}

function DeleteWorkout({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();
  return confirming ? (
    <div className="flex gap-2">
      <Button variant="danger" className="flex-1" pending={pending} onClick={() => start(async () => {
        const r = await deleteRecord("workouts", id);
        if (r) toast(r.ok ? "success" : "error", r.message);
        if (r?.ok) onDeleted();
      })}>Eliminar entreno y series</Button>
      <Button variant="ghost" onClick={() => setConfirming(false)}>No</Button>
    </div>
  ) : (
    <button type="button" onClick={() => setConfirming(true)} className="py-2 text-sm text-dim hover:text-bad">Eliminar entrenamiento</button>
  );
}
