"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Archive, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { addRoutineExercise, archiveRoutine, createRoutine, moveRoutineExercise, removeRoutineExercise, updateRoutine } from "./actions";
import { ExercisePicker, StartWorkoutButton, type ExerciseOption } from "./components";
import { MUSCLE_LABEL, type Muscle } from "./types";

export type RoutineRow = { id: string; exercise: { id: string; name: string; muscle_group: string }; target_sets: number; target_reps_min: number | null; target_reps_max: number | null; rest_seconds: number | null };

export function NewRoutineForm() {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(createRoutine);
  return (
    <form onSubmit={onSubmit} className="flex items-end gap-2">
      <Field label="Nueva rutina" error={e.name} className="flex-1">
        <Input name="name" placeholder="p. ej. Push A" required maxLength={80} aria-invalid={!!e.name} />
      </Field>
      <Button type="submit" pending={pending}>Crear</Button>
    </form>
  );
}

export function RoutineEditor({ routine, rows, exercises }: { routine: { id: string; name: string; notes: string | null }; rows: RoutineRow[]; exercises: ExerciseOption[] }) {
  const [name, setName] = useState(routine.name);
  const [notes, setNotes] = useState(routine.notes ?? "");
  const [picker, setPicker] = useState(false);
  const [chosen, setChosen] = useState<ExerciseOption | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const run = (fn: () => Promise<{ ok: boolean; message: string } | null>, silentOk = true) =>
    start(async () => {
      const r = await fn();
      if (r && (!r.ok || !silentOk)) toast(r.ok ? "success" : "error", r.message);
    });

  return (
    <div className="flex flex-col gap-3">
      <Card>
        <form
          className="flex flex-col gap-3"
          onSubmit={(ev) => {
            ev.preventDefault();
            run(() => updateRoutine(routine.id, name, notes), false);
          }}
        >
          <Field label="Nombre"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required /></Field>
          <Field label="Notas"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} className="min-h-16" /></Field>
          {(name !== routine.name || notes !== (routine.notes ?? "")) && <Button type="submit" variant="secondary" size="sm" pending={pending}>Guardar nombre y notas</Button>}
        </form>
      </Card>

      <Card>
        <CardHeader title={`Ejercicios · ${rows.length}`} />
        {rows.length === 0 ? (
          <p className="text-sm text-dim">Añade los ejercicios de la rutina con sus series, repeticiones y descanso.</p>
        ) : (
          <ol className="divide-y divide-line">
            {rows.map((r, i) => (
              <li key={r.id} className="flex min-h-14 items-center gap-2 py-2">
                <span className="tabular w-5 text-center text-xs text-dim">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px]">{r.exercise.name}</p>
                  <p className="tabular text-xs text-dim">
                    {MUSCLE_LABEL[r.exercise.muscle_group as Muscle]} · {r.target_sets} × {r.target_reps_min && r.target_reps_max && r.target_reps_min !== r.target_reps_max ? `${r.target_reps_min}–${r.target_reps_max}` : (r.target_reps_min ?? r.target_reps_max ?? "—")}
                    {r.rest_seconds ? ` · ${r.rest_seconds} s` : ""}
                  </p>
                </div>
                <button type="button" disabled={pending || i === 0} onClick={() => run(() => moveRoutineExercise(r.id, -1))} aria-label={`Subir ${r.exercise.name}`} className="grid size-8 place-items-center rounded-lg text-silver disabled:opacity-25"><ArrowUp className="size-4" /></button>
                <button type="button" disabled={pending || i === rows.length - 1} onClick={() => run(() => moveRoutineExercise(r.id, 1))} aria-label={`Bajar ${r.exercise.name}`} className="grid size-8 place-items-center rounded-lg text-silver disabled:opacity-25"><ArrowDown className="size-4" /></button>
                <button type="button" disabled={pending} onClick={() => run(() => removeRoutineExercise(r.id))} aria-label={`Quitar ${r.exercise.name}`} className="grid size-8 place-items-center rounded-lg text-dim hover:text-bad"><X className="size-4" /></button>
              </li>
            ))}
          </ol>
        )}
        <Button variant="secondary" className="mt-3 w-full" onClick={() => setPicker(true)}>
          <Plus className="size-4" aria-hidden /> Añadir ejercicio
        </Button>
      </Card>

      {rows.length > 0 && <StartWorkoutButton routineId={routine.id} label="Empezar esta rutina" />}
      <button type="button" disabled={pending} onClick={() => start(async () => {
        if (!confirm("¿Archivar la rutina? Tus entrenos pasados se conservan.")) return;
        const r = await archiveRoutine(routine.id);
        if (r) toast(r.ok ? "success" : "error", r.message);
        if (r?.ok) router.push("/gym/routines");
      })} className="flex items-center justify-center gap-1.5 py-2 text-sm text-dim hover:text-bad">
        <Archive className="size-4" aria-hidden /> Archivar rutina
      </button>

      <ExercisePicker open={picker && !chosen} onClose={() => setPicker(false)} exercises={exercises} onPick={(ex) => setChosen(ex)} />
      <Sheet open={!!chosen} onClose={() => setChosen(null)} title={chosen?.name ?? ""}>
        {chosen && <TargetsForm routineId={routine.id} exercise={chosen} onDone={() => { setChosen(null); setPicker(false); }} />}
      </Sheet>
    </div>
  );
}

function TargetsForm({ routineId, exercise, onDone }: { routineId: string; exercise: ExerciseOption; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(addRoutineExercise, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <input type="hidden" name="routine_id" value={routineId} />
      <input type="hidden" name="exercise_id" value={exercise.id} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Series" error={e.target_sets}><Input name="target_sets" inputMode="numeric" defaultValue="3" required /></Field>
        <Field label="Descanso (s)" error={e.rest_seconds}><Input name="rest_seconds" inputMode="numeric" defaultValue="90" /></Field>
        <Field label="Reps mínimas" error={e.target_reps_min}><Input name="target_reps_min" inputMode="numeric" defaultValue="8" /></Field>
        <Field label="Reps máximas" error={e.target_reps_max}><Input name="target_reps_max" inputMode="numeric" defaultValue="12" /></Field>
      </div>
      <Button type="submit" pending={pending}>Añadir a la rutina</Button>
    </form>
  );
}
