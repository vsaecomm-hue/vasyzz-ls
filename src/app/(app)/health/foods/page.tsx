import type { Metadata } from "next";
import { Database, Utensils } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { HealthTabs } from "@/features/health/health-tabs";
import { QuickAddButton } from "@/features/logging/quick-buttons";
import { FoodLibrary, SavedMealRow, type LibraryFood } from "@/features/nutrition/food-library";
import { getUserContext } from "@/features/profile/queries";
import { toNumber } from "@/lib/format";

export const metadata: Metadata = { title: "Alimentos" };

export default async function FoodsPage() {
  const { supabase } = await getUserContext();
  const [{ data: foods }, { data: meals }] = await Promise.all([
    supabase
      .from("foods")
      .select("id, name, brand, barcode, state, kcal_100, protein_100, carbs_100, fat_100, fiber_100, sugar_100, unit_label, unit_grams, is_favorite, times_used, source")
      .order("is_favorite", { ascending: false })
      .order("times_used", { ascending: false })
      .order("name")
      .limit(1000),
    supabase.from("saved_meals").select("id, name, saved_meal_items(name, kcal)").order("created_at", { ascending: false }),
  ]);

  const list: LibraryFood[] = (foods ?? []).map((f) => ({
    ...f,
    kcal_100: toNumber(f.kcal_100), protein_100: toNumber(f.protein_100), carbs_100: toNumber(f.carbs_100), fat_100: toNumber(f.fat_100),
    fiber_100: f.fiber_100 === null ? null : toNumber(f.fiber_100), sugar_100: f.sugar_100 === null ? null : toNumber(f.sugar_100),
    unit_grams: f.unit_grams === null ? null : toNumber(f.unit_grams),
  }));

  return (
    <>
      <PageHeader eyebrow="Tu base de datos" title="Alimentos" />
      <HealthTabs />
      <div className="flex flex-col gap-3">
        <Card>
          <CardHeader title="Mis alimentos" icon={<Database className="size-3.5" />} action={<QuickAddButton kind="food" label="Añadir alimento" />} />
          <FoodLibrary foods={list} />
        </Card>
        <Card>
          <CardHeader title="Mis comidas guardadas" icon={<Utensils className="size-3.5" />} />
          {!meals?.length ? (
            <p className="text-sm text-dim">Guarda una comida desde el Diario (icono de marcador junto a cada comida) para repetirla con un toque.</p>
          ) : (
            <ul className="divide-y divide-line">
              {meals.map((m) => (
                <SavedMealRow
                  key={m.id}
                  id={m.id}
                  name={m.name}
                  summary={m.saved_meal_items.map((i) => i.name).join(", ")}
                  kcal={Math.round(m.saved_meal_items.reduce((a, i) => a + toNumber(i.kcal), 0))}
                />
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
