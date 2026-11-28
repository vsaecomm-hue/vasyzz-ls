// Phase 2 · Nutrition E2E. node tests/e2e/phase2-nutrition.mjs [baseUrl] [shotsDir]
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
const { chromium, devices } = createRequire(import.meta.url)("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./screenshots";
const DB = process.env.DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
mkdirSync(SHOTS, { recursive: true });
const sql = (q) => execSync(`psql "${DB}" -At -c "${q.replace(/"/g, '\\"')}"`).toString().trim();

let failures = 0;
const check = (cond, msg) => { console.log(`${cond ? "  ✓" : "  ✗"} ${msg}`); if (!cond) failures++; };

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["iPhone 15 Pro"], locale: "es-ES", timezoneId: "Europe/Madrid" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && !m.text().includes("camera") && errors.push(m.text()));

const dlg = () => page.getByRole("dialog");
const toast = (t) => page.getByRole("status").filter({ hasText: t }).first().waitFor({ timeout: 15000 });
const closed = () => page.locator("dialog[open]").waitFor({ state: "detached", timeout: 15000 });
const openAddFood = async () => {
  await page.locator("dialog[open]").waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Añadir registro" }).click();
  await dlg().getByRole("button", { name: "Comida", exact: true }).click();
};

const email = `nutri-${Date.now()}@test.local`;
await page.goto(`${BASE}/login`);
await page.getByRole("button", { name: "¿Primera vez? Crear cuenta" }).click();
await page.getByLabel("Nombre").fill("Vasyl");
await page.getByLabel("Email").fill(email);
await page.getByLabel("Contraseña").fill("password-123");
await page.getByRole("button", { name: "Crear cuenta" }).click();
await page.waitForURL(`${BASE}/`);
const uid = sql(`select id from auth.users where email='${email}'`);
const q = (s) => sql(s.replaceAll(":uid", `'${uid}'`));

console.log("Search → reference food → portion");
await openAddFood();
await dlg().getByLabel("Buscar alimento").fill("arroz cocido");
await dlg().getByRole("button", { name: /Arroz blanco cocido/ }).first().click();
await dlg().getByLabel("Cantidad").fill("200");
check((await dlg().innerText()).includes("260"), "live preview: 200 g arroz cocido = 260 kcal");
await page.screenshot({ path: `${SHOTS}/p2-01-portion.png` });
await dlg().getByRole("button", { name: /^Añadir/ }).click();
await toast("Arroz blanco cocido · 260 kcal");
await closed();
check(q("select count(*) from foods where user_id=:uid and source='reference'") === "1", "reference food copied once into personal base");

console.log("Natural language (brief example)");
await openAddFood();
await dlg().getByRole("tab", { name: "Texto" }).click();
await dlg().getByLabel("¿Qué has comido?").fill("200 gramos de arroz cocido, 150 gramos de pechuga de pollo y dos huevos");
await dlg().getByRole("button", { name: "Analizar" }).click();
await dlg().getByText("Revisa la estimación").waitFor();
const txt = await dlg().innerText();
check(txt.includes("Arroz blanco cocido") && txt.includes("Pechuga de pollo") && txt.includes("Huevo"), "3 foods identified");
check(txt.includes("260 kcal") && txt.includes("180 kcal") && txt.includes("157 kcal"), "per-item estimate 260 / 180 / 157 kcal");
check(txt.includes("¿Pesado en crudo?"), "warns that chicken match is RAW weight (user confirms)");
await page.screenshot({ path: `${SHOTS}/p2-02-text-confirm.png`, fullPage: true });
const before = q("select count(*) from food_entries where user_id=:uid");
await dlg().getByRole("button", { name: /Confirmar y guardar 3/ }).click();
await toast("3 alimentos guardados");
await closed();
check(Number(q("select count(*) from food_entries where user_id=:uid")) === Number(before) + 3, "3 entries saved only after confirmation");
check(q("select round(sum(grams)) from food_entries where user_id=:uid and name='Huevo'") === "110", "2 eggs = 110 g");

console.log("Barcode → Open Food Facts");
await openAddFood();
await dlg().getByRole("tab", { name: "Escanear" }).click();
await dlg().getByLabel("O escribe el código").fill("8480000160164");
await dlg().getByRole("button", { name: "Buscar" }).click();
const offOk = await dlg().getByLabel("Cantidad").waitFor({ timeout: 20000 }).then(() => true).catch(() => false);
if (offOk) {
  check((await dlg().innerText()).includes("OPEN FOOD FACTS") || (await dlg().innerText()).includes("Open Food Facts"), "product comes from Open Food Facts");
  await dlg().getByRole("button", { name: /^Añadir/ }).click();
  await toast("kcal");
  await closed();
  check(q("select source from foods where user_id=:uid and barcode='8480000160164'") === "open_food_facts", "OFF product saved with source + barcode");
} else {
  check(false, "Open Food Facts lookup (network?)");
  await page.keyboard.press("Escape");
}

