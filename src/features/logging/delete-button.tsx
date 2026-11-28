"use client";

import { useState, useTransition } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { deleteRecord, type DeletableTable } from "./actions";

/** Two-step delete (tap → confirm) so records are never removed by accident. */
export function DeleteButton({ table, id, label }: { table: DeletableTable; id: string; label: string }) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();

  if (pending) return <Loader2 className="size-4 animate-spin text-dim" aria-label="Eliminando" />;

  if (confirming) {
    return (
      <span className="flex items-center gap-1">
        <button
          type="button"
          onClick={() =>
            start(async () => {
              const r = await deleteRecord(table, id);
              if (r) toast(r.ok ? "success" : "error", r.message);
              setConfirming(false);
            })
          }
          className="h-8 rounded-lg bg-bad/15 px-2.5 text-xs font-semibold text-bad"
        >
          Eliminar
        </button>
        <button type="button" onClick={() => setConfirming(false)} className="h-8 rounded-lg px-2 text-xs text-dim">
          No
        </button>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setConfirming(true)}
      aria-label={`Eliminar ${label}`}
      className="grid size-8 place-items-center rounded-lg text-dim transition-colors hover:bg-card-hi hover:text-bad"
    >
      <Trash2 className="size-4" aria-hidden />
    </button>
  );
}
