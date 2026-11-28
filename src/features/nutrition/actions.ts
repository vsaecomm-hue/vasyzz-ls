"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActionContext } from "@/features/profile/queries";
import { authedClient } from "@/lib/auth";
import {
  type ActionResult, fail, formToObject, handleError, ok, zClientId, zDate, zNum, zOptNum, zodFail,
} from "@/lib/actions";
import { macrosFor, portionGrams, rescale } from "@/lib/nutrition/calc";
import { parseMealText } from "@/lib/nutrition/parse";
import { offProductByBarcode, offSearch, type OffProduct } from "./off";
import type { FoodHit, ResolvedItem } from "./types";

const refresh = () => revalidatePath("/", "layout");
const MEALS = ["breakfast", "lunch", "snack", "dinner", "other"] as const;
type ServerClient = Awaited<ReturnType<typeof authedClient>>["supabase"];

// ---------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------
const toHit = (r: {
  origin: string; id: string; name: string; brand: string | null; state: "raw" | "cooked" | "na";
  kcal_100: number; protein_100: number; carbs_100: number; fat_100: number;
  unit_label: string | null; unit_grams: number | null; barcode: string | null; is_favorite: boolean; source: string;
}): FoodHit => ({
  origin: r.origin as FoodHit["origin"],
  ref: r.id,
  name: r.name,
  brand: r.brand,
  state: r.state,
  kcal_100: Number(r.kcal_100),
  protein_100: Number(r.protein_100),
  carbs_100: Number(r.carbs_100),
  fat_100: Number(r.fat_100),
  unit_label: r.unit_label,
  unit_grams: r.unit_grams !== null ? Number(r.unit_grams) : null,
  barcode: r.barcode,
  is_favorite: r.is_favorite,
  source: r.source,
});

const offToHit = (p: OffProduct): FoodHit => ({
  origin: "off",
  ref: p.barcode,
  name: p.name,
  brand: p.brand,
  state: "na",
  kcal_100: p.kcal_100,
  protein_100: p.protein_100,
  carbs_100: p.carbs_100,
  fat_100: p.fat_100,
  unit_label: p.serving_grams ? "ración" : null,
  unit_grams: p.serving_grams,
  barcode: p.barcode,
  is_favorite: false,
  source: "Open Food Facts",
});

/** Personal base + reference table. Empty query → favourites and recent foods. */
export async function searchFoods(query: string): Promise<FoodHit[]> {
  const { supabase } = await authedClient();
  const q = query.trim().slice(0, 80);
  if (q.length < 2) {
    const { data } = await supabase
      .from("foods")
      .select("id, name, brand, state, kcal_100, protein_100, carbs_100, fat_100, unit_label, unit_grams, barcode, is_favorite, source")
      .order("is_favorite", { ascending: false })
      .order("last_used_at", { ascending: false, nullsFirst: false })
      .limit(25);
    return (data ?? []).map((f) => toHit({ ...f, origin: "mine" }));
  }
  const { data, error } = await supabase.rpc("search_foods", { p_query: q, p_limit: 25 });
  if (error) throw new Error("search_failed");
  return (data ?? []).map(toHit);
}

export async function searchOpenFoodFacts(query: string): Promise<{ ok: boolean; hits: FoodHit[] }> {
  await authedClient();
  const q = query.trim().slice(0, 80);
  if (q.length < 3) return { ok: true, hits: [] };
  try {
    return { ok: true, hits: (await offSearch(q, 8)).map(offToHit) };
  } catch {
    return { ok: false, hits: [] };
  }
}

/** Barcode: personal base first (instant, offline-friendly), then Open Food Facts. */
export async function lookupBarcode(code: string): Promise<{ status: "found" | "not_found" | "error"; hit?: FoodHit }> {
  if (!/^\d{6,14}$/.test(code)) return { status: "not_found" };
  const { supabase } = await authedClient();
  const { data } = await supabase
    .from("foods")
    .select("id, name, brand, state, kcal_100, protein_100, carbs_100, fat_100, unit_label, unit_grams, barcode, is_favorite, source")
    .eq("barcode", code)
    .maybeSingle();
  if (data) return { status: "found", hit: toHit({ ...data, origin: "mine" }) };
  try {
    const p = await offProductByBarcode(code);
    return p ? { status: "found", hit: offToHit(p) } : { status: "not_found" };
  } catch {
    return { status: "error" };
  }
}

