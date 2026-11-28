"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { ArrowLeft, Barcode, Check, Database, Globe, Loader2, PenLine, ScanLine, Search, Sparkles, Star, Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Segmented, Select, Textarea } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useActionForm } from "@/hooks/use-action-form";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { macrosFor, portionGrams } from "@/lib/nutrition/calc";
import { uuid } from "@/lib/uuid";
import { BarcodeScanner } from "./barcode-scanner";
import {
  listSavedMeals, logFood, logFoodBatch, logSavedMeal, lookupBarcode, resolveMealText, saveFood, searchFoods, searchOpenFoodFacts,
} from "./actions";
import { MEAL_OPTIONS, STATE_LABEL, defaultMeal, type FoodHit, type ResolvedItem } from "./types";

type Tab = "search" | "text" | "scan" | "meals" | "manual";

const TABS: { key: Tab; label: string; icon: typeof Search }[] = [
  { key: "search", label: "Buscar", icon: Search },
  { key: "text", label: "Texto", icon: Sparkles },
  { key: "scan", label: "Escanear", icon: ScanLine },
  { key: "meals", label: "Mis comidas", icon: Utensils },
  { key: "manual", label: "Nuevo", icon: PenLine },
];

export function AddFood({ today, onDone }: { today: string; onDone: () => void }) {
  const [tab, setTab] = useState<Tab>("search");
  const [selected, setSelected] = useState<FoodHit | null>(null);
  const [prefillBarcode, setPrefillBarcode] = useState<string | undefined>();

  if (selected) return <PortionStep hit={selected} today={today} onBack={() => setSelected(null)} onDone={onDone} />;

  return (
    <div className="flex flex-col gap-4 pb-2">
      <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto px-1" role="tablist" aria-label="Forma de añadir">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-3 text-sm font-medium transition-colors",
              tab === key ? "bg-fg text-bg" : "border border-line text-silver",
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>
      {tab === "search" && <SearchTab onPick={setSelected} />}
      {tab === "text" && <TextTab today={today} onDone={onDone} />}
      {tab === "scan" && (
        <ScanTab
          onPick={setSelected}
          onNotFound={(code) => {
            setPrefillBarcode(code);
            setTab("manual");
          }}
        />
      )}
      {tab === "meals" && <MealsTab today={today} onDone={onDone} />}
      {tab === "manual" && <ManualTab barcode={prefillBarcode} onCreated={setSelected} />}
    </div>
  );
}

// ---------------------------------------------------------------------------
function SourceBadge({ hit }: { hit: FoodHit }) {
  const map = {
    mine: { label: "Tuyo", icon: Database },
    reference: { label: "Referencia", icon: Database },
    off: { label: "Open Food Facts", icon: Globe },
  } as const;
  const { label, icon: Icon } = map[hit.origin];
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-line px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-dim">
      <Icon className="size-2.5" aria-hidden />
      {label}
    </span>
  );
}

