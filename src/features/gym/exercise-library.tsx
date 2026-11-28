"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { deleteExercise } from "./actions";
import { ExercisePicker, type ExerciseOption } from "./components";
import { MUSCLES, MUSCLE_LABEL, type Muscle } from "./types";

export type LibraryExercise = ExerciseOption & { maxWeight: number | null; sessions: number };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function ExerciseLibrary({ exercises }: { exercises: LibraryExercise[] }) {
  const [q, setQ] = useState("");
  const [muscle, setMuscle] = useState<Muscle | "all" | "done">("all");
  const [creating, setCreating] = useState(false);
  const router = useRouter();
  const list = useMemo(
    () =>
      exercises.filter(
        (e) => (muscle === "all" || (muscle === "done" ? e.sessions > 0 : e.muscle_group === muscle)) && norm(e.name).includes(norm(q.trim())),
      ),
    [exercises, q, muscle],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-dim" aria-hidden />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Buscar en ${exercises.length} ejercicios…`} aria-label="Buscar ejercicio" className="h-11 w-full rounded-xl border border-line bg-bg/60 pl-10 pr-3 text-fg outline-none placeholder:text-dim focus:border-silver/60" />
      </div>
      <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
        {(["all", "done", ...MUSCLES] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMuscle(m)} className={cn("h-8 shrink-0 rounded-lg px-3 text-xs font-medium", muscle === m ? "bg-fg text-bg" : "border border-line text-silver")}>
            {m === "all" ? "Todos" : m === "done" ? "Con historial" : MUSCLE_LABEL[m]}
          </button>
        ))}
      </div>
      <ul className="divide-y divide-line">
        {list.map((e) => <Row key={e.id} e={e} />)}
        {!list.length && <li className="py-4 text-sm text-dim">Ningún ejercicio coincide.</li>}
      </ul>
      <Button variant="secondary" onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden /> Crear ejercicio</Button>
      <ExercisePicker createOnly open={creating} onClose={() => setCreating(false)} exercises={[]} onPick={(ex) => { setCreating(false); router.push(`/gym/exercises/${ex.id}`); }} />
    </div>
  );
}

function Row({ e }: { e: LibraryExercise }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <li className="flex min-h-14 items-center gap-2">
      <Link href={`/gym/exercises/${e.id}`} className="flex min-w-0 flex-1 items-center gap-3 py-2">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px]">{e.name}</span>
          <span className="tabular block text-xs text-dim">
            {MUSCLE_LABEL[e.muscle_group as Muscle]}{e.custom ? " · tuyo" : ""}{e.sessions ? ` · ${e.sessions} ${e.sessions === 1 ? "sesión" : "sesiones"}` : ""}
          </span>
        </span>
        {e.maxWeight !== null && <span className="tabular shrink-0 text-sm font-semibold">{formatNumber(e.maxWeight, 1)} kg</span>}
        <ChevronRight className="size-4 shrink-0 text-dim" aria-hidden />
      </Link>
      {e.custom && e.sessions === 0 && (
        <button type="button" disabled={pending} aria-label={`Eliminar ${e.name}`} onClick={() => start(async () => {
          if (!confirm(`¿Eliminar «${e.name}»?`)) return;
          const r = await deleteExercise(e.id);
          if (r) toast(r.ok ? "success" : "error", r.message);
        })} className="grid size-8 place-items-center rounded-lg text-dim hover:text-bad">
          <Trash2 className="size-4" />
        </button>
      )}
    </li>
  );
}