// ---------------------------------------------------------------------------
// Resolve a hit into a row of the personal `foods` table (copying reference /
// OFF data on first use). Nutrition values always come from the server.
// ---------------------------------------------------------------------------
type FoodRow = {
  id: string; name: string; state: "raw" | "cooked" | "na"; kcal_100: number; protein_100: number;
  carbs_100: number; fat_100: number; unit_label: string | null; unit_grams: number | null;
};
const FOOD_COLS = "id, name, state, kcal_100, protein_100, carbs_100, fat_100, unit_label, unit_grams";

async function ensureFood(supabase: ServerClient, userId: string, origin: FoodHit["origin"], ref: string): Promise<FoodRow | null> {
  if (origin === "mine") {
    const { data } = await supabase.from("foods").select(FOOD_COLS).eq("id", ref).maybeSingle();
    return data as FoodRow | null;
  }
  if (origin === "reference") {
    const existing = await supabase.from("foods").select(FOOD_COLS).eq("reference_id", ref).maybeSingle();
    if (existing.data) return existing.data as FoodRow;
    const { data: r } = await supabase.from("reference_foods").select("*").eq("id", ref).maybeSingle();
    if (!r) return null;
    const ins = await supabase
      .from("foods")
      .insert({
        user_id: userId, reference_id: r.id, name: r.name, state: r.state, kcal_100: r.kcal_100,
        protein_100: r.protein_100, carbs_100: r.carbs_100, fat_100: r.fat_100,
        unit_label: r.unit_label, unit_grams: r.unit_grams, source: "reference",
      })
      .select(FOOD_COLS)
      .single();
    if (ins.error?.code === "23505") return (await supabase.from("foods").select(FOOD_COLS).eq("reference_id", ref).single()).data as FoodRow;
    if (ins.error) throw ins.error;
    return ins.data as FoodRow;
  }
  // Open Food Facts: re-fetch on the server, never trust client-sent values.
  const existing = await supabase.from("foods").select(FOOD_COLS).eq("barcode", ref).maybeSingle();
  if (existing.data) return existing.data as FoodRow;
  const p = await offProductByBarcode(ref);
  if (!p) return null;
  const ins = await supabase
    .from("foods")
    .insert({
      user_id: userId, barcode: p.barcode, name: p.name, brand: p.brand, state: "na",
      kcal_100: p.kcal_100, protein_100: p.protein_100, carbs_100: p.carbs_100, fat_100: p.fat_100,
      fiber_100: p.fiber_100, sugar_100: p.sugar_100, salt_100: p.salt_100,
      unit_label: p.serving_grams ? "ración" : null, unit_grams: p.serving_grams, source: "open_food_facts",
    })
    .select(FOOD_COLS)
    .single();
  if (ins.error?.code === "23505") return (await supabase.from("foods").select(FOOD_COLS).eq("barcode", ref).single()).data as FoodRow;
  if (ins.error) throw ins.error;
  return ins.data as FoodRow;
}

function entryRow(userId: string, food: FoodRow, args: { client_id: string; day: string; meal: string; quantity: number; unit: "g" | "ml" | "unit" }) {
  const grams = portionGrams({ quantity: args.quantity, unit: args.unit, unit_grams: food.unit_grams });
  if (grams === null) return null;
  const m = macrosFor(food, grams);
  return {
    user_id: userId,
    client_id: args.client_id,
    eaten_on: args.day,
    meal: args.meal as (typeof MEALS)[number],
    food_id: food.id,
    name: food.name,
    state: food.state,
    quantity: args.quantity,
    unit: args.unit,
    unit_label: args.unit === "unit" ? food.unit_label : null,
    ...m,
    source: "manual" as const,
  };
}

// ---------------------------------------------------------------------------
// Log one food
// ---------------------------------------------------------------------------
const logSchema = z.object({
  client_id: zClientId,
  origin: z.enum(["mine", "reference", "off"]),
  ref: z.string().min(1).max(64),
  quantity: zNum(0.01, 10000, "Cantidad no válida"),
  unit: z.enum(["g", "ml", "unit"]),
  meal: z.enum(MEALS),
  day: zDate,
});

