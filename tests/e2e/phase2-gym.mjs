// Phase 2 · Gym E2E. node tests/e2e/phase2-gym.mjs [baseUrl] [shotsDir]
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
const check = (c, m) => { console.log(`${c ? "  ✓" : "  ✗"} ${m}`); if (!c) failures++; };

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["iPhone 15 Pro"], locale: "es-ES", timezoneId: "Europe/Madrid" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const dlg = () => page.getByRole("dialog");
const toast = (t) => page.getByRole("status").filter({ hasText: t }).first().waitFor({ timeout: 15000 });

const email = `gym-${Date.now()}@test.local`;
await page.goto(`${BASE}/login`);
await page.getByRole("button", { name: "¿Primera vez? Crear cuenta" }).click();
await page.getByLabel("Nombre").fill("Vasyl");
await page.getByLabel("Email").fill(email);
await page.getByLabel("Contraseña").fill("password-123");
await page.getByRole("button", { name: "Crear cuenta" }).click();
await page.waitForURL(`${BASE}/`);
const uid = sql(`select id from auth.users where email='${email}'`);
const q = (s) => sql(s.replaceAll(":uid", `'${uid}'`));

console.log("Routine");
await page.goto(`${BASE}/gym/routines`);
await page.getByLabel("Nueva rutina").fill("Push A");
await page.getByRole("button", { name: "Crear" }).click();
await page.waitForURL(/\/gym\/routines\/[0-9a-f-]+$/);
for (const [name, sets, min, max] of [["Press banca", "3", "6", "8"], ["Elevaciones laterales", "3", "12", "15"]]) {
  await page.getByRole("button", { name: "Añadir ejercicio" }).click();
  await dlg().getByLabel("Buscar ejercicio").fill(name);
  await dlg().getByRole("button", { name: new RegExp(`^${name}`) }).first().click();
  await dlg().getByLabel("Series").fill(sets);
  await dlg().getByLabel("Reps mínimas").fill(min);
  await dlg().getByLabel("Reps máximas").fill(max);
  await dlg().getByRole("button", { name: "Añadir a la rutina" }).click();
  await toast("Ejercicio añadido a la rutina");
  await page.locator("dialog[open]").waitFor({ state: "detached" });
}
await page.getByRole("button", { name: "Subir Elevaciones laterales" }).click();
await page.waitForTimeout(1200);
check((await page.locator("main ol li").first().innerText()).includes("Elevaciones laterales"), "reorder routine exercises");
await page.getByRole("button", { name: "Bajar Elevaciones laterales" }).click();
await page.waitForTimeout(1200);
await page.screenshot({ path: `${SHOTS}/p2-08-routine.png`, fullPage: true });

console.log("Workout 1 from routine");
await page.getByRole("button", { name: "Empezar esta rutina" }).click();
await page.waitForURL(/\/gym\/workouts\//);
let main = await page.locator("main").innerText();
check(/en curso/i.test(main) && main.includes("Press banca") && main.includes("3 series · 6–8 reps"), "workout starts with routine plan + targets");
const bench = page.getByRole("form", { name: "Nueva serie de Press banca" });
const logSet = async (form, kg, reps, type) => {
  await form.getByLabel("kg").fill(kg);
  await form.getByLabel("Reps").fill(reps);
  if (type) await form.getByText(type, { exact: true }).click();
  await form.getByRole("button", { name: /Guardar serie/ }).click();
};
await logSet(bench, "40", "10", "Calent.");
await page.getByRole("timer").waitFor();
check(true, "rest timer starts after a set");
await page.getByRole("button", { name: "Saltar" }).click();
await logSet(bench, "80", "8");
await logSet(bench, "80", "7");
await logSet(bench, "60", "10", "Drop");
await page.waitForTimeout(1500);
check(q("select count(*) from workout_sets where user_id=:uid") === "4", "4 sets saved immediately (incl. warm-up + dropset)");
check(q("select string_agg(set_type, ',' order by set_number) from workout_sets where user_id=:uid") === "warmup,normal,normal,dropset", "set types stored");
check(q("select string_agg(round(weight_kg)::text || 'x' || reps, ',' order by set_number) from workout_sets where user_id=:uid") === "40x10,80x8,80x7,60x10", "exact typed values stored for every set (typed fast, no overwrite)");
await page.screenshot({ path: `${SHOTS}/p2-09-logger.png`, fullPage: true });
await page.getByRole("button", { name: "Terminar entrenamiento" }).click();
await toast("Entrenamiento guardado");
check(q("select status from workouts where user_id=:uid") === "done", "workout finished");

console.log("Workout 2: repeat + PR");
await page.goto(`${BASE}/gym`);
await page.getByRole("button", { name: "Repetir «Push A»" }).click();
await page.waitForURL(/\/gym\/workouts\//);
main = await page.locator("main").innerText();
check(main.includes("Última vez") && main.includes("80×8"), "shows last session for each exercise");
check((await page.getByRole("form", { name: "Nueva serie de Press banca" }).getByLabel("kg").inputValue()) === "80", "weight prefilled from last session");
await logSet(page.getByRole("form", { name: "Nueva serie de Press banca" }), "85", "6");
await toast("¡Récord de peso! 85 kg");
check(true, "new weight PR detected");
await page.getByRole("button", { name: "Saltar" }).click();
await page.getByRole("button", { name: "Terminar entrenamiento" }).click();
await toast("Entrenamiento guardado");

console.log("Exercise progression + library + calendar");
const benchId = q("select id from exercises where name='Press banca' and user_id is null");
await page.goto(`${BASE}/gym/exercises/${benchId}`);
await page.getByText("peso máximo", { exact: true }).waitFor();
main = await page.locator("main").innerText();
check(main.includes("85 kg") && main.includes("102 kg"), "exercise page shows PR 85 kg and e1RM 102 kg (85×6, Epley)");
check(await page.locator(".recharts-line").first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false), "progression chart renders (2 sessions)");
await page.waitForTimeout(1200);
await page.screenshot({ path: `${SHOTS}/p2-10-exercise.png`, fullPage: true });
await page.goto(`${BASE}/gym/exercises`);
await page.getByRole("button", { name: "Crear ejercicio" }).click();
await dlg().getByLabel("Nombre").fill("Press Arnold Test");
await dlg().getByLabel("Músculo principal").selectOption("shoulders");
await dlg().getByRole("button", { name: "Crear" }).click();
await page.waitForURL(/\/gym\/exercises\/[0-9a-f-]+$/);
check((await page.locator("main h1").innerText()) === "Press Arnold Test", "custom exercise created");
await page.goto(`${BASE}/gym`);
await page.locator("main h1").waitFor();
main = await page.locator("main").innerText();
check(/récords personales/i.test(main) && main.includes("Press banca"), "PR list on Gym home");
check((await page.locator('[role=gridcell][aria-label$="entrenado"]').count()) >= 1, "calendar marks trained day");
await page.screenshot({ path: `${SHOTS}/p2-11-gym-home.png`, fullPage: true });

console.log("Overview integration");
await page.goto(`${BASE}/`);
await page.getByRole("heading", { name: "Vasyl", exact: true }).waitFor();
check((await page.locator("main").innerText()).includes("Último: Push A"), "Overview training card shows the last workout");

check(errors.length === 0, `no browser errors${errors.length ? ": " + errors.join(" | ") : ""}`);
await browser.close();
console.log(failures ? `\n${failures} CHECK(S) FAILED` : "\nALL GYM CHECKS PASSED");
process.exit(failures ? 1 : 0);
