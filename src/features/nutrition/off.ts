import "server-only";

// Open Food Facts client. Server-side only: the browser never talks to OFF,
// so no third-party request leaks the user's IP or session.
// Docs: https://openfoodfacts.github.io/openfoodfacts-server/api/

export type OffProduct = {
  barcode: string;
  name: string;
  brand: string | null;
  kcal_100: number;
  protein_100: number;
  carbs_100: number;
  fat_100: number;
  fiber_100: number | null;
  sugar_100: number | null;
  salt_100: number | null;
  serving_grams: number | null;
};

const UA = "VASYZZ-LS/1.0 (personal nutrition tracker)";
const FIELDS = "code,product_name,product_name_es,brands,nutriments,serving_quantity";

async function getJson(url: string, timeoutMs = 6000, { allow404 = false } = {}): Promise<unknown> {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  // The product endpoint answers 404 (with a JSON body) for unknown barcodes.
  if (res.status === 404 && allow404) return { status: 0 };
  if (!res.ok) throw new Error(`off_http_${res.status}`);
  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("json")) throw new Error("off_unavailable");
  return res.json();
}

const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Maps an OFF product to our shape; returns null when the label data is unusable. */
function mapProduct(p: Record<string, unknown>): OffProduct | null {
  const n = (p.nutriments ?? {}) as Record<string, unknown>;
  let kcal = num(n["energy-kcal_100g"]);
  if (kcal === null) {
    const kj = num(n["energy-kj_100g"]) ?? num(n["energy_100g"]);
    kcal = kj !== null ? kj / 4.184 : null;
  }
  const protein = num(n["proteins_100g"]);
  const carbs = num(n["carbohydrates_100g"]);
  const fat = num(n["fat_100g"]);
  const name = String(p.product_name_es || p.product_name || "").trim();
  const code = String(p.code ?? "");
  // Reject incomplete or impossible label data instead of guessing.
  if (!name || !/^\d{6,14}$/.test(code) || kcal === null || protein === null || carbs === null || fat === null) return null;
  const inRange = (v: number, max: number) => v >= 0 && v <= max;
  if (!inRange(kcal, 1000) || !inRange(protein, 100) || !inRange(carbs, 100) || !inRange(fat, 100)) return null;
  const opt = (k: string) => {
    const v = num(n[k]);
    return v !== null && inRange(v, 100) ? Math.round(v * 100) / 100 : null;
  };
  const brand = String(p.brands ?? "").split(",")[0]?.replace(/^xx:/, "").trim() || null;
  const serving = num(p.serving_quantity);
  return {
    barcode: code,
    name: name.slice(0, 160),
    brand: brand ? brand.slice(0, 120) : null,
    kcal_100: Math.round(kcal * 10) / 10,
    protein_100: Math.round(protein * 100) / 100,
    carbs_100: Math.round(carbs * 100) / 100,
    fat_100: Math.round(fat * 100) / 100,
    fiber_100: opt("fiber_100g"),
    sugar_100: opt("sugars_100g"),
    salt_100: opt("salt_100g"),
    serving_grams: serving && serving > 0 && serving <= 5000 ? serving : null,
  };
}

export async function offProductByBarcode(barcode: string): Promise<OffProduct | null> {
  const data = (await getJson(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`, 6000, {
    allow404: true,
  })) as {
    status?: number;
    product?: Record<string, unknown>;
  };
  if (data.status !== 1 || !data.product) return null;
  return mapProduct({ ...data.product, code: data.product.code ?? barcode });
}

/**
 * Text search. Uses OFF's search service for matching, then fetches full
 * nutrition for the best hits (the search index does not include it).
 */
export async function offSearch(query: string, limit = 8): Promise<OffProduct[]> {
  let codes: string[] = [];
  try {
    const s = (await getJson(
      `https://search.openfoodfacts.org/search?q=${encodeURIComponent(query)}&page_size=${limit * 2}&langs=es&fields=code`,
    )) as { hits?: { code?: string }[] };
    codes = (s.hits ?? []).map((h) => String(h.code ?? "")).filter((c) => /^\d{6,14}$/.test(c));
  } catch {
    // Fallback: legacy full-text search (often throttled).
    const s = (await getJson(
      `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(query)}&search_simple=1&json=1&page_size=${limit}&fields=${FIELDS}`,
    )) as { products?: Record<string, unknown>[] };
    return (s.products ?? []).map(mapProduct).filter((p): p is OffProduct => p !== null).slice(0, limit);
  }
  const products = await Promise.allSettled(codes.slice(0, limit * 2).map((c) => offProductByBarcode(c)));
  const seen = new Set<string>();
  return products
    .map((r) => (r.status === "fulfilled" ? r.value : null))
    .filter((p): p is OffProduct => p !== null && !seen.has(p.barcode) && (seen.add(p.barcode), true))
    .slice(0, limit);
}