function HitRow({ hit, onPick }: { hit: FoodHit; onPick: (h: FoodHit) => void }) {
  const state = STATE_LABEL[hit.state];
  return (
    <li>
      <button type="button" onClick={() => onPick(hit)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-card-hi">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-[15px]">
            {hit.is_favorite && <Star className="size-3.5 shrink-0 fill-current text-silver" aria-label="Favorito" />}
            <span className="truncate">{hit.name}</span>
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-dim">
            <SourceBadge hit={hit} />
            {hit.brand && <span className="truncate">{hit.brand}</span>}
            {state && <span>· {state}</span>}
          </p>
        </div>
        <div className="tabular shrink-0 text-right text-xs text-dim">
          <span className="block text-sm font-semibold text-fg">{formatNumber(hit.kcal_100)}</span>
          kcal/100 g
        </div>
      </button>
    </li>
  );
}

function SearchTab({ onPick }: { onPick: (h: FoodHit) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<FoodHit[]>([]);
  const [off, setOff] = useState<{ q: string; hits: FoodHit[]; failed: boolean } | null>(null);
  const [pending, start] = useTransition();
  const [offPending, startOff] = useTransition();

  useEffect(() => {
    const t = setTimeout(() => start(async () => setHits(await searchFoods(q).catch(() => []))), q ? 220 : 0);
    return () => clearTimeout(t);
  }, [q]);

  const term = q.trim();
  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-dim" aria-hidden />
        <input
          autoFocus
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Arroz, pollo, yogur griego…"
          aria-label="Buscar alimento"
          className="h-12 w-full rounded-xl border border-line bg-bg/60 pl-10 pr-10 text-fg outline-none placeholder:text-dim focus:border-silver/60"
        />
        {pending && <Loader2 className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-dim" aria-hidden />}
      </div>

      <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-dim">
        {term.length < 2 ? "Favoritos y recientes" : "Tus alimentos y referencia"}
      </p>
      {hits.length === 0 && !pending ? (
        <p className="px-1 text-sm text-dim">
          {term.length < 2 ? "Aún no has usado ningún alimento. Busca uno o créalo en «Nuevo»." : "Sin coincidencias en tu base ni en la referencia."}
        </p>
      ) : (
        <ul className="-mx-2">{hits.map((h) => <HitRow key={`${h.origin}-${h.ref}`} hit={h} onPick={onPick} />)}</ul>
      )}

      {term.length >= 3 && (
        <div className="border-t border-line pt-3">
          {off?.q === term ? (
            off.failed ? (
              <p className="px-1 text-sm text-bad" role="alert">Open Food Facts no responde ahora mismo. Inténtalo más tarde o crea el alimento.</p>
            ) : off.hits.length === 0 ? (
              <p className="px-1 text-sm text-dim">Open Food Facts no tiene productos con datos nutricionales completos para «{term}».</p>
            ) : (
              <>
                <p className="px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-dim">Open Food Facts · productos envasados</p>
                <ul className="-mx-2">{off.hits.map((h) => <HitRow key={`off-${h.ref}`} hit={h} onPick={onPick} />)}</ul>
              </>
            )
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="w-full"
              pending={offPending}
              onClick={() => startOff(async () => {
                const r = await searchOpenFoodFacts(term).catch(() => ({ ok: false, hits: [] }));
                setOff({ q: term, hits: r.hits, failed: !r.ok });
              })}
            >
              <Globe className="size-4" aria-hidden />
              Buscar «{term}» en Open Food Facts
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
function MacroPreview({ m }: { m: { kcal: number; protein_g: number; carbs_g: number; fat_g: number } | null }) {
  return (
    <div className="grid grid-cols-4 gap-2 text-center" aria-live="polite">
      {[
        { l: "kcal", v: m ? formatNumber(m.kcal) : "—" },
        { l: "Proteína", v: m ? `${formatNumber(m.protein_g, 1)} g` : "—" },
        { l: "Carbos", v: m ? `${formatNumber(m.carbs_g, 1)} g` : "—" },
        { l: "Grasas", v: m ? `${formatNumber(m.fat_g, 1)} g` : "—" },
      ].map((x) => (
        <div key={x.l} className="rounded-xl bg-card-hi px-1 py-2.5">
          <p className="tabular text-[15px] font-semibold">{x.v}</p>
          <p className="text-[11px] text-dim">{x.l}</p>
        </div>
      ))}
    </div>
  );
}

function PortionStep({ hit, today, onBack, onDone }: { hit: FoodHit; today: string; onBack: () => void; onDone: () => void }) {
  const hasUnit = !!hit.unit_grams;
  const [unit, setUnit] = useState<"g" | "unit">(hasUnit && hit.origin !== "off" ? "unit" : "g");
  const [qty, setQty] = useState(hasUnit && hit.origin !== "off" ? "1" : "100");
  const { onSubmit, pending, fieldErrors: e } = useActionForm(logFood, { onSuccess: onDone });
  const quantity = Number(qty.replace(",", "."));
  const grams = portionGrams({ quantity, unit, unit_grams: hit.unit_grams });
  const preview = grams !== null && grams > 0 ? macrosFor(hit, grams) : null;
  const state = STATE_LABEL[hit.state];

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 pb-2">
      <button type="button" onClick={onBack} className="-ml-1 flex items-center gap-1 self-start text-sm text-silver hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Volver
      </button>
      <div>
        <p className="text-lg font-semibold leading-tight">{hit.name}</p>
        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-dim">
          <SourceBadge hit={hit} />
          {hit.brand && <span>{hit.brand}</span>}
          <span>· {formatNumber(hit.kcal_100)} kcal/100 g</span>
          {state && <span className="rounded-md bg-card-hi px-1.5 py-0.5 font-medium text-silver">Peso en {state}</span>}
        </p>
        {hit.origin === "reference" && <p className="mt-1.5 text-xs text-dim">Estimación de {hit.source}. Puedes editar los valores tras guardar.</p>}
      </div>

      <Segmented name="meal" defaultValue={defaultMeal()} options={[...MEAL_OPTIONS]} />

      <div className="flex items-end gap-2">
        <Field label="Cantidad" error={e.quantity} className="flex-1">
          <Input name="quantity" inputMode="decimal" value={qty} onChange={(ev) => setQty(ev.target.value)} required autoFocus className="text-xl font-semibold" />
        </Field>
        {hasUnit ? (
          <div className="flex h-12 rounded-xl border border-line p-1">
            {(["g", "unit"] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => {
                  setUnit(u);
                  setQty(u === "unit" ? "1" : String(Math.round(hit.unit_grams ?? 100)));
                }}
                className={cn("rounded-lg px-3 text-sm font-medium", unit === u ? "bg-fg text-bg" : "text-silver")}
              >
                {u === "g" ? "g" : hit.unit_label}
              </button>
            ))}
          </div>
        ) : (
          <span className="flex h-12 items-center px-2 text-silver">g</span>
        )}
      </div>
      {unit === "unit" && hit.unit_grams && <p className="-mt-2 text-xs text-dim">1 {hit.unit_label} ≈ {formatNumber(hit.unit_grams)} g{grams ? ` · total ${formatNumber(grams)} g` : ""}</p>}

      <MacroPreview m={preview} />

      <Field label="Fecha">
        <Input name="day" type="date" defaultValue={today} max={today} required />
      </Field>
      <input type="hidden" name="origin" value={hit.origin} />
      <input type="hidden" name="ref" value={hit.ref} />
      <input type="hidden" name="unit" value={unit} />
      <Button type="submit" pending={pending} disabled={!preview}>
        Añadir {preview ? `· ${preview.kcal} kcal` : ""}
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
type Line = { key: string; clientId: string; raw: string; candidates: FoodHit[]; pick: number; qty: string; unit: "g" | "ml" | "unit"; stateHint: string | null };

function TextTab({ today, onDone }: { today: string; onDone: () => void }) {
  const [text, setText] = useState("");
  const [lines, setLines] = useState<Line[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [meal, setMeal] = useState(defaultMeal());
  const [day, setDay] = useState(today);
  const [analyzing, startAnalyze] = useTransition();
  const [saving, startSave] = useTransition();
  const toast = useToast();

  const analyze = () =>
    startAnalyze(async () => {
      setError(null);
      const r = await resolveMealText(text).catch(() => ({ items: [] as ResolvedItem[], error: "No se pudo analizar. Inténtalo de nuevo." }));
      if (r.error) return setError(r.error);
      setLines(
        r.items.map((it, i) => ({
          key: `${i}-${it.raw}`,
          clientId: uuid(),
          raw: it.raw,
          candidates: it.candidates,
          pick: it.candidates.length ? 0 : -1,
          qty: it.quantity !== null ? String(it.quantity) : "",
          unit: it.unit,
          stateHint: it.stateHint,
        })),
      );
    });

  const computed = (lines ?? []).map((l) => {
    const hit = l.candidates[l.pick];
    if (!hit) return null;
    const grams = portionGrams({ quantity: Number(l.qty.replace(",", ".")), unit: l.unit === "ml" ? "g" : l.unit, unit_grams: hit.unit_grams });
    return grams && grams > 0 && grams <= 10000 ? macrosFor(hit, grams) : null;
  });
  const valid = lines?.filter((l, i) => l.pick >= 0 && computed[i]) ?? [];
  const total = computed.reduce((a, m) => (m ? { kcal: a.kcal + m.kcal, protein_g: a.protein_g + m.protein_g, carbs_g: a.carbs_g + m.carbs_g, fat_g: a.fat_g + m.fat_g } : a), { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 });
  const update = (i: number, patch: Partial<Line>) => setLines((ls) => ls!.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  if (!lines) {
    return (
      <div className="flex flex-col gap-3">
        <Field label="¿Qué has comido?" error={error ?? undefined} hint="Ejemplo: 200 g de arroz cocido, 150 g de pechuga de pollo y dos huevos">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={600} rows={4} placeholder="200 g de arroz cocido, 150 g de pollo y dos huevos" autoFocus />
        </Field>
        <Button type="button" onClick={analyze} pending={analyzing} disabled={text.trim().length < 2}>
          <Sparkles className="size-4" aria-hidden /> Analizar
        </Button>
        <p className="text-xs text-dim">Busca cada alimento en tu base y en la tabla de referencia. Revisarás y confirmarás todo antes de guardar.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <button type="button" onClick={() => setLines(null)} className="-ml-1 flex items-center gap-1 self-start text-sm text-silver hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Editar texto
      </button>
      <p className="text-sm text-silver">Revisa la estimación. Solo se guardará lo que confirmes.</p>
      <ul className="flex flex-col gap-3">
        {lines.map((l, i) => {
          const hit = l.candidates[l.pick];
          const m = computed[i];
          const needsState = hit && !l.stateHint && hit.state !== "na";
          return (
            <li key={l.key} className="rounded-2xl border border-line bg-card-hi/50 p-3">
              <p className="mb-2 text-xs text-dim">«{l.raw}»</p>
              {l.candidates.length === 0 ? (
                <p className="text-sm text-bad">Sin coincidencias. Créalo en la pestaña «Nuevo» y vuelve a intentarlo.</p>
              ) : (
                <div className="flex flex-col gap-2">
                  <Select aria-label="Alimento" value={l.pick} onChange={(e) => update(i, { pick: Number(e.target.value) })}>
                    {l.candidates.map((c, ci) => (
                      <option key={c.ref} value={ci}>
                        {c.name}{STATE_LABEL[c.state] ? ` (${STATE_LABEL[c.state]})` : ""} · {formatNumber(c.kcal_100)} kcal/100 g · {c.origin === "mine" ? "tuyo" : "referencia"}
                      </option>
                    ))}
                    <option value={-1}>— No guardar este —</option>
                  </Select>
                  {l.pick >= 0 && (
                    <div className="flex items-center gap-2">
                      <Input aria-label="Cantidad" inputMode="decimal" value={l.qty} onChange={(e) => update(i, { qty: e.target.value })} className="w-24" placeholder="g" />
                      <Select aria-label="Unidad" value={l.unit} onChange={(e) => update(i, { unit: e.target.value as Line["unit"] })} className="w-auto flex-1">
                        <option value="g">gramos</option>
                        <option value="ml">ml (≈ g)</option>
                        {hit?.unit_grams && <option value="unit">{hit.unit_label} ({formatNumber(hit.unit_grams)} g)</option>}
                      </Select>
                      <span className="tabular w-20 shrink-0 text-right text-sm font-semibold">{m ? `${m.kcal} kcal` : "—"}</span>
                    </div>
                  )}
                  {l.pick >= 0 && !m && <p className="text-xs text-bad">Indica una cantidad válida.</p>}
                  {needsState && <p className="text-xs text-silver">⚠︎ ¿Pesado en {STATE_LABEL[hit.state]}? Si no, elige la otra versión.</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <MacroPreview m={valid.length ? total : null} />
      <Segmented name="meal_text" defaultValue={meal} onChange={setMeal} options={[...MEAL_OPTIONS]} />
      <Field label="Fecha">
        <Input type="date" value={day} max={today} onChange={(e) => setDay(e.target.value)} />
      </Field>
      <Button
        type="button"
        pending={saving}
        disabled={!valid.length || lines.some((l, i) => l.pick >= 0 && !computed[i])}
        onClick={() =>
          startSave(async () => {
            const r = await logFoodBatch({
              day,
              meal,
              items: lines
                .filter((l, i) => l.pick >= 0 && computed[i])
                .map((l) => ({ client_id: l.clientId, origin: l.candidates[l.pick].origin, ref: l.candidates[l.pick].ref, quantity: Number(l.qty.replace(",", ".")), unit: l.unit })),
            });
            if (r) toast(r.ok ? "success" : "error", r.message);
            if (r?.ok) onDone();
          })
        }
      >
        <Check className="size-4" aria-hidden /> Confirmar y guardar {valid.length} · {total.kcal} kcal
      </Button>
    </div>
  );
}

// ---------------------------------------------------------------------------
function ScanTab({ onPick, onNotFound }: { onPick: (h: FoodHit) => void; onNotFound: (code: string) => void }) {
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [scanKey, setScanKey] = useState(0);

  const lookup = useCallback(
    (c: string) =>
      start(async () => {
        setMsg(null);
        const r = await lookupBarcode(c).catch(() => ({ status: "error" as const, hit: undefined }));
        if (r.status === "found" && r.hit) onPick(r.hit);
        else if (r.status === "not_found") onNotFound(c);
        else {
          setMsg("No se pudo consultar Open Food Facts. Revisa la conexión.");
          setScanKey((k) => k + 1);
        }
      }),
    [onPick, onNotFound],
  );

  return (
    <div className="flex flex-col gap-3">
      {pending ? (
        <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-2xl border border-line text-sm text-silver">
          <Loader2 className="size-6 animate-spin" aria-hidden /> Buscando producto…
        </div>
      ) : (
        <BarcodeScanner key={scanKey} onDetected={lookup} />
      )}
      {msg && <p className="text-sm text-bad" role="alert">{msg}</p>}
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (/^\d{6,14}$/.test(code)) lookup(code);
          else setMsg("El código debe tener entre 6 y 14 dígitos.");
        }}
      >
        <Field label="O escribe el código" className="flex-1">
          <Input inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="8410000000000" maxLength={14} />
        </Field>
        <Button type="submit" variant="secondary" pending={pending}>
          <Barcode className="size-4" aria-hidden /> Buscar
        </Button>
      </form>
      <p className="text-xs text-dim">Primero se busca en tus alimentos y después en Open Food Facts. Si no existe, podrás crearlo con los datos de la etiqueta.</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
type SavedMeal = Awaited<ReturnType<typeof listSavedMeals>>[number];

function MealsTab({ today, onDone }: { today: string; onDone: () => void }) {
  const [meals, setMeals] = useState<SavedMeal[] | null>(null);
  const [meal, setMeal] = useState(defaultMeal());
  const [pendingId, setPendingId] = useState<string | null>(null);
  const toast = useToast();
  const clientIds = useMemo(() => new Map<string, string>(), []);

  useEffect(() => {
    listSavedMeals().then(setMeals).catch(() => setMeals([]));
  }, []);

  if (meals === null) return <Loader2 className="mx-auto my-8 size-5 animate-spin text-dim" aria-label="Cargando" />;
  if (!meals.length)
    return <p className="py-6 text-center text-sm text-dim">Aún no tienes comidas guardadas. En Health, abre una comida del día y pulsa «Guardar como favorita».</p>;

  return (
    <div className="flex flex-col gap-3">
      <Segmented name="meal_saved" defaultValue={meal} onChange={setMeal} options={[...MEAL_OPTIONS]} />
      <ul className="flex flex-col gap-2">
        {meals.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              disabled={pendingId !== null}
              onClick={async () => {
                setPendingId(m.id);
                if (!clientIds.has(m.id)) clientIds.set(m.id, uuid());
                const r = await logSavedMeal(m.id, today, meal, clientIds.get(m.id)!).catch(() => null);
                setPendingId(null);
                toast(r?.ok ? "success" : "error", r?.message ?? "No se pudo guardar");
                if (r?.ok) onDone();
              }}
              className="flex w-full items-center gap-3 rounded-2xl border border-line bg-card-hi/50 p-3 text-left disabled:opacity-60"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">{m.name}</p>
                <p className="truncate text-xs text-dim">{m.summary}</p>
              </div>
              <div className="tabular shrink-0 text-right text-xs text-dim">
                {pendingId === m.id ? <Loader2 className="size-4 animate-spin" /> : <><span className="block text-sm font-semibold text-fg">{m.kcal} kcal</span>{m.protein} g prot.</>}
              </div>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-dim">Se añaden hoy en la comida seleccionada.</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
export function FoodFields({ e, initial }: { e: Record<string, string>; initial?: Record<string, unknown> }) {
  const v = (k: string) => { const x = initial?.[k]; return typeof x === "string" || typeof x === "number" ? x : ""; };
  return (
    <>
      <Field label="Nombre" error={e.name}>
        <Input name="name" defaultValue={v("name")} required maxLength={160} aria-invalid={!!e.name} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Marca" error={e.brand} hint="Opcional">
          <Input name="brand" defaultValue={v("brand")} maxLength={120} />
        </Field>
        <Field label="Código de barras" error={e.barcode} hint="Opcional">
          <Input name="barcode" inputMode="numeric" defaultValue={v("barcode")} maxLength={14} aria-invalid={!!e.barcode} />
        </Field>
      </div>
      <div>
        <span className="mb-1.5 block text-[13px] font-medium text-silver">Valores referidos a</span>
        <Segmented name="state" defaultValue={String(initial?.state ?? "na")} options={[{ value: "raw", label: "Crudo" }, { value: "cooked", label: "Cocinado" }, { value: "na", label: "No aplica" }]} />
      </div>
      <p className="-mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-dim">Por cada 100 g</p>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Calorías (kcal)" error={e.kcal_100}><Input name="kcal_100" inputMode="decimal" defaultValue={v("kcal_100")} required aria-invalid={!!e.kcal_100} /></Field>
        <Field label="Proteína (g)" error={e.protein_100}><Input name="protein_100" inputMode="decimal" defaultValue={v("protein_100")} required aria-invalid={!!e.protein_100} /></Field>
        <Field label="Carbohidratos (g)" error={e.carbs_100}><Input name="carbs_100" inputMode="decimal" defaultValue={v("carbs_100")} required aria-invalid={!!e.carbs_100} /></Field>
        <Field label="Grasas (g)" error={e.fat_100}><Input name="fat_100" inputMode="decimal" defaultValue={v("fat_100")} required aria-invalid={!!e.fat_100} /></Field>
        <Field label="Fibra (g)" error={e.fiber_100} hint="Opcional"><Input name="fiber_100" inputMode="decimal" defaultValue={v("fiber_100")} /></Field>
        <Field label="Azúcares (g)" error={e.sugar_100} hint="Opcional"><Input name="sugar_100" inputMode="decimal" defaultValue={v("sugar_100")} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Unidad (opcional)" error={e.unit_label} hint="p. ej. huevo, rebanada"><Input name="unit_label" defaultValue={v("unit_label")} maxLength={40} /></Field>
        <Field label="Peso por unidad (g)" error={e.unit_grams}><Input name="unit_grams" inputMode="decimal" defaultValue={v("unit_grams")} aria-invalid={!!e.unit_grams} /></Field>
      </div>
    </>
  );
}

function ManualTab({ barcode, onCreated }: { barcode?: string; onCreated: (h: FoodHit) => void }) {
  const { onSubmit, pending, fieldErrors: e, formRef } = useActionForm(saveFood, {
    onSuccess: (data) => {
      if (data?.food) onCreated(data.food as FoodHit);
    },
  });
  return (
    <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-4">
      {barcode && <p className="rounded-xl border border-line bg-card-hi px-3 py-2 text-sm text-silver">El código {barcode} no está en Open Food Facts. Créalo con los datos de la etiqueta.</p>}
      <FoodFields e={e} initial={{ barcode: barcode ?? "" }} />
      <Button type="submit" pending={pending}>Crear y elegir cantidad</Button>
    </form>
  );
}