console.log("Unknown barcode → manual food");
await openAddFood();
await dlg().getByRole("tab", { name: "Escanear" }).click();
await dlg().getByLabel("O escribe el código").fill("20000000000017");
await dlg().getByRole("button", { name: "Buscar" }).click();
await dlg().getByText("no está en Open Food Facts").waitFor({ timeout: 20000 });
await dlg().getByLabel("Nombre", { exact: true }).fill("Tortitas de maíz Test");
await dlg().getByLabel("Calorías (kcal)").fill("380");
await dlg().getByLabel("Proteína (g)").fill("8");
await dlg().getByLabel("Carbohidratos (g)").fill("80");
await dlg().getByLabel("Grasas (g)").fill("3");
await dlg().getByLabel("Unidad (opcional)").fill("tortita");
await dlg().getByLabel("Peso por unidad (g)").fill("7,5");
await dlg().getByRole("button", { name: "Crear y elegir cantidad" }).click();
await dlg().getByRole("button", { name: "tortita" }).waitFor({ timeout: 15000 });
await dlg().getByLabel("Cantidad").fill("4");
check((await dlg().innerText()).includes("114"), "4 tortitas × 7,5 g = 30 g → 114 kcal");
await dlg().getByRole("button", { name: /^Añadir/ }).click();
await toast("Tortitas de maíz Test");
await closed();

console.log("Diary: edit, repeat, save favourite");
await page.goto(`${BASE}/health`);
await page.getByRole("button", { name: "Editar Tortitas de maíz Test" }).click();
await dlg().getByLabel("Cantidad (g)").fill("60");
await dlg().getByRole("button", { name: "Guardar cambios" }).click();
await toast("Registro actualizado");
check(q("select kcal from food_entries where user_id=:uid and name='Tortitas de maíz Test'") === "228.00", "edit grams 30 → 60 rescales kcal 114 → 228");

const meal = q("select meal from food_entries where user_id=:uid and name='Huevo'");
q(`update food_entries set eaten_on = eaten_on - 1 where user_id=:uid and meal='${meal}'`);
await page.reload();
const mealLabel = { breakfast: "desayuno", lunch: "comida", snack: "merienda", dinner: "cena" }[meal];
await page.getByRole("button", { name: `Repetir ${mealLabel} del día anterior` }).click();
await toast("alimentos copiados");
const copied = q(`select count(*) from food_entries where user_id=:uid and meal='${meal}' and eaten_on = (select max(eaten_on) from food_entries where user_id=:uid)`);
await page.getByRole("button", { name: `Repetir ${mealLabel} del día anterior` }).click();
await page.waitForTimeout(1500);
check(q(`select count(*) from food_entries where user_id=:uid and meal='${meal}' and eaten_on = (select max(eaten_on) from food_entries where user_id=:uid)`) !== "0", `repeat ${mealLabel} from yesterday copied ${copied} items`);

await page.getByRole("button", { name: `Guardar ${mealLabel} como comida favorita` }).click();
await dlg().getByLabel("Nombre").fill("Comida post-entreno");
await dlg().getByRole("button", { name: "Guardar" }).click();
await toast("guardada en Mis comidas");
await page.screenshot({ path: `${SHOTS}/p2-03-diary.png`, fullPage: true });

console.log("Saved meal → log again");
const n0 = Number(q("select count(*) from food_entries where user_id=:uid"));
await openAddFood();
await dlg().getByRole("tab", { name: "Mis comidas" }).click();
await dlg().getByRole("button", { name: /Comida post-entreno/ }).click();
await toast("alimentos añadidos");
check(Number(q("select count(*) from food_entries where user_id=:uid")) > n0, "saved meal logged in one tap");

console.log("Food library + stats");
await page.goto(`${BASE}/health/foods`);
check((await page.locator("main").innerText()).includes("Tortitas de maíz Test"), "food library lists personal foods");
await page.getByRole("button", { name: "Marcar Tortitas de maíz Test como favorito" }).click();
await page.waitForTimeout(800);
check(q("select is_favorite from foods where user_id=:uid and name='Tortitas de maíz Test'") === "t", "favourite toggled");
await page.screenshot({ path: `${SHOTS}/p2-04-foods.png`, fullPage: true });
for (const r of ["7", "30", "365"]) {
  await page.goto(`${BASE}/health/stats?r=${r}`);
  const ok = await page.locator(".recharts-bar-rectangle").first().waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
  check(ok, `stats ${r}: chart renders`);
}
await page.waitForTimeout(1600); // let the bar animation finish
await page.screenshot({ path: `${SHOTS}/p2-05-stats.png`, fullPage: true });

check(errors.length === 0, `no browser errors${errors.length ? ": " + errors.join(" | ") : ""}`);
await browser.close();
console.log(failures ? `\n${failures} CHECK(S) FAILED` : "\nALL NUTRITION CHECKS PASSED");
process.exit(failures ? 1 : 0);
