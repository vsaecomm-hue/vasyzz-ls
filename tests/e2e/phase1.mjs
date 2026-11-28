// Phase 1 end-to-end check against a running app + local Supabase.
//   node tests/e2e/phase1.mjs [baseUrl] [screenshotDir]
// Creates a throwaway user, logs every quick action through the real UI,
// verifies the Overview shows the stored values, checks redirect/auth rules
// and saves iPhone screenshots.
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
import { mkdirSync } from "node:fs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./screenshots";
mkdirSync(SHOTS, { recursive: true });

const email = `e2e-${Date.now()}@test.local`;
const password = "correct-horse-battery-9";
let failures = 0;
const check = (cond, msg) => {
  console.log(`${cond ? "  ✓" : "  ✗"} ${msg}`);
  if (!cond) failures++;
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["iPhone 15 Pro"], locale: "es-ES", timezoneId: "Europe/Madrid" });
const page = await ctx.newPage();
const consoleErrors = [];
page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
page.on("pageerror", (e) => consoleErrors.push(String(e)));

const toast = async (text) => {
  await page.getByRole("status").filter({ hasText: text }).first().waitFor({ timeout: 8000 });
};
const openQuick = async (label) => {
  await page.locator("dialog[open]").waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Añadir registro" }).click();
  await page.getByRole("dialog").getByRole("button", { name: label, exact: true }).click();
};

console.log("Auth");
await page.goto(`${BASE}/gym`);
check(page.url().includes("/login?next=%2Fgym"), "unauthenticated visit redirects to /login with next");
const apiRes = await page.request.get(`${BASE}/api/export`);
check(apiRes.status() === 401, "export API refuses anonymous requests (401)");
await page.screenshot({ path: `${SHOTS}/01-login.png` });

await page.getByRole("button", { name: "¿Primera vez? Crear cuenta" }).click();
await page.getByLabel("Nombre").fill("Vasyl");
await page.getByLabel("Email").fill(email);
await page.getByLabel("Contraseña").fill(password);
await page.getByRole("button", { name: "Crear cuenta" }).click();
await page.waitForURL(`${BASE}/`);
await page.getByRole("heading", { name: "Vasyl", exact: true }).waitFor();
check(true, "signed up and greeted by name");
await page.screenshot({ path: `${SHOTS}/02-overview-empty.png`, fullPage: true });

console.log("Quick actions");
await openQuick("Comida");
await page.getByRole("dialog").getByLabel("Alimento", { exact: true }).fill("Arroz cocido");
await page.getByText("Cocinado", { exact: true }).click();
await page.getByRole("dialog").getByLabel("Cantidad (g)", { exact: true }).fill("200");
await page.getByRole("dialog").getByLabel("Calorías (kcal)", { exact: true }).fill("260");
await page.getByRole("dialog").getByLabel("Proteína (g)", { exact: true }).fill("5,4");
await page.getByRole("dialog").getByLabel("Carbos (g)", { exact: true }).fill("56");
await page.getByRole("dialog").getByLabel("Grasas (g)", { exact: true }).fill("0,6");
await page.getByRole("dialog").getByRole("button", { name: "Guardar comida", exact: true }).click();
await toast("Arroz cocido añadido");
check(true, "food saved");

// Validation error must surface clearly and not save
await openQuick("Comida");
await page.getByRole("dialog").getByLabel("Alimento", { exact: true }).fill("Error test");
await page.getByRole("dialog").getByLabel("Cantidad (g)", { exact: true }).fill("10");
await page.getByRole("dialog").getByLabel("Calorías (kcal)", { exact: true }).fill("abc");
await page.getByRole("dialog").getByRole("button", { name: "Guardar comida", exact: true }).click();
await page.getByRole("alert").filter({ hasText: "Número no válido" }).first().waitFor();
check(true, "invalid kcal shows a field error");
await page.getByRole("dialog").getByRole("button", { name: "Cerrar", exact: true }).click();

await openQuick("Agua");
await page.getByRole("dialog").getByRole("button", { name: "500 ml", exact: true }).click();
await toast("+500 ml de agua");
check(true, "water saved");

await openQuick("Peso");
await page.getByRole("dialog").getByLabel("Peso (kg)", { exact: true }).fill("80,4");
await page.getByRole("dialog").getByRole("button", { name: "Guardar peso", exact: true }).click();
await toast("Peso guardado");
// Same day again → update, not duplicate
await openQuick("Peso");
await page.getByRole("dialog").getByLabel("Peso (kg)", { exact: true }).fill("80,1");
await page.getByRole("dialog").getByRole("button", { name: "Guardar peso", exact: true }).click();
await toast("Peso guardado");
check(true, "weight saved twice the same day");

await openQuick("Entreno");
await page.getByRole("dialog").getByLabel("Entrenamiento", { exact: true }).fill("Push");
await page.getByRole("dialog").getByLabel("Duración (min)", { exact: true }).fill("65");
await page.getByRole("dialog").getByRole("button", { name: "Guardar entrenamiento", exact: true }).click();
await toast("Entrenamiento «Push» registrado");

await openQuick("Pasos");
await page.getByRole("dialog").getByLabel("Pasos", { exact: true }).fill("8500");
await page.getByRole("dialog").getByRole("button", { name: "Guardar actividad", exact: true }).click();
await toast("Actividad guardada");

