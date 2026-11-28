// Natural-language meal parser (Spanish). Deterministic: it only splits the
// text into {quantity, unit, food}; matching against real food data happens
// on the server and the user always confirms before anything is saved.
//
//   "200 gramos de arroz cocido, 150 g de pechuga de pollo y dos huevos"
//   → [{200 g "arroz cocido" cooked}, {150 g "pechuga de pollo"}, {2 units "huevos"}]

export type ParsedItem = {
  raw: string;
  quantity: number | null; // null → user must provide it
  unit: "g" | "ml" | "unit";
  unitWord: string | null; // e.g. "cucharada", "lata"
  name: string;
  state: "raw" | "cooked" | null;
};

const NUMBER_WORDS: Record<string, number> = {
  un: 1, una: 1, uno: 1, medio: 0.5, media: 0.5, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6,
  siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, "un par de": 2,
  "un cuarto de": 0.25, "tres cuartos de": 0.75,
};

const MASS_UNITS: Record<string, { unit: "g" | "ml"; factor: number }> = {
  g: { unit: "g", factor: 1 }, gr: { unit: "g", factor: 1 }, grs: { unit: "g", factor: 1 },
  gramo: { unit: "g", factor: 1 }, gramos: { unit: "g", factor: 1 },
  kg: { unit: "g", factor: 1000 }, kilo: { unit: "g", factor: 1000 }, kilos: { unit: "g", factor: 1000 },
  ml: { unit: "ml", factor: 1 }, mililitro: { unit: "ml", factor: 1 }, mililitros: { unit: "ml", factor: 1 },
  cl: { unit: "ml", factor: 10 }, l: { unit: "ml", factor: 1000 }, litro: { unit: "ml", factor: 1000 }, litros: { unit: "ml", factor: 1000 },
};

// Household measures → treated as "units" of the matched food (its unit_label).
const UNIT_WORDS = [
  "cucharadas", "cucharada", "cucharaditas", "cucharadita", "latas", "lata", "vasos", "vaso", "rebanadas", "rebanada",
  "lonchas", "loncha", "scoops", "scoop", "cacitos", "cacito", "onzas", "onza", "piezas", "pieza", "unidades", "unidad",
  "tazas", "taza", "yogures", "yogur", "tarrinas", "tarrina", "claras", "clara",
];

const COOKED = /\b(cocid[oa]s?|cocinad[oa]s?|hervid[oa]s?|a la plancha|plancha|asad[oa]s?|al horno|horneado|frit[oa]s?)\b/;
const RAW = /\b(crud[oa]s?|en crudo|seco|seca)\b/;

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

function splitItems(text: string): string[] {
  return text
    .replace(/\n/g, ",")
    // A comma between digits is a decimal separator ("1,5 kg"), not a list separator.
    .split(/(?<!\d),|,(?!\d)|;|\+|\s+y\s+|\s+e\s+|\s+con\s+(?=\d|un|una|dos|tres|medio|media)/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseMealText(text: string): ParsedItem[] {
  const out: ParsedItem[] = [];
  for (const raw of splitItems(text).slice(0, 15)) {
    let s = norm(raw);
    let quantity: number | null = null;
    let unit: ParsedItem["unit"] = "unit";
    let unitWord: string | null = null;
    let explicitUnit = false;

    // 1. Quantity: digits ("150", "1,5", "1/2") or words ("dos", "medio").
    const num = s.match(/^(\d+(?:[.,]\d+)?|\d+\/\d+)\s*/);
    if (num) {
      const v = num[1].includes("/") ? Number(num[1].split("/")[0]) / Number(num[1].split("/")[1]) : Number(num[1].replace(",", "."));
      quantity = Number.isFinite(v) ? v : null;
      s = s.slice(num[0].length);
    } else {
      const word = Object.keys(NUMBER_WORDS).sort((a, b) => b.length - a.length).find((w) => s === w || s.startsWith(`${w} `));
      if (word) {
        quantity = NUMBER_WORDS[word];
        s = s.slice(word.length).trim();
      }
    }

    // 2. Unit: mass/volume or household measure (optionally followed by "de").
    const unitMatch = s.match(/^([a-z]+)\.?\s*(?:de\s+)?/);
    if (unitMatch && MASS_UNITS[unitMatch[1]]) {
      const m = MASS_UNITS[unitMatch[1]];
      unit = m.unit;
      quantity = (quantity ?? 1) * m.factor;
      explicitUnit = true;
      s = s.slice(unitMatch[0].length);
    } else if (unitMatch && UNIT_WORDS.includes(unitMatch[1])) {
      unitWord = unitMatch[1];
      unit = "unit";
      quantity = quantity ?? 1;
      s = s.slice(unitMatch[0].length);
    } else if (quantity !== null && s.startsWith("de ")) {
      s = s.slice(3);
    }

    // "medio aguacate" → 0.5 units; a bare name without quantity → user must fill it.
    if (!explicitUnit && quantity === null) unit = "g";

    const state: ParsedItem["state"] = COOKED.test(s) ? "cooked" : RAW.test(s) ? "raw" : null;
    const name = s.replace(/^(de|del|la|el|los|las)\s+/, "").trim();
    if (!name) continue;
    out.push({ raw: raw.trim(), quantity: quantity !== null ? Math.round(quantity * 100) / 100 : null, unit, unitWord, name, state });
  }
  return out;
}
