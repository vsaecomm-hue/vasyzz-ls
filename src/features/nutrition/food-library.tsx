"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import { Loader2, Pencil, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { deleteFood, deleteSavedMeal, saveFood, setFoodFavorite } from "./actions";
import { FoodFields } from "./add-food";
import { STATE_LABEL } from "./types";

export type LibraryFood = {
  id: string; name: string; brand: string | null; barcode: string | null; state: "raw" | "cooked" | "na";
  kcal_100: number; protein_100: number; carbs_100: number; fat_100: number; fiber_100: number | null; sugar_100: number | null;
  unit_label: string | null; unit_grams: number | null; is_favorite: boolean; times_used: number; source: string;
};

const SOURCE: Record<string, string> = { manual: "Creado por ti", open_food_facts: "Open Food Facts", reference: "Referencia USDA", ai: "IA" };

export function FoodLibrary({ foods }: { foods: LibraryFood[] }) {
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<LibraryFood | null>(null);
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const list = useMemo(() => foods.filter((f) => norm(`${f.name} ${f.brand ?? ""}`).includes(norm(q.trim()))), [foods, q]);

  return (
    <div>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={`Filtrar ${foods.length} alimentos…`}
        aria-label="Filtrar alimentos"
        className="mb-2 h-11 w-full rounded-xl border border-line bg-bg/60 px-3.5 text-fg outline-none placeholder:text-dim focus:border-silver/60"
      />
      {list.length === 0 ? (
        <p className="py-4 text-sm text-dim">{foods.length ? "Ningún alimento coincide." : "Tu base está vacía. Los alimentos que añadas, escanees o crees aparecerán aquí."}</p>
      ) : (
        <ul className="divide-y divide-line">
          {list.map((f) => (
            <FoodRow key={f.id} food={f} onEdit={() => setEditing(f)} />
          ))}
        </ul>
      )}
      <Sheet open={editing !== null} onClose={() => setEditing(null)} title="Editar alimento">
        {editing && <EditFood food={editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  );
}

function FoodRow({ food, onEdit }: { food: LibraryFood; onEdit: () => void }) {
  const [fav, setFav] = useOptimistic(food.is_favorite);
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const toast = useToast();
  const state = STATE_LABEL[food.state];

  return (
    <li className="flex min-h-14 items-center gap-1 py-2">
      <button
        type="button"
        aria-pressed={fav}
        aria-label={fav ? `Quitar ${food.name} de favoritos` : `Marcar ${food.name} como favorito`}
        onClick={() => start(async () => {
          setFav(!fav);
          const r = await setFoodFavorite(food.id, !fav);
          if (r && !r.ok) toast("error", r.message);
        })}
        className="grid size-9 shrink-0 place-items-center rounded-lg text-dim hover:text-fg"
      >
        <Star className={cn("size-4", fav && "fill-current text-fg")} />
      </button>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px]">{food.name}</p>
        <p className="tabular truncate text-xs text-dim">
          {formatNumber(food.kcal_100)} kcal · P {formatNumber(food.protein_100, 1)} · C {formatNumber(food.carbs_100, 1)} · G {formatNumber(food.fat_100, 1)} /100 g
          {state ? ` · ${state}` : ""} · {SOURCE[food.source] ?? food.source}
          {food.times_used ? ` · usado ${food.times_used}×` : ""}
        </p>
      </div>
      {confirm ? (
        <span className="flex items-center gap-1">
          <button
            type="button"
            disabled={pending}
            onClick={() => start(async () => {
              const r = await deleteFood(food.id);
              if (r) toast(r.ok ? "success" : "error", r.message);
              setConfirm(false);
            })}
            className="h-8 rounded-lg bg-bad/15 px-2.5 text-xs font-semibold text-bad"
          >
            {pending ? <Loader2 className="size-3.5 animate-spin" /> : "Eliminar"}
          </button>
          <button type="button" onClick={() => setConfirm(false)} className="h-8 px-2 text-xs text-dim">No</button>
        </span>
      ) : (
        <>
          <button type="button" onClick={onEdit} aria-label={`Editar ${food.name}`} className="grid size-8 place-items-center rounded-lg text-dim hover:bg-card-hi hover:text-fg">
            <Pencil className="size-4" />
          </button>
          <button type="button" onClick={() => setConfirm(true)} aria-label={`Eliminar ${food.name}`} className="grid size-8 place-items-center rounded-lg text-dim hover:bg-card-hi hover:text-bad">
            <Trash2 className="size-4" />
          </button>
        </>
      )}
    </li>
  );
}

function EditFood({ food, onDone }: { food: LibraryFood; onDone: () => void }) {
  const { onSubmit, pending, fieldErrors: e } = useActionForm(saveFood, { onSuccess: onDone, resetOnSuccess: false });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <input type="hidden" name="id" value={food.id} />
      <FoodFields e={e} initial={food} />
      <p className="text-xs text-dim">Los cambios se aplican a registros futuros. Lo que ya registraste conserva sus valores (puedes editarlos uno a uno).</p>
      <Button type="submit" pending={pending}>Guardar alimento</Button>
    </form>
  );
}

export function SavedMealRow({ id, name, summary, kcal }: { id: string; name: string; summary: string; kcal: number }) {
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const toast = useToast();
  return (
    <li className="flex min-h-14 items-center gap-2 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px]">{name}</p>
        <p className="truncate text-xs text-dim">{summary}</p>
      </div>
      <span className="tabular shrink-0 text-sm font-medium">{formatNumber(kcal)} kcal</span>
      {confirm ? (
        <Button size="sm" variant="danger" pending={pending} onClick={() => start(async () => {
          const r = await deleteSavedMeal(id);
          if (r) toast(r.ok ? "success" : "error", r.message);
        })}>Eliminar</Button>
      ) : (
        <button type="button" onClick={() => setConfirm(true)} aria-label={`Eliminar comida guardada ${name}`} className="grid size-8 place-items-center rounded-lg text-dim hover:bg-card-hi hover:text-bad">
          <Trash2 className="size-4" />
        </button>
      )}
    </li>
  );
}
