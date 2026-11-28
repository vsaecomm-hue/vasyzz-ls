"use client";

import { useTransition } from "react";
import { Check, Loader2, Pencil, Plus, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { SheetButton } from "@/components/ui/sheet-button";
import { useToast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { cn } from "@/lib/cn";
import { saveSupplement, takeSupplement, undoSupplement } from "./actions";
import { SUPPLEMENT_UNITS, type Supplement } from "./types";

function SupplementForm({ s, onDone }: { s?: Supplement; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveSupplement, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      {s && <input type="hidden" name="id" value={s.id} />}
      <Field label="Nombre" error={e.name}><Input name="name" defaultValue={s?.name ?? ""} required maxLength={80} autoFocus={!s} placeholder="Creatina, vitamina D…" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Dosis" error={e.default_amount}><Input name="default_amount" inputMode="decimal" defaultValue={s ? String(s.default_amount).replace(".", ",") : ""} required /></Field>
        <Field label="Unidad" error={e.unit}>
          <Select name="unit" defaultValue={s?.unit ?? "g"}>{Object.entries(SUPPLEMENT_UNITS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        </Field>
      </div>
      <Field label="Hora habitual" hint="Opcional. Se usa para el recordatorio." error={e.schedule_time}><Input name="schedule_time" type="time" defaultValue={s?.schedule_time?.slice(0, 5) ?? ""} /></Field>
      <label className="flex min-h-11 items-center gap-3 text-[15px]">
        <input type="checkbox" name="remind" defaultChecked={s?.remind ?? false} className="size-5 accent-[var(--color-fg)]" />
        Recordármelo cada día a esa hora
      </label>
      {s && (
        <label className="flex min-h-11 items-center gap-3 text-[15px]">
          <input type="checkbox" name="active" defaultChecked={s.active} className="size-5 accent-[var(--color-fg)]" />
          Activo (desmárcalo si lo dejas de tomar; se conserva el historial)
        </label>
      )}
      <Button type="submit" pending={pending}>{s ? "Guardar" : "Añadir suplemento"}</Button>
    </form>
  );
}

export function NewSupplementButton({ primary }: { primary?: boolean }) {
  return (
    <SheetButton title="Nuevo suplemento" label="Suplemento" icon={<Plus className="size-4" aria-hidden />} variant={primary ? "primary" : "secondary"} size={primary ? "md" : "sm"} className={primary ? "w-full" : undefined}>
      {(close) => <SupplementForm onDone={close} />}
    </SheetButton>
  );
}

export function EditSupplementButton({ s }: { s: Supplement }) {
  return (
    <SheetButton title="Editar suplemento" label="" ariaLabel={`Editar ${s.name}`} icon={<Pencil className="size-4" aria-hidden />} variant="ghost" size="icon">
      {(close) => <SupplementForm s={s} onDone={close} />}
    </SheetButton>
  );
}

/** One tap = one intake (idempotent per tap); shows how many today. */
export function TakeButton({ s, day, takenCount }: { s: Supplement; day: string; takenCount: number }) {
  const { onSubmit, pending } = useActionForm(takeSupplement, { resetOnSuccess: false });
  const [undoing, startUndo] = useTransition();
  const toast = useToast();
  const taken = takenCount > 0;
  return (
    <div className="flex shrink-0 items-center gap-1">
      {taken && (
        <button
          type="button"
          disabled={undoing}
          onClick={() => startUndo(async () => { const r = await undoSupplement(s.id, day); if (r) toast(r.ok ? "success" : "error", r.message); })}
          className="grid size-10 place-items-center rounded-xl text-dim hover:bg-card-hi hover:text-fg"
          aria-label={`Deshacer toma de ${s.name}`}
        >
          {undoing ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Undo2 className="size-4" aria-hidden />}
        </button>
      )}
      <form onSubmit={onSubmit}>
        <input type="hidden" name="supplement_id" value={s.id} />
        <input type="hidden" name="day" value={day} />
        <button
          type="submit"
          disabled={pending}
          aria-label={taken ? `Registrar otra toma de ${s.name}` : `Marcar ${s.name} como tomado`}
          className={cn(
            "flex h-10 min-w-24 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition-colors disabled:opacity-60",
            taken ? "bg-good/15 text-good" : "bg-fg text-bg",
          )}
        >
          {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : taken ? <Check className="size-4" aria-hidden /> : null}
          {taken ? (takenCount > 1 ? `${takenCount}×` : "Tomado") : "Tomar"}
        </button>
      </form>
    </div>
  );
}
