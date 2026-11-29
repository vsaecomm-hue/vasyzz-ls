"use client";

import { useState, useTransition } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { cn } from "@/lib/cn";
import { setBusinessModule, updateProfile, updateTargets, updateWidgets } from "./actions";

type Profile = {
  display_name: string | null; height_cm: number | null; birth_date: string | null;
  sex: string | null; timezone: string; currency: string;
};

export function ProfileForm({ profile, timezones }: { profile: Profile; timezones: string[] }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(updateProfile, { resetOnSuccess: false });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label="Nombre" error={e.display_name}>
        <Input name="display_name" defaultValue={profile.display_name ?? ""} maxLength={60} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Altura (cm)" error={e.height_cm}>
          <Input name="height_cm" inputMode="decimal" defaultValue={profile.height_cm ?? ""} aria-invalid={!!e.height_cm} />
        </Field>
        <Field label="Fecha de nacimiento" error={e.birth_date}>
          <Input name="birth_date" type="date" defaultValue={profile.birth_date ?? ""} />
        </Field>
        <Field label="Sexo" error={e.sex}>
          <Select name="sex" defaultValue={profile.sex ?? ""}>
            <option value="">Sin indicar</option>
            <option value="male">Hombre</option>
            <option value="female">Mujer</option>
            <option value="other">Otro</option>
          </Select>
        </Field>
        <Field label="Moneda" error={e.currency}>
          <Select name="currency" defaultValue={profile.currency}>
            <option value="EUR">EUR · €</option>
            <option value="USD">USD · $</option>
            <option value="GBP">GBP · £</option>
            <option value="IDR">IDR · Rp</option>
          </Select>
        </Field>
      </div>
      <Field label="Zona horaria" error={e.timezone} hint="Define qué es «hoy» en todos los registros.">
        <Select name="timezone" defaultValue={profile.timezone}>
          {timezones.map((tz) => (
            <option key={tz} value={tz}>{tz.replaceAll("_", " ")}</option>
          ))}
        </Select>
      </Field>
      <Button type="submit" pending={pending}>Guardar perfil</Button>
    </form>
  );
}

type Targets = Record<string, number | null>;
const TARGET_FIELDS: { name: string; label: string; mode: "numeric" | "decimal" }[] = [
  { name: "kcal", label: "Calorías / día", mode: "numeric" },
  { name: "protein_g", label: "Proteína (g)", mode: "numeric" },
  { name: "carbs_g", label: "Carbohidratos (g)", mode: "numeric" },
  { name: "fat_g", label: "Grasas (g)", mode: "numeric" },
  { name: "water_ml", label: "Agua (ml / día)", mode: "numeric" },
  { name: "steps", label: "Pasos / día", mode: "numeric" },
  { name: "sleep_hours", label: "Sueño (horas)", mode: "decimal" },
  { name: "target_weight_kg", label: "Peso objetivo (kg)", mode: "decimal" },
  { name: "workouts_per_week", label: "Entrenos / semana", mode: "numeric" },
  { name: "english_minutes_week", label: "Inglés (min / semana)", mode: "numeric" },
  { name: "monthly_savings", label: "Ahorro mensual (€)", mode: "decimal" },
];

export function TargetsForm({ targets }: { targets: Targets }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(updateTargets, { resetOnSuccess: false });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        {TARGET_FIELDS.map((f) => (
          <Field key={f.name} label={f.label} error={e[f.name]}>
            <Input name={f.name} inputMode={f.mode} defaultValue={targets[f.name] ?? ""} placeholder="—" aria-invalid={!!e[f.name]} />
          </Field>
        ))}
      </div>
      <p className="text-xs text-dim">Deja un campo vacío para no fijar ese objetivo.</p>
      <Button type="submit" pending={pending}>Guardar objetivos</Button>
    </form>
  );
}

const WIDGET_LABELS: Record<string, string> = {
  nutrition: "Nutrición", water: "Agua", activity: "Pasos", training: "Entrenos", weight: "Peso", sleep: "Sueño",
  finance: "Finanzas", tasks: "Tareas", habits: "Hábitos", goals: "Objetivos", business: "Negocio",
};

export function WidgetsForm({ initial }: { initial: { key: string; visible: boolean }[] }) {
  const [items, setItems] = useState(initial);
  const [pending, start] = useTransition();
  const toast = useToast();
  const dirty = JSON.stringify(items) !== JSON.stringify(initial);

  const move = (i: number, d: -1 | 1) =>
    setItems((arr) => {
      const j = i + d;
      if (j < 0 || j >= arr.length) return arr;
      const copy = [...arr];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });

  return (
    <div>
      <ul className="divide-y divide-line">
        {items.map((w, i) => (
          <li key={w.key} className="flex h-14 items-center gap-2">
            <label className="flex flex-1 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={w.visible}
                onChange={() => setItems((arr) => arr.map((x) => (x.key === w.key ? { ...x, visible: !x.visible } : x)))}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className="relative h-7 w-12 rounded-full bg-line transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-6 after:rounded-full after:bg-silver after:transition-transform peer-checked:bg-fg peer-checked:after:translate-x-5 peer-checked:after:bg-bg peer-focus-visible:outline-2 peer-focus-visible:outline-silver"
              />
              <span className={cn("text-[15px]", !w.visible && "text-dim")}>{WIDGET_LABELS[w.key] ?? w.key}</span>
            </label>
            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Subir ${WIDGET_LABELS[w.key]}`} className="grid size-9 place-items-center rounded-lg text-silver hover:bg-card-hi disabled:opacity-25">
              <ArrowUp className="size-4" />
            </button>
            <button type="button" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Bajar ${WIDGET_LABELS[w.key]}`} className="grid size-9 place-items-center rounded-lg text-silver hover:bg-card-hi disabled:opacity-25">
              <ArrowDown className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      <Button
        className="mt-4 w-full"
        disabled={!dirty}
        pending={pending}
        onClick={() =>
          start(async () => {
            const r = await updateWidgets(items);
            if (r) toast(r.ok ? "success" : "error", r.message);
          })
        }
      >
        Guardar dashboard
      </Button>
    </div>
  );
}

/** Opt-in modules (currently only the VSA Trends business module). */
export function ModulesForm({ business }: { business: boolean }) {
  const [on, setOn] = useState(business);
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-medium">Negocio · VSA Trends</p>
        <p className="text-xs text-dim">Pedidos, publicidad Meta/TikTok y rentabilidad. Si no tienes negocio, déjalo oculto.</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={`Módulo de negocio: ${on ? "visible" : "oculto"}`}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const next = !on;
            setOn(next);
            const r = await setBusinessModule(next);
            if (r) toast(r.ok ? "success" : "error", r.message);
            if (r && !r.ok) setOn(!next);
          })
        }
        className="relative inline-flex h-11 w-14 shrink-0 items-center justify-center"
      >
        <span className={cn("h-7 w-12 rounded-full transition-colors", on ? "bg-good" : "bg-line-hi")} />
        <span className={cn("absolute size-6 rounded-full bg-white shadow transition-transform", on ? "translate-x-2.5" : "-translate-x-2.5")} />
      </button>
    </div>
  );
}
