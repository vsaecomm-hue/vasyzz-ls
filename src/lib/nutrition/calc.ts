// Pure nutrition maths shared by server and client (no secrets, no I/O).

export type Per100 = {
  kcal_100: number;
  protein_100: number;
  carbs_100: number;
  fat_100: number;
};

export type Portion = { quantity: number; unit: "g" | "ml" | "unit"; unit_grams?: number | null };

export type Macros = { grams: number; kcal: number; protein_g: number; carbs_g: number; fat_g: number };

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Grams represented by a portion. Units need the food's unit weight. */
export function portionGrams(p: Portion): number | null {
  if (!(p.quantity > 0)) return null;
  if (p.unit === "unit") return p.unit_grams && p.unit_grams > 0 ? p.quantity * p.unit_grams : null;
  return p.quantity; // ml are treated as g (density ≈ 1), stated in the UI
}

export function macrosFor(food: Per100, grams: number): Macros {
  const f = grams / 100;
  return {
    grams: r1(grams),
    kcal: Math.round(Number(food.kcal_100) * f),
    protein_g: r1(Number(food.protein_100) * f),
    carbs_g: r1(Number(food.carbs_100) * f),
    fat_g: r1(Number(food.fat_100) * f),
  };
}

/** Rescales an already-logged entry to a new weight (keeps its per-gram ratios). */
export function rescale(entry: Macros, newGrams: number): Macros {
  if (!(entry.grams > 0)) return { ...entry, grams: newGrams };
  return macrosFor(
    {
      kcal_100: (entry.kcal / entry.grams) * 100,
      protein_100: (entry.protein_g / entry.grams) * 100,
      carbs_100: (entry.carbs_g / entry.grams) * 100,
      fat_100: (entry.fat_g / entry.grams) * 100,
    },
    newGrams,
  );
}

/** Atwater check: declared kcal vs 4P+4C+9F. Returns a warning when off by >25 %. */
export function energyMismatch(food: Per100): boolean {
  const est = food.protein_100 * 4 + food.carbs_100 * 4 + food.fat_100 * 9;
  if (food.kcal_100 < 20 && est < 20) return false;
  return Math.abs(est - food.kcal_100) / Math.max(food.kcal_100, 1) > 0.25;
}
