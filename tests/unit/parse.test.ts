// node --experimental-strip-types --test tests/unit/*.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMealText } from "../../src/lib/nutrition/parse.ts";
import { macrosFor, portionGrams, rescale } from "../../src/lib/nutrition/calc.ts";

const pick = (s: string) => parseMealText(s).map(({ quantity, unit, unitWord, name, state }) => ({ quantity, unit, unitWord, name, state }));

test("brief example", () => {
  assert.deepEqual(pick("200 gramos de arroz cocido, 150 gramos de pechuga de pollo y dos huevos"), [
    { quantity: 200, unit: "g", unitWord: null, name: "arroz cocido", state: "cooked" },
    { quantity: 150, unit: "g", unitWord: null, name: "pechuga de pollo", state: null },
    { quantity: 2, unit: "unit", unitWord: null, name: "huevos", state: null },
  ]);
});

test("units, decimals, words, household measures", () => {
  assert.deepEqual(pick("1,5 kg de patata cruda"), [{ quantity: 1500, unit: "g", unitWord: null, name: "patata cruda", state: "raw" }]);
  assert.deepEqual(pick("medio aguacate"), [{ quantity: 0.5, unit: "unit", unitWord: null, name: "aguacate", state: null }]);
  assert.deepEqual(pick("una cucharada de aceite de oliva"), [{ quantity: 1, unit: "unit", unitWord: "cucharada", name: "aceite de oliva", state: null }]);
  assert.deepEqual(pick("250 ml de leche semidesnatada"), [{ quantity: 250, unit: "ml", unitWord: null, name: "leche semidesnatada", state: null }]);
  assert.deepEqual(pick("80g avena"), [{ quantity: 80, unit: "g", unitWord: null, name: "avena", state: null }]);
  assert.deepEqual(pick("salmón a la plancha"), [{ quantity: null, unit: "g", unitWord: null, name: "salmon a la plancha", state: "cooked" }]);
  assert.equal(parseMealText("").length, 0);
});

test("calc", () => {
  assert.equal(portionGrams({ quantity: 2, unit: "unit", unit_grams: 55 }), 110);
  assert.equal(portionGrams({ quantity: 2, unit: "unit", unit_grams: null }), null);
  assert.deepEqual(macrosFor({ kcal_100: 130, protein_100: 2.7, carbs_100: 28.2, fat_100: 0.3 }, 200), { grams: 200, kcal: 260, protein_g: 5.4, carbs_g: 56.4, fat_g: 0.6 });
  assert.deepEqual(rescale({ grams: 200, kcal: 260, protein_g: 5.4, carbs_g: 56.4, fat_g: 0.6 }, 100), { grams: 100, kcal: 130, protein_g: 2.7, carbs_g: 28.2, fat_g: 0.3 });
});
