export type FoodHit = {
  origin: "mine" | "reference" | "off";
  /** foods.id (mine), reference_foods.id (reference) or barcode (off) */
  ref: string;
  name: string;
  brand: string | null;
  state: "raw" | "cooked" | "na";
  kcal_100: number;
  protein_100: number;
  carbs_100: number;
  fat_100: number;
  unit_label: string | null;
  unit_grams: number | null;
  barcode: string | null;
  is_favorite: boolean;
  source: string;
};

export type ResolvedItem = {
  raw: string;
  quantity: number | null;
  unit: "g" | "ml" | "unit";
  stateHint: "raw" | "cooked" | null;
  candidates: FoodHit[];
};

export const MEAL_OPTIONS = [
  { value: "breakfast", label: "Desayuno" },
  { value: "lunch", label: "Comida" },
  { value: "snack", label: "Merienda" },
  { value: "dinner", label: "Cena" },
  { value: "other", label: "Otro" },
] as const;

export const STATE_LABEL: Record<FoodHit["state"], string | null> = { raw: "crudo", cooked: "cocinado", na: null };

export function defaultMeal(date = new Date()): string {
  const h = date.getHours();
  if (h < 11) return "breakfast";
  if (h < 16) return "lunch";
  if (h < 19) return "snack";
  return "dinner";
}
