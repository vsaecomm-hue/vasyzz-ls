"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Play, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { cn } from "@/lib/cn";
import { uuid } from "@/lib/uuid";
import { createExercise, startWorkout } from "./actions";
import { EQUIPMENT, EQUIPMENT_LABEL, MUSCLES, MUSCLE_LABEL, type Muscle } from "./types";

export type ExerciseOption = { id: string; name: string; muscle_group: string; equipment: string | null; custom: boolean };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Searchable exercise picker with muscle filter and inline "create". */
export function ExercisePicker({
  open,
  onClose,
  exercises,
  onPick,
  busy,
  createOnly = false,
}: {
  open: boolean;
  onClose: () => void;
  exercises: ExerciseOption[];
  onPick: (ex: ExerciseOption) => void;
  busy?: boolean;
  /** Open straight on the "new exercise" form. */
  createOnly?: boolean;
}) {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<Muscle | "all">("all");
  const [creatingState, setCreating] = useState(false);
  const creating = createOnly || creatingState;
  const list = useMemo(
    () => exercises.filter((e) => (muscle === "all" || e.muscle_group === muscle) && norm(e.name).includes(norm(q.trim()))),
    [exercises, q, muscle],
  );
  const used = new Set(exercises.map((e) => e.muscle_group));

  return (
    <Sheet open={open} onClose={onClose} title={creating ? "Nuevo ejercicio" : "Elegir ejercicio"}>
      {open && creating ? (
        <CreateExerciseForm
          initialName={q}
          onCancel={() => (createOnly ? onClose() : setCreating(false))}
          onCreated={(ex) => {
            setCreating(false);
            onPick(ex);
          }}
        />
      ) : open ? (
        <div className="flex flex-col gap-3 pb-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-dim" aria-hidden />
            <input
              autoFocus
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar ejercicio…"
              aria-label="Buscar ejercicio"
              className="h-12 w-full rounded-xl border border-line bg-bg/60 pl-10 pr-3 text-fg outline-none placeholder:text-dim focus:border-silver/60"
            />
          </div>
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
            {(["all", ...MUSCLES.filter((m) => used.has(m))] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMuscle(m)}
                className={cn("h-8 shrink-0 rounded-lg px-3 text-xs font-medium", muscle === m ? "bg-fg text-bg" : "border border-line text-silver")}
              >
                {m === "all" ? "Todos" : MUSCLE_LABEL[m]}
              </button>
            ))}
          </div>
          <ul className="-mx-2 max-h-[46dvh] overflow-y-auto">
            {list.map((e) => (
              <li key={e.id}>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onPick(e)}
                  className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-card-hi disabled:opacity-50"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[15px]">{e.name}</span>
                    <span className="block text-xs text-dim">
                      {MUSCLE_LABEL[e.muscle_group as Muscle]}
                      {e.equipment ? ` · ${EQUIPMENT_LABEL[e.equipment as keyof typeof EQUIPMENT_LABEL]}` : ""}
                      {e.custom ? " · tuyo" : ""}
                    </span>
                  </span>
                  <Plus className="size-4 shrink-0 text-dim" aria-hidden />
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="px-2 py-3 text-sm text-dim">Ningún ejercicio coincide.</li>}
          </ul>
          <Button variant="secondary" onClick={() => setCreating(true)}>
            <Plus className="size-4" aria-hidden /> Crear ejercicio{q.trim() ? ` «${q.trim()}»` : ""}
          </Button>
        </div>
      ) : null}
    </Sheet>
  );
}

function CreateExerciseForm({ initialName, onCancel, onCreated }: { initialName: string; onCancel: () => void; onCreated: (e: ExerciseOption) => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(createExercise, {
    onSuccess: (data) => {
      const ex = data?.exercise as { id: string; name: string; muscle_group: string; equipment: string | null } | undefined;
      if (ex) onCreated({ ...ex, custom: true });
    },
  });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <Field label="Nombre" error={e.name}>
        <Input name="name" defaultValue={initialName} required maxLength={100} autoFocus aria-invalid={!!e.name} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Músculo principal" error={e.muscle_group}>
          <Select name="muscle_group" defaultValue="chest">
            {MUSCLES.map((m) => <option key={m} value={m}>{MUSCLE_LABEL[m]}</option>)}
          </Select>
        </Field>
        <Field label="Material" error={e.equipment}>
          <Select name="equipment" defaultValue="">
            <option value="">—</option>
            {EQUIPMENT.map((m) => <option key={m} value={m}>{EQUIPMENT_LABEL[m]}</option>)}
          </Select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>Volver</Button>
        <Button type="submit" pending={pending}>Crear</Button>
      </div>
    </form>
  );
}

/** Starts a workout (empty, from a routine or repeating a previous one). */
export function StartWorkoutButton({
  routineId,
  fromWorkoutId,
  label,
  variant = "primary",
  size = "md",
  className,
}: {
  routineId?: string;
  fromWorkoutId?: string;
  label: string;
  variant?: "primary" | "secondary" | "ghost";
  size?: "md" | "sm";
  className?: string;
}) {
  const [pending, start] = useTransition();
  const clientId = useRef<string | null>(null);
  const toast = useToast();
  const router = useRouter();
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      pending={pending}
      onClick={() =>
        start(async () => {
          clientId.current ??= uuid();
          const r = await startWorkout({ routineId, fromWorkoutId, clientId: clientId.current });
          // On success the action redirects; we only get here on failure.
          if (r && !r.ok) {
            toast("error", r.message);
            const active = r.fieldErrors?.workout;
            if (active) router.push(`/gym/workouts/${active}`);
          }
        })
      }
    >
      {pending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" aria-hidden />}
      {label}
    </Button>
  );
}
