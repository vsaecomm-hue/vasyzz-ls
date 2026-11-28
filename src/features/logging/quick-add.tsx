"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { Apple, CheckSquare, Droplet, Dumbbell, Footprints, Moon, Scale, Wallet } from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Field, Input, Segmented, Select, Textarea } from "@/components/ui/field";
import { useActionForm } from "@/hooks/use-action-form";
import { AddFood } from "@/features/nutrition/add-food";
import { addTransaction, createTask, logActivity, logSleep, logWater, logWeight, logWorkout } from "./actions";

export type QuickKind = "food" | "water" | "weight" | "workout" | "activity" | "sleep" | "money" | "task";
export type Category = { id: string; name: string; kind: "income" | "expense" };

type Ctx = { open: (k: QuickKind | "menu") => void };
const QuickAddContext = createContext<Ctx>({ open: () => {} });
export const useQuickAdd = () => useContext(QuickAddContext);

export const QUICK_ACTIONS: { kind: QuickKind; label: string; icon: typeof Apple; color: string }[] = [
  { kind: "food", label: "Comida", icon: Apple, color: "var(--color-nutrition)" },
  { kind: "water", label: "Agua", icon: Droplet, color: "var(--color-water)" },
  { kind: "weight", label: "Peso", icon: Scale, color: "var(--color-fg)" },
  { kind: "workout", label: "Entreno", icon: Dumbbell, color: "var(--color-activity)" },
  { kind: "activity", label: "Pasos", icon: Footprints, color: "var(--color-activity)" },
  { kind: "sleep", label: "Sueño", icon: Moon, color: "var(--color-sleep)" },
  { kind: "money", label: "Gasto", icon: Wallet, color: "var(--color-silver)" },
  { kind: "task", label: "Tarea", icon: CheckSquare, color: "var(--color-silver)" },
];

const TITLES: Record<QuickKind | "menu", string> = {
  menu: "Añadir",
  food: "Añadir alimento",
  water: "Registrar agua",
  weight: "Registrar peso",
  workout: "Registrar entrenamiento",
  activity: "Actividad del día",
  sleep: "Registrar sueño",
  money: "Añadir movimiento",
  task: "Nueva tarea",
};

export function QuickAddProvider({
  children,
  today,
  categories,
}: {
  children: ReactNode;
  today: string;
  categories: Category[];
}) {
  const [kind, setKind] = useState<QuickKind | "menu" | null>(null);
  const close = () => setKind(null);

  return (
    <QuickAddContext value={{ open: setKind }}>
      {children}
      <Sheet open={kind !== null} onClose={close} title={kind ? TITLES[kind] : ""}>
        {kind === "menu" && <QuickMenu onPick={setKind} />}
        {kind === "food" && <AddFood today={today} onDone={close} />}
        {kind === "water" && <WaterForm onDone={close} />}
        {kind === "weight" && <WeightForm today={today} onDone={close} />}
        {kind === "workout" && <WorkoutForm today={today} onDone={close} />}
        {kind === "activity" && <ActivityForm today={today} onDone={close} />}
        {kind === "sleep" && <SleepForm today={today} onDone={close} />}
        {kind === "money" && <MoneyForm today={today} categories={categories} onDone={close} />}
        {kind === "task" && <TaskForm onDone={close} />}
      </Sheet>
    </QuickAddContext>
  );
}

function QuickMenu({ onPick }: { onPick: (k: QuickKind) => void }) {
  return (
    <div className="grid grid-cols-4 gap-2 pb-2">
      {QUICK_ACTIONS.map(({ kind, label, icon: Icon, color }) => (
        <button
          key={kind}
          type="button"
          onClick={() => onPick(kind)}
          className="flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border border-line bg-card-hi text-[13px] font-medium transition-transform active:scale-95"
        >
          <Icon className="size-6" style={{ color }} aria-hidden />
          {label}
        </button>
      ))}
    </div>
  );
}