await openQuick("Sueño");
await page.getByRole("dialog").getByLabel("Me acosté", { exact: true }).fill("23:45");
await page.getByRole("dialog").getByLabel("Me levanté", { exact: true }).fill("07:15");
await page.getByRole("dialog").getByRole("button", { name: "Guardar sueño", exact: true }).click();
await toast("Sueño guardado · 7 h 30 min");
check(true, "sleep computed across midnight = 7 h 30 min");

await openQuick("Gasto");
await page.getByRole("dialog").getByLabel("Importe (€)", { exact: true }).fill("45,50");
await page.getByRole("dialog").getByRole("combobox", { name: /Categoría/ }).selectOption({ label: "Comida fuera" });
await page.getByRole("dialog").getByLabel("Concepto", { exact: true }).fill("Cena");
await page.getByRole("dialog").getByRole("button", { name: "Guardar", exact: true }).click();
await toast("Gasto guardado");

await openQuick("Gasto");
await page.getByText("Ingreso", { exact: true }).click();
await page.getByRole("dialog").getByLabel("Importe (€)", { exact: true }).fill("2000");
await page.getByRole("dialog").getByLabel("Concepto", { exact: true }).fill("Nómina");
await page.getByRole("dialog").getByRole("button", { name: "Guardar", exact: true }).click();
await toast("Ingreso guardado");

await openQuick("Tarea");
await page.getByRole("dialog").getByLabel("Tarea", { exact: true }).fill("Revisar campañas Meta");
await page.getByRole("dialog").getByRole("button", { name: "Crear tarea", exact: true }).click();
await toast("Tarea creada");

console.log("Overview reflects stored data");
await page.goto(`${BASE}/`);
await page.getByRole("heading", { name: "Vasyl", exact: true }).waitFor();
const body = await page.locator("main").innerText();
check(body.includes("260"), "kcal 260 shown");
check(/0,5\s*L/.test(body), "water 0,5 L shown");
check(body.includes("Define tus objetivos"), "new account has no invented targets (prompt to define them)");
check(body.includes("80,1"), "latest weight 80,1 (updated, not duplicated)");
check(body.includes("8500") || body.includes("8.500"), "steps shown");
check(body.includes("7 h 30 min"), "sleep shown");
check(/\+1\.954,50\s?€/.test(body), "balance +1.954,50 € shown");
check(body.includes("Revisar campañas Meta"), "task shown");
await page.screenshot({ path: `${SHOTS}/03-overview-data.png`, fullPage: true });

console.log("Tasks");
await page.getByRole("checkbox", { name: /Completar: Revisar campañas Meta/ }).click();
await page.getByText("Todo hecho · 1 completadas hoy.").waitFor({ timeout: 8000 });
check(true, "task completed from dashboard (and counted as done today)");

console.log("Module pages");
for (const [path, text, shot] of [
  ["/health", "Arroz cocido", "04-health"],
  ["/gym", "Push", "05-gym"],
  ["/finance", "Cena", "06-finance"],
  ["/progress", "Revisar campañas Meta", "07-progress"],
  ["/more", "EN DESARROLLO", "08-more"],
  ["/settings", "Objetivos", "09-settings"],
]) {
  await page.goto(`${BASE}${path}`);
  await page.locator("main h1").waitFor();
  check((await page.locator("main").innerText()).includes(text), `${path} shows "${text}"`);
  await page.screenshot({ path: `${SHOTS}/${shot}.png`, fullPage: true });
}

console.log("Settings → targets");
await page.goto(`${BASE}/settings`);
await page.getByLabel("Calorías / día").fill("2600");
await page.getByLabel("Proteína (g)").fill("170");
await page.getByRole("button", { name: "Guardar objetivos" }).click();
await toast("Objetivos guardados");
await page.goto(`${BASE}/`);
await page.getByRole("heading", { name: "Vasyl", exact: true }).waitFor();
check((await page.locator("main").innerText()).includes("2.340"), "remaining kcal 2600−260 = 2.340 shown");
await page.screenshot({ path: `${SHOTS}/10-overview-targets.png`, fullPage: true });

console.log("Delete");
await page.goto(`${BASE}/health`);
await page.getByRole("button", { name: "Eliminar 500 ml de agua" }).click();
await page.getByRole("button", { name: "Eliminar", exact: true }).click();
await toast("Registro de agua eliminado");
check(true, "water entry deleted with confirmation");

console.log("Search");
await page.getByRole("button", { name: "Buscar" }).click();
await page.getByLabel("Buscar en tus datos").fill("arroz");
await page.getByRole("link", { name: /Arroz cocido/ }).waitFor();
check(true, "global search finds the food entry");
await page.screenshot({ path: `${SHOTS}/11-search.png` });

console.log("Export");
const exp = await page.request.get(`${BASE}/api/export`);
const json = await exp.json();
check(exp.status() === 200 && json.data.food_entries.length === 1 && json.data.body_weights.length === 1, "export contains own rows (1 food, 1 weight)");

console.log("Sign out");
await page.goto(`${BASE}/more`);
await page.getByRole("button", { name: "Cerrar sesión" }).click();
await page.waitForURL(/\/login/);
await page.goto(`${BASE}/`);
check(page.url().includes("/login"), "after sign-out the app is locked");

check(consoleErrors.length === 0, `no browser console errors${consoleErrors.length ? `: ${consoleErrors.join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `\n${failures} CHECK(S) FAILED` : "\nALL E2E CHECKS PASSED");
process.exit(failures ? 1 : 0);
