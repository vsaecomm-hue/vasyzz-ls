"use client";

import { useRef, useState, useTransition } from "react";
import { BookmarkPlus, Copy, Loader2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Segmented } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { DeleteButton } from "@/features/logging/delete-button";
import { useActionForm } from "@/hooks/use-action-form";
import { formatNumber } from "@/lib/format";
import { uuid } from "@/lib/uuid";
import { copyMeal, saveMealAsFavorite, updateFoodEntry } from "./actions";
import { MEAL_OPTIONS, STATE_LABEL } from "./types";

export type DiaryEntry = {
  id: string; meal: string; name: string; state: "raw" | "cooked" | "na"; quantity: number; unit: string;
  unit_label: string | null; grams: number; kcal: number; protein_g: number; carbs_g: number; fat_g: number;
};

/** One logged food. Tap to edit any value. */
export function EntryRow({ entry, day, today }: { entry: DiaryEntry; day: string; today: string }) {
  const [open, setOpen] = useState(false);
  const state = STATE_LABEL[entry.state];
  const qty = entry.unit === "unit" && entry.unit_label ? `${formatNumber(entry.quantity, 2)} ${entry.unit_label} · ${formatNumber(entry.grams)} g` : `${formatNumber(entry.grams)} g`;
  return (
    <li className="flex min-h-14 items-center gap-2 py-2">
      <button type="button" onClick={() => setOpen(true)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`Editar ${entry.name}`}>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px]">{entry.name}</p>
          <p className="tabular truncate text-xs text-dim">
            {qty}{state ? ` ${state}` : ""} · P {formatNumber(entry.protein_g)} · C {formatNumber(entry.carbs_g)} · G {formatNumber(entry.fat_g)}
          </p>
        </div>
        <span className="tabular shrink-0 text-sm font-medium">{formatNumber(entry.kcal)} kcal</span>
        <Pencil className="size-3.5 shrink-0 text-dim" aria-hidden />
      </button>
      <DeleteButton table="food_entries" id={entry.id} label={entry.name} />
      <Sheet open={open} onClose={() => setOpen(false)} title="Editar registro">
        {open && <EditEntryForm entry={entry} day={day} today={today} onDone={() => setOpen(false)} />}
      </Sheet>
    </li>
  );
}

function EditEntryForm({ entry, day, today, onDone }: { entry: DiaryEntry; day: string; today: string; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(updateFoodEntry, { onSuccess: onDone, resetOnSuccess: false });
  const [rescale, setRescale] = useState(true);
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <input type="hidden" name="id" value={entry.id} />
      <Field label="Alimento" error={e.name}><Input name="name" defaultValue={entry.name} required maxLength={160} /></Field>
      <Segmented name="meal" defaultValue={entry.meal} options={[...MEAL_OPTIONS]} />
      <div>
        <span className="mb-1.5 block text-[13px] font-medium text-silver">Peso referido a</span>
        <Segmented name="state" defaultValue={entry.state} options={[{ value: "raw", label: "Crudo" }, { value: "cooked", label: "Cocinado" }, { value: "na", label: "No aplica" }]} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Cantidad (g)" error={e.grams}><Input name="grams" inputMode="decimal" defaultValue={entry.grams} required /></Field>
        <Field label="Fecha" error={e.day}><Input name="day" type="date" defaultValue={day} max={today} required /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-silver">
        <input type="checkbox" name="rescale" checked={rescale} onChange={(ev) => setRescale(ev.target.checked)} className="size-4 accent-white" />
        Recalcular valores al cambiar los gramos
      </label>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Calorías" error={e.kcal}><Input name="kcal" inputMode="decimal" defaultValue={entry.kcal} required /></Field>
        <Field label="Proteína (g)" error={e.protein_g}><Input name="protein_g" inputMode="decimal" defaultValue={entry.protein_g} required /></Field>
        <Field label="Carbos (g)" error={e.carbs_g}><Input name="carbs_g" inputMode="decimal" defaultValue={entry.carbs_g} required /></Field>
        <Field label="Grasas (g)" error={e.fat_g}><Input name="fat_g" inputMode="decimal" defaultValue={entry.fat_g} required /></Field>
      </div>
      <p className="text-xs text-dim">{rescale ? "Si cambias los gramos, calorías y macros se recalculan en proporción. Desmarca para fijarlos a mano." : "Se guardarán exactamente los valores escritos."}</p>
      <Button type="submit" pending={pending}>Guardar cambios</Button>
    </form>
  );
}

/** Per-meal actions: repeat from the previous day, save as a favourite meal. */
export function MealActions({ day, prevDay, meal, label, hasEntries, canWrite }: { day: string; prevDay: string; meal: string; label: string; hasEntries: boolean; canWrite: boolean }) {
  const [pending, start] = useTransition();
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState(label);
  const copyId = useRef("");
  const toast = useToast();

  return (
    <div className="flex items-center gap-1">
      {canWrite && (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              copyId.current ||= uuid();
              const r = await copyMeal(prevDay, meal, day, meal, copyId.current);
              if (r) toast(r.ok ? "success" : "error", r.message);
              if (r?.ok) copyId.current = "";
            })
          }
          className="flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-silver hover:bg-card-hi hover:text-fg"
          aria-label={`Repetir ${label.toLowerCase()} del día anterior`}
        >
          {pending ? <Loader2 className="size-3.5 animate-spin" /> : <Copy className="size-3.5" aria-hidden />}
          Repetir de ayer
        </button>
      )}
      {hasEntries && (
        <button type="button" onClick={() => setNaming(true)} className="grid size-8 place-items-center rounded-lg text-silver hover:bg-card-hi hover:text-fg" aria-label={`Guardar ${label.toLowerCase()} como comida favorita`}>
          <BookmarkPlus className="size-4" aria-hidden />
        </button>
      )}
      <Sheet open={naming} onClose={() => setNaming(false)} title="Guardar como comida favorita">
        {naming && (
          <form
            className="flex flex-col gap-4 pb-2"
            onSubmit={(ev) => {
              ev.preventDefault();
              start(async () => {
                const r = await saveMealAsFavorite(day, meal, name);
                if (r) toast(r.ok ? "success" : "error", r.message);
                if (r?.ok) setNaming(false);
              });
            }}
          >
            <Field label="Nombre"><Input value={name} onChange={(ev) => setName(ev.target.value)} maxLength={120} required autoFocus /></Field>
            <p className="text-xs text-dim">Podrás añadirla de nuevo con un toque desde «Añadir alimento → Mis comidas».</p>
            <Button type="submit" pending={pending}>Guardar</Button>
          </form>
        )}
      </Sheet>
    </div>
  );
}
