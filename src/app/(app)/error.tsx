"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 text-center">
      <div className="grid size-12 place-items-center rounded-2xl bg-bad/10 text-bad">
        <AlertTriangle className="size-5" aria-hidden />
      </div>
      <h1 className="text-lg font-semibold">No se pudo cargar esta pantalla</h1>
      <p className="max-w-72 text-sm text-dim">
        Comprueba tu conexión e inténtalo de nuevo. Tus datos guardados no se han perdido.
        {error.digest ? ` (ref. ${error.digest})` : ""}
      </p>
      <Button variant="secondary" onClick={reset} className="mt-2">Reintentar</Button>
    </div>
  );
}
