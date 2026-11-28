"use client";

import { useState, useTransition } from "react";
import { Camera, ImagePlus, Ruler, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Segmented } from "@/components/ui/field";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { cn } from "@/lib/cn";
import { deleteProgressPhoto, saveMeasurements, uploadProgressPhoto } from "./actions";
import { MEASURE_FIELDS } from "./fields";


export function MeasurementsButton({ today, last }: { today: string; last?: Record<string, number | null> }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Ruler className="size-4" aria-hidden /> Registrar medidas
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Medidas corporales">
        {open && <MeasurementsForm today={today} last={last} onDone={() => setOpen(false)} />}
      </Sheet>
    </>
  );
}

function MeasurementsForm({ today, last, onDone }: { today: string; last?: Record<string, number | null>; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveMeasurements, { onSuccess: onDone });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <p className="text-xs text-dim">En centímetros. Rellena solo las que midas; el último valor aparece como referencia.</p>
      <div className="grid grid-cols-2 gap-3">
        {MEASURE_FIELDS.map((f) => (
          <Field key={f.name} label={f.label} error={e[f.name]}>
            <Input name={f.name} inputMode="decimal" placeholder={last?.[f.name] ? String(last[f.name]).replace(".", ",") : "—"} aria-invalid={!!e[f.name]} />
          </Field>
        ))}
      </div>
      <Field label="Fecha" error={e.day} hint="Una medición por día: si ya existe, se actualiza.">
        <Input name="day" type="date" defaultValue={today} max={today} required />
      </Field>
      <Button type="submit" pending={pending}>Guardar medidas</Button>
    </form>
  );
}

/** Downscale to ≤1600 px JPEG in the browser (iPhone photos are 3–6 MB). */
async function compress(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("compress"))), "image/jpeg", 0.85));
}

export function PhotoUploadButton({ today }: { today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <ImagePlus className="size-4" aria-hidden /> Añadir foto
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Foto de progreso">
        {open && <PhotoForm today={today} onDone={() => setOpen(false)} />}
      </Sheet>
    </>
  );
}

function PhotoForm({ today, onDone }: { today: string; onDone: () => void }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const { onSubmit, pending, fieldErrors: e } = useActionForm(uploadProgressPhoto, {
    onSuccess: onDone,
    // Send the browser-compressed JPEG instead of the original file.
    transform: (fd) => {
      if (blob) fd.set("photo", new File([blob], "photo.jpg", { type: "image/jpeg" }));
    },
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <label className={cn("relative grid aspect-[3/4] max-h-[45dvh] w-full cursor-pointer place-items-center overflow-hidden rounded-2xl border border-dashed border-line-hi bg-bg/60", preview && "border-solid")}>
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- local object URL preview
          <img src={preview} alt="Vista previa" className="size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-sm text-silver">
            <Camera className="size-6" aria-hidden />
            {busy ? "Preparando…" : "Hacer foto o elegir de la galería"}
          </span>
        )}
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label="Foto"
          onChange={async (ev) => {
            const f = ev.target.files?.[0];
            if (!f) return;
            setBusy(true);
            setError(null);
            try {
              const b = await compress(f);
              setBlob(b);
              setPreview(URL.createObjectURL(b));
            } catch {
              setError("No se pudo leer la imagen. Prueba con otra foto.");
            } finally {
              setBusy(false);
            }
          }}
        />
      </label>
      {(error || e.photo) && <p className="text-xs text-bad" role="alert">{error ?? e.photo}</p>}
      <Segmented name="pose" defaultValue="front" options={[{ value: "front", label: "Frontal" }, { value: "side", label: "Lateral" }, { value: "back", label: "Espalda" }, { value: "other", label: "Otra" }]} />
      <Field label="Fecha" error={e.day}>
        <Input name="day" type="date" defaultValue={today} max={today} required />
      </Field>
      <p className="text-xs text-dim">Se guarda en un almacenamiento privado al que solo accede tu cuenta. Se reduce a 1600 px antes de subirla.</p>
      <Button type="submit" pending={pending || busy} disabled={!blob}>Guardar foto</Button>
    </form>
  );
}

export type Photo = { id: string; url: string | null; taken_on: string; pose: string };
const POSE: Record<string, string> = { front: "Frontal", side: "Lateral", back: "Espalda", other: "Otra" };

/** Gallery: tap up to two photos to compare them side by side. */
export function PhotoGallery({ photos, labelFor }: { photos: Photo[]; labelFor: Record<string, string> }) {
  const [sel, setSel] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const toast = useToast();
  const chosen = photos.filter((p) => sel.includes(p.id)).sort((a, b) => a.taken_on.localeCompare(b.taken_on));

  return (
    <div className="flex flex-col gap-3">
      {chosen.length === 2 && (
        <div className="grid grid-cols-2 gap-2">
          {chosen.map((p) => (
            <figure key={p.id} className="overflow-hidden rounded-xl border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
              {p.url && <img src={p.url} alt={`${POSE[p.pose]} · ${labelFor[p.id]}`} className="aspect-[3/4] w-full object-cover" />}
              <figcaption className="px-2 py-1.5 text-center text-xs text-silver">{labelFor[p.id]}</figcaption>
            </figure>
          ))}
        </div>
      )}
      <p className="text-xs text-dim">{chosen.length === 2 ? "Comparando (antigua → reciente). Toca otra para cambiar." : "Toca dos fotos para compararlas lado a lado."}</p>
      <ul className="grid grid-cols-3 gap-2">
        {photos.map((p) => {
          const on = sel.includes(p.id);
          return (
            <li key={p.id} className="relative">
              <button
                type="button"
                aria-pressed={on}
                aria-label={`${POSE[p.pose]} del ${labelFor[p.id]}`}
                onClick={() => setSel((s) => (on ? s.filter((x) => x !== p.id) : [...s, p.id].slice(-2)))}
                className={cn("block w-full overflow-hidden rounded-xl border-2", on ? "border-fg" : "border-transparent")}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL */}
                {p.url ? <img src={p.url} alt="" className="aspect-[3/4] w-full object-cover" loading="lazy" /> : <span className="block aspect-[3/4] bg-card-hi" />}
              </button>
              <div className="mt-1 flex items-center justify-between gap-1">
                <span className="truncate text-[11px] text-dim">{labelFor[p.id]} · {POSE[p.pose]}</span>
                <button
                  type="button"
                  disabled={pending}
                  aria-label={`Eliminar foto del ${labelFor[p.id]}`}
                  onClick={() => {
                    if (!confirm("¿Eliminar esta foto? No se puede deshacer.")) return;
                    start(async () => {
                      const r = await deleteProgressPhoto(p.id);
                      if (r) toast(r.ok ? "success" : "error", r.message);
                      setSel((s) => s.filter((x) => x !== p.id));
                    });
                  }}
                  className="grid size-7 shrink-0 place-items-center rounded-md text-dim hover:text-bad"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