export async function logFood(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = logSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  try {
    const { user, supabase, today } = await getActionContext();
    if (v.day > today) return fail("No puedes registrar comidas en el futuro.");
    const food = await ensureFood(supabase, user.id, v.origin, v.ref);
    if (!food) return fail("No se encontró el alimento. Prueba a buscarlo de nuevo.");
    const row = entryRow(user.id, food, { ...v });
    if (!row) return fail("Este alimento no tiene peso por unidad: indica los gramos.", { quantity: "Usa gramos" });
    if (row.grams > 10000) return fail("Cantidad demasiado grande.", { quantity: "Máx. 10 kg" });
    const { error } = await supabase.from("food_entries").upsert(row, { onConflict: "user_id,client_id", ignoreDuplicates: true });
    if (error) throw error;
    refresh();
    return ok(`${food.name} · ${row.kcal} kcal`);
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Natural language → candidates (nothing is saved here)
// ---------------------------------------------------------------------------
export async function resolveMealText(text: string): Promise<{ items: ResolvedItem[]; error?: string }> {
  const t = text.trim();
  if (t.length < 2 || t.length > 600) return { items: [], error: "Escribe lo que has comido (máx. 600 caracteres)." };
  const { supabase } = await authedClient();
  const parsed = parseMealText(t);
  if (!parsed.length) return { items: [], error: "No he reconocido ningún alimento. Ejemplo: «150 g de pollo y 200 g de arroz cocido»." };

  const items = await Promise.all(
    parsed.map(async (p): Promise<ResolvedItem> => {
      const { data } = await supabase.rpc("search_foods", { p_query: p.name, p_limit: 6 });
      let candidates = (data ?? []).map(toHit);
      // Respect an explicit "crudo"/"cocido" in the text.
      if (p.state) candidates = [...candidates.filter((c) => c.state === p.state), ...candidates.filter((c) => c.state !== p.state)];
      const unit = p.unit === "unit" && candidates[0] && !candidates[0].unit_grams ? "g" : p.unit;
      return {
        raw: p.raw,
        quantity: unit !== p.unit ? null : p.quantity,
        unit,
        stateHint: p.state,
        candidates: candidates.slice(0, 5),
      };
    }),
  );
  return { items };
}

const batchSchema = z.object({
  day: zDate,
  meal: z.enum(MEALS),
  items: z
    .array(
      z.object({
        client_id: zClientId,
        origin: z.enum(["mine", "reference", "off"]),
        ref: z.string().min(1).max(64),
        quantity: z.number().positive().max(10000),
        unit: z.enum(["g", "ml", "unit"]),
      }),
    )
    .min(1)
    .max(15),
});

/** Saves the confirmed natural-language items. Each one is idempotent by client_id. */
export async function logFoodBatch(input: unknown): Promise<ActionResult> {
  const parsed = batchSchema.safeParse(input);
  if (!parsed.success) return fail("Revisa las cantidades antes de guardar.");
  const v = parsed.data;
  try {
    const { user, supabase, today } = await getActionContext();
    if (v.day > today) return fail("No puedes registrar comidas en el futuro.");
    const rows = [];
    for (const it of v.items) {
      const food = await ensureFood(supabase, user.id, it.origin, it.ref);
      if (!food) return fail("Uno de los alimentos ya no existe.");
      const row = entryRow(user.id, food, { ...it, day: v.day, meal: v.meal });
      if (!row) return fail(`«${food.name}» necesita gramos.`);
      rows.push(row);
    }
    const { error } = await supabase.from("food_entries").upsert(rows, { onConflict: "user_id,client_id", ignoreDuplicates: true });
    if (error) throw error;
    refresh();
    const kcal = rows.reduce((a, r) => a + r.kcal, 0);
    return ok(`${rows.length} alimentos guardados · ${kcal} kcal`);
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Personal food base (manual foods, edit, favourite, delete)
// ---------------------------------------------------------------------------
const foodSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().min(1, "Nombre obligatorio").max(160),
  brand: z.string().max(120).optional(),
  barcode: z.string().regex(/^\d{6,14}$/, "Código no válido").optional(),
  state: z.enum(["raw", "cooked", "na"]),
  kcal_100: zNum(0, 1000, "0–1000 kcal"),
  protein_100: zNum(0, 100, "0–100 g"),
  carbs_100: zNum(0, 100, "0–100 g"),
  fat_100: zNum(0, 100, "0–100 g"),
  fiber_100: zOptNum(0, 100),
  sugar_100: zOptNum(0, 100),
  salt_100: zOptNum(0, 100),
  unit_label: z.string().max(40).optional(),
  unit_grams: zOptNum(0.1, 5000, "0,1–5000 g"),
});

export async function saveFood(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = foodSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const { id, ...v } = parsed.data;
  if (v.protein_100 + v.carbs_100 + v.fat_100 > 100.5) return fail("Proteína + carbohidratos + grasas no pueden superar 100 g por cada 100 g.", { fat_100: "Revisa los macros" });
  if ((v.unit_label && !v.unit_grams) || (!v.unit_label && v.unit_grams)) return fail("Indica nombre y peso de la unidad, o ninguno.", { unit_grams: "Completa ambos" });
  try {
    const { user, supabase } = await authedClient();
    const row = {
      ...v,
      brand: v.brand ?? null, barcode: v.barcode ?? null, fiber_100: v.fiber_100 ?? null, sugar_100: v.sugar_100 ?? null,
      salt_100: v.salt_100 ?? null, unit_label: v.unit_label ?? null, unit_grams: v.unit_grams ?? null,
    };
    const cols = "id, name, brand, state, kcal_100, protein_100, carbs_100, fat_100, unit_label, unit_grams, barcode, is_favorite, source";
    const res = id
      ? await supabase.from("foods").update(row).eq("id", id).select(cols).single()
      : await supabase.from("foods").insert({ ...row, user_id: user.id, source: "manual" }).select(cols).single();
    if (res.error?.code === "23505") return fail("Ya tienes un alimento con ese código de barras.", { barcode: "Duplicado" });
    if (res.error) throw res.error;
    refresh();
    // The saved row (as stored) is returned so the UI can continue with real values.
    return ok(id ? "Alimento actualizado" : "Alimento creado", { food: toHit({ ...res.data, origin: "mine" }) });
  } catch (e) {
    return handleError(e);
  }
}

export async function setFoodFavorite(id: string, favorite: boolean): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    const { error } = await supabase.from("foods").update({ is_favorite: favorite }).eq("id", id);
    if (error) throw error;
    refresh();
    return ok(favorite ? "Añadido a favoritos" : "Quitado de favoritos");
  } catch (e) {
    return handleError(e);
  }
}

