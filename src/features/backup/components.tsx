"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, KeyRound, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { createIngestToken } from "./actions";

type Preview = { name: string; exported: string; total: number; photos: number; json: string };

export function RestoreBackup() {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [result, setResult] = useState<{ restored: number; existing: number } | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();

  async function onFile(file: File | undefined) {
    setResult(null);
    setPreview(null);
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) return toast("error", "El archivo supera el límite de 4 MB para restaurar desde la app.");
    try {
      const json = await file.text();
      const parsed = JSON.parse(json) as { app?: string; exported_at?: string; data?: Record<string, unknown[]> };
      if (parsed.app !== "VASYZZ LS" || !parsed.data) return toast("error", "Este archivo no es una exportación de VASYZZ LS.");
      const total = Object.entries(parsed.data).filter(([k]) => k !== "progress_photos").reduce((a, [, v]) => a + (Array.isArray(v) ? v.length : 0), 0);
      setPreview({ name: file.name, exported: parsed.exported_at?.slice(0, 10) ?? "?", total, photos: parsed.data.progress_photos?.length ?? 0, json });
    } catch {
      toast("error", "No se pudo leer el archivo (¿es un JSON válido?).");
    }
  }

  const restore = () =>
    start(async () => {
      if (!preview) return;
      const res = await fetch("/api/backup/restore", { method: "POST", headers: { "Content-Type": "application/json" }, body: preview.json });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; result?: Record<string, { in_file: number; restored: number }> };
      if (!res.ok || !body.ok) {
        toast("error", body.error === "not_an_export" ? "Este archivo no es una exportación de VASYZZ LS." : body.error === "too_large" ? "El archivo es demasiado grande." : "No se pudo restaurar. No se ha modificado nada.");
        return;
      }
      const vals = Object.values(body.result ?? {});
      const restored = vals.reduce((a, v) => a + v.restored, 0);
      const inFile = vals.reduce((a, v) => a + v.in_file, 0);
      setResult({ restored, existing: inFile - restored });
      setPreview(null);
      toast("success", `Restauración completada: ${restored} registros recuperados`);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-3">
      <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-line-hi px-4 text-sm font-medium text-silver hover:text-fg">
        <Upload className="size-4" aria-hidden />
        Elegir archivo de copia (.json)
        <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      {preview && (
        <div className="rounded-xl border border-line bg-card-hi p-3 text-sm text-silver">
          <p className="truncate font-medium text-fg">{preview.name}</p>
          <p>Exportado el {preview.exported} · {preview.total.toLocaleString("es-ES")} registros.</p>
          {preview.photos > 0 && <p className="mt-1 text-xs text-dim">{preview.photos} fotos de progreso no se incluyen en la copia (solo sus datos), así que no se restauran.</p>}
          <p className="mt-1 text-xs text-dim">Solo se añaden los registros que falten; nada de lo que ya tienes se borra ni se duplica.</p>
          <Button type="button" className="mt-3 w-full" pending={pending} onClick={restore}>Restaurar</Button>
        </div>
      )}
      {result && (
        <p role="status" className="flex items-start gap-2 text-sm text-good">
          <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
          {result.restored} registros recuperados{result.existing ? `; ${result.existing} ya existían y se han dejado como estaban` : ""}.
        </p>
      )}
    </div>
  );
}

export function NewIngestToken() {
  const [name, setName] = useState("iPhone");
  const [token, setToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();

  if (token) {
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-good/30 bg-good/10 p-3">
        <p className="text-sm text-good">Cópialo ahora y pégalo en el atajo. No se volverá a mostrar.</p>
        <code className="break-all rounded-lg bg-bg/60 p-2 text-xs text-fg" aria-label="Token">{token}</code>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(token).then(() => setCopied(true), () => toast("error", "No se pudo copiar; selecciónalo manualmente"));
          }}
        >
          {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied ? "Copiado" : "Copiar token"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setToken(null)}>Hecho</Button>
      </div>
    );
  }

  return (
    <form
      className="flex items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await createIngestToken(name);
          if (r?.ok && r.data?.token) setToken(String(r.data.token));
          else if (r) toast("error", r.message);
        });
      }}
    >
      <div className="flex-1"><Field label="Nombre del dispositivo"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required /></Field></div>
      <Button type="submit" size="md" pending={pending}><KeyRound className="size-4" aria-hidden />Crear token</Button>
    </form>
  );
}
