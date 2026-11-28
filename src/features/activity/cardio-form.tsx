"use client";

import { useState } from "react";
import { HeartPulse } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useActionForm } from "@/hooks/use-action-form";
import { logCardio } from "./actions";
import { CARDIO_KINDS, CARDIO_LABEL } from "./types";

export function CardioButton({ today }: { today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        <HeartPulse className="size-4" aria-hidden /> Cardio
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Sesión de cardio">
        {open && <CardioForm today={today} onDone={() => setOpen(false)} />}
      </Sheet>
    </>
  );
}

function CardioForm({ today, onDone }: { today: string; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(logCardio, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tipo" error={e.kind}>
          <Select name="kind" defaultValue="walk">
            {CARDIO_KINDS.map((k) => <option key={k} value={k}>{CARDIO_LABEL[k]}</option>)}
          </Select>
        </Field>
        <Field label="Duración (min)" error={e.duration_min}>
          <Input name="duration_min" inputMode="decimal" required autoFocus aria-invalid={!!e.duration_min} />
        </Field>
        <Field label="Distancia (km)" error={e.distance_km}><Input name="distance_km" inputMode="decimal" placeholder="—" /></Field>
        <Field label="Calorías" error={e.kcal}><Input name="kcal" inputMode="numeric" placeholder="—" /></Field>
        <Field label="FC media (ppm)" error={e.avg_hr}><Input name="avg_hr" inputMode="numeric" placeholder="—" aria-invalid={!!e.avg_hr} /></Field>
        <Field label="FC máxima (ppm)" error={e.max_hr}><Input name="max_hr" inputMode="numeric" placeholder="—" aria-invalid={!!e.max_hr} /></Field>
      </div>
      <Field label="Fecha" error={e.day}><Input name="day" type="date" defaultValue={today} max={today} required /></Field>
      <Field label="Notas" error={e.note}><Textarea name="note" maxLength={500} className="min-h-16" /></Field>
      <p className="text-xs text-dim">La frecuencia cardíaca se introduce a mano desde tu reloj o banda. La importación automática llegará con Apple Health.</p>
      <Button type="submit" pending={pending}>Guardar sesión</Button>
    </form>
  );
}