export async function deleteFood(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    // History is preserved: food_entries keep their snapshot (food_id → null).
    const { error, count } = await supabase.from("foods").delete({ count: "exact" }).eq("id", id);
    if (error) throw error;
    if (!count) return fail("El alimento ya no existe.");
    refresh();
    return ok("Alimento eliminado (tu historial se conserva)");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Edit a logged entry: change grams (values rescale) or override any value.
// ---------------------------------------------------------------------------
const editSchema = z.object({
  id: z.uuid(),
  name: z.string().min(1).max(160),
  meal: z.enum(MEALS),
  day: zDate,
  state: z.enum(["raw", "cooked", "na"]),
  grams: zNum(0.1, 10000, "0,1–10.000 g"),
  kcal: zNum(0, 10000),
  protein_g: zNum(0, 1000),
  carbs_g: zNum(0, 1000),
  fat_g: zNum(0, 1000),
  rescale: z.enum(["on", "off"]).optional(),
});

export async function updateFoodEntry(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = editSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  try {
    const { supabase, today } = await getActionContext();
    if (v.day > today) return fail("No puedes mover una comida al futuro.");
    const { data: current } = await supabase.from("food_entries").select("grams, kcal, protein_g, carbs_g, fat_g").eq("id", v.id).maybeSingle();
    if (!current) return fail("El registro ya no existe.");
    // If only the weight changed, recompute macros proportionally.
    const m =
      v.rescale === "on" && Number(current.grams) !== v.grams
        ? rescale({ grams: Number(current.grams), kcal: Number(current.kcal), protein_g: Number(current.protein_g), carbs_g: Number(current.carbs_g), fat_g: Number(current.fat_g) }, v.grams)
        : { grams: v.grams, kcal: v.kcal, protein_g: v.protein_g, carbs_g: v.carbs_g, fat_g: v.fat_g };
    const { error } = await supabase
      .from("food_entries")
      .update({ name: v.name, meal: v.meal, eaten_on: v.day, state: v.state, quantity: m.grams, unit: "g", unit_label: null, ...m })
      .eq("id", v.id);
    if (error) throw error;
    refresh();
    return ok("Registro actualizado");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Saved meals & repeat
// ---------------------------------------------------------------------------
export async function saveMealAsFavorite(day: string, meal: string, name: string): Promise<ActionResult> {
  const p = z.object({ day: zDate, meal: z.enum(MEALS), name: z.string().trim().min(1).max(120) }).safeParse({ day, meal, name });
  if (!p.success) return fail("Ponle un nombre a la comida.");
  try {
    const { supabase } = await authedClient();
    const { error } = await supabase.rpc("save_meal_from_day", { p_day: p.data.day, p_meal: p.data.meal, p_name: p.data.name });
    if (error?.code === "P0002") return fail("Esa comida está vacía.");
    if (error) throw error;
    refresh();
    return ok(`«${p.data.name}» guardada en Mis comidas`);
  } catch (e) {
    return handleError(e);
  }
}

export async function logSavedMeal(savedMealId: string, day: string, meal: string, clientId: string): Promise<ActionResult> {
  const p = z.object({ id: z.uuid(), day: zDate, meal: z.enum(MEALS), cid: zClientId }).safeParse({ id: savedMealId, day, meal, cid: clientId });
  if (!p.success) return fail("Solicitud no válida");
  try {
    const { supabase, today } = await getActionContext();
    if (p.data.day > today) return fail("No puedes registrar comidas en el futuro.");
    const { data, error } = await supabase.rpc("log_saved_meal", { p_saved_meal_id: p.data.id, p_day: p.data.day, p_meal: p.data.meal, p_client_id: p.data.cid });
    if (error) throw error;
    refresh();
    return ok(data ? `${data} alimentos añadidos` : "Ya estaba registrada");
  } catch (e) {
    return handleError(e);
  }
}

export async function copyMeal(fromDay: string, fromMeal: string, toDay: string, toMeal: string, clientId: string): Promise<ActionResult> {
  const p = z
    .object({ fd: zDate, fm: z.enum(MEALS), td: zDate, tm: z.enum(MEALS), cid: zClientId })
    .safeParse({ fd: fromDay, fm: fromMeal, td: toDay, tm: toMeal, cid: clientId });
  if (!p.success) return fail("Solicitud no válida");
  try {
    const { supabase, today } = await getActionContext();
    if (p.data.td > today) return fail("No puedes registrar comidas en el futuro.");
    const { data, error } = await supabase.rpc("copy_meal", { p_from_day: p.data.fd, p_from_meal: p.data.fm, p_to_day: p.data.td, p_to_meal: p.data.tm, p_client_id: p.data.cid });
    if (error) throw error;
    refresh();
    return data ? ok(`${data} alimentos copiados`) : fail("No había nada que copiar en esa comida.");
  } catch (e) {
    return handleError(e);
  }
}

export async function deleteSavedMeal(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    const { error } = await supabase.from("saved_meals").delete().eq("id", id);
    if (error) throw error;
    refresh();
    return ok("Comida guardada eliminada");
  } catch (e) {
    return handleError(e);
  }
}

export async function listSavedMeals() {
  const { supabase } = await authedClient();
  const { data } = await supabase
    .from("saved_meals")
    .select("id, name, meal, saved_meal_items(name, kcal, protein_g)")
    .order("created_at", { ascending: false });
  return (data ?? []).map((m) => ({
    id: m.id,
    name: m.name,
    meal: m.meal,
    items: m.saved_meal_items.length,
    kcal: Math.round(m.saved_meal_items.reduce((a, i) => a + Number(i.kcal), 0)),
    protein: Math.round(m.saved_meal_items.reduce((a, i) => a + Number(i.protein_g), 0)),
    summary: m.saved_meal_items.map((i) => i.name).join(", "),
  }));
}