function FormShell({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-4 pb-2">{children}</div>;
}

function WaterForm({ onDone }: { onDone: () => void }) {
  const { onSubmit, pending, formRef, fieldErrors: e } = useActionForm(logWater, { onSuccess: onDone });
  return (
    <form ref={formRef} onSubmit={onSubmit}>
      <FormShell>
        <div className="grid grid-cols-4 gap-2">
          {[250, 330, 500, 750].map((ml) => (
            <button
              key={ml}
              type="submit"
              name="amount_ml"
              value={ml}
              disabled={pending}
              className="flex h-20 flex-col items-center justify-center rounded-2xl border border-line bg-card-hi transition-transform active:scale-95 disabled:opacity-50"
            >
              <Droplet className="mb-1 size-5 text-water" aria-hidden />
              <span className="tabular text-sm font-semibold">{ml} ml</span>
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <Field label="Otra cantidad (ml)" error={e.amount_ml} className="flex-1">
            <Input name="amount_ml_custom" inputMode="numeric" placeholder="200" aria-invalid={!!e.amount_ml} />
          </Field>
          <Button type="submit" variant="secondary" pending={pending} name="amount_ml" value="custom">
            Añadir
          </Button>
        </div>
      </FormShell>
    </form>
  );
}

function WeightForm({ today, onDone }: { today: string; onDone: () => void }) {
  const { onSubmit, pending, formRef, fieldErrors: e } = useActionForm(logWeight, { onSuccess: onDone });
  return (
    <form ref={formRef} onSubmit={onSubmit}>
      <FormShell>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Peso (kg)" error={e.weight_kg}>
            <Input name="weight_kg" inputMode="decimal" placeholder="78,5" required autoFocus aria-invalid={!!e.weight_kg} />
          </Field>
          <Field label="Grasa corporal (%)" error={e.body_fat_pct} hint="Opcional">
            <Input name="body_fat_pct" inputMode="decimal" placeholder="—" aria-invalid={!!e.body_fat_pct} />
          </Field>
        </div>
        <Field label="Fecha" error={e.day} hint="Un registro por día: si ya existe, se actualiza.">
          <Input name="day" type="date" defaultValue={today} max={today} required />
        </Field>
        <Button type="submit" pending={pending}>Guardar peso</Button>
      </FormShell>
    </form>
  );
}

function WorkoutForm({ today, onDone }: { today: string; onDone: () => void }) {
  const { onSubmit, pending, formRef, fieldErrors: e } = useActionForm(logWorkout, { onSuccess: onDone });
  return (
    <form ref={formRef} onSubmit={onSubmit}>
      <FormShell>
        <Field label="Entrenamiento" error={e.name}>
          <Input name="name" placeholder="p. ej. Push · Pecho y tríceps" required maxLength={80} aria-invalid={!!e.name} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Duración (min)" error={e.duration_min}>
            <Input name="duration_min" inputMode="numeric" placeholder="60" aria-invalid={!!e.duration_min} />
          </Field>
          <Field label="Fecha" error={e.day}>
            <Input name="day" type="date" defaultValue={today} required />
          </Field>
        </div>
        <Field label="Notas" error={e.notes} hint="Series y cargas detalladas: Fase 2 (módulo Gym).">
          <Textarea name="notes" maxLength={1000} placeholder="Sensaciones, ejercicios…" />
        </Field>
        <Button type="submit" pending={pending}>Guardar entrenamiento</Button>
      </FormShell>
    </form>
  );
}

function MoneyForm({ today, categories, onDone }: { today: string; categories: Category[]; onDone: () => void }) {
  const { onSubmit, pending, formRef, fieldErrors: e } = useActionForm(addTransaction, { onSuccess: onDone });
  const [kind, setKind] = useState<"expense" | "income">("expense");
  return (
    <form ref={formRef} onSubmit={onSubmit}>
      <FormShell>
        <Segmented
          name="kind"
          defaultValue="expense"
          onChange={(v) => setKind(v as "expense" | "income")}
          options={[
            { value: "expense", label: "Gasto" },
            { value: "income", label: "Ingreso" },
          ]}
        />
        <Field label="Importe (€)" error={e.amount}>
          <Input name="amount" inputMode="decimal" placeholder="0,00" required className="text-2xl font-semibold" aria-invalid={!!e.amount} />
        </Field>
        <Field label="Categoría" error={e.category_id}>
          <Select name="category_id" key={kind} defaultValue="">
            <option value="">Sin categoría</option>
            {categories
              .filter((c) => c.kind === kind)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Concepto" error={e.description}>
            <Input name="description" maxLength={200} placeholder="Opcional" />
          </Field>
          <Field label="Fecha" error={e.day}>
            <Input name="day" type="date" defaultValue={today} required />
          </Field>
        </div>
        <Button type="submit" pending={pending}>Guardar</Button>
      </FormShell>
    </form>
  );
}

function TaskForm({ onDone }: { onDone: () => void }) {
  const { onSubmit, pending, formRef, fieldErrors: e } = useActionForm(createTask, { onSuccess: onDone });
  return (
    <form ref={formRef} onSubmit={onSubmit}>
      <FormShell>
        <Field label="Tarea" error={e.title}>
          <Input name="title" placeholder="¿Qué hay que hacer?" required maxLength={200} autoFocus aria-invalid={!!e.title} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha límite" error={e.due_on} hint="Opcional">
            <Input name="due_on" type="date" />
          </Field>
          <Field label="Prioridad">
            <Select name="priority" defaultValue="2">
              <option value="1">Alta</option>
              <option value="2">Media</option>
              <option value="3">Baja</option>
            </Select>
          </Field>
        </div>
        <Button type="submit" pending={pending}>Crear tarea</Button>
      </FormShell>
    </form>
  );
}

function ActivityForm({ today, onDone }: { today: string; onDone: () => void }) {
  const { onSubmit, pending, formRef, fieldErrors: e } = useActionForm(logActivity, { onSuccess: onDone });
  return (
    <form ref={formRef} onSubmit={onSubmit}>
      <FormShell>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Pasos" error={e.steps}>
            <Input name="steps" inputMode="numeric" placeholder="8500" autoFocus aria-invalid={!!e.steps} />
          </Field>
          <Field label="Distancia (km)" error={e.distance_km}>
            <Input name="distance_km" inputMode="decimal" placeholder="6,2" aria-invalid={!!e.distance_km} />
          </Field>
          <Field label="Calorías activas" error={e.active_kcal}>
            <Input name="active_kcal" inputMode="numeric" placeholder="450" aria-invalid={!!e.active_kcal} />
          </Field>
          <Field label="Minutos activos" error={e.active_minutes}>
            <Input name="active_minutes" inputMode="numeric" placeholder="45" aria-invalid={!!e.active_minutes} />
          </Field>
        </div>
        <Field label="Fecha" error={e.day} hint="Sustituye los campos que rellenes para ese día. Apple Health: ver hoja de ruta.">
          <Input name="day" type="date" defaultValue={today} max={today} required />
        </Field>
        <Button type="submit" pending={pending}>Guardar actividad</Button>
      </FormShell>
    </form>
  );
}

function SleepForm({ today, onDone }: { today: string; onDone: () => void }) {
  const { onSubmit, pending, formRef, fieldErrors: e } = useActionForm(logSleep, { onSuccess: onDone });
  return (
    <form ref={formRef} onSubmit={onSubmit}>
      <FormShell>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Me acosté" error={e.bed_time}>
            <Input name="bed_time" type="time" defaultValue="23:30" required aria-invalid={!!e.bed_time} />
          </Field>
          <Field label="Me levanté" error={e.wake_time}>
            <Input name="wake_time" type="time" defaultValue="07:30" required aria-invalid={!!e.wake_time} />
          </Field>
        </div>
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-silver">Calidad del descanso</span>
          <Segmented
            name="quality"
            defaultValue="3"
            options={[
              { value: "1", label: "1 · Mala" },
              { value: "2", label: "2" },
              { value: "3", label: "3" },
              { value: "4", label: "4" },
              { value: "5", label: "5 · Top" },
            ]}
          />
        </div>
        <Field label="Noche que terminó el" error={e.day} hint="Fecha en la que te despertaste.">
          <Input name="day" type="date" defaultValue={today} max={today} required />
        </Field>
        <Button type="submit" pending={pending}>Guardar sueño</Button>
      </FormShell>
    </form>
  );
}
