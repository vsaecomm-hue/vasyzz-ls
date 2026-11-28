// Phase 2 · Body + Activity E2E. node tests/e2e/phase2-body.mjs [baseUrl] [shotsDir]
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { execSync } from "node:child_process";
const { chromium, devices } = createRequire(import.meta.url)("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./screenshots";
const DB = process.env.DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const SB = process.env.SB_URL ?? "http://127.0.0.1:54321";
const KEY = process.env.SB_KEY ?? "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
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
const closed = () => page.locator("dialog[open]").waitFor({ state: "detached", timeout: 15000 });

const email = `body-${Date.now()}@test.local`;
await page.goto(`${BASE}/login`);
await page.getByRole("button", { name: "¿Primera vez? Crear cuenta" }).click();
await page.getByLabel("Nombre").fill("Vasyl");
await page.getByLabel("Email").fill(email);
await page.getByLabel("Contraseña").fill("password-123");
await page.getByRole("button", { name: "Crear cuenta" }).click();
await page.waitForURL(`${BASE}/`);
const uid = sql(`select id from auth.users where email='${email}'`);
const today = sql("select (now() at time zone 'Europe/Madrid')::date");
const dayAgo = (n) => sql(`select ((now() at time zone 'Europe/Madrid')::date - ${n})`);

console.log("Weight history (3 weigh-ins over 10 days)");
for (const [n, kg] of [[10, "81,2"], [5, "80,6"], [0, "80,0"]]) {
  await page.locator("dialog[open]").waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Añadir registro" }).click();
  await dlg().getByRole("button", { name: "Peso", exact: true }).click();
  await dlg().getByLabel("Peso (kg)").fill(kg);
  await dlg().getByLabel("Fecha").fill(dayAgo(n));
  await dlg().getByRole("button", { name: "Guardar peso" }).click();
  await toast("Peso guardado");
  await closed();
}
await page.goto(`${BASE}/settings`);
await page.getByLabel("Altura (cm)").fill("180");
await page.getByRole("button", { name: "Guardar perfil" }).click();
await toast("Perfil guardado");
await page.getByLabel("Peso objetivo (kg)").fill("76");
await page.getByRole("button", { name: "Guardar objetivos" }).click();
await toast("Objetivos guardados");

await page.goto(`${BASE}/health/body`);
let body = await page.locator("main").innerText();
check(/\b80\b/.test(body) && body.includes("media 7 días"), "latest weight (80 kg) + 7-day average shown");
check(/IMC 24,7/.test(body), "BMI 80 / 1,80² = 24,7 (orientativo)");
check(body.includes("por bajar"), "distance to 76 kg target shown");
check(body.includes("kg en 30 días"), "30-day change computed from real weigh-ins");
check(await page.locator(".recharts-line").first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false), "weight trend chart renders");

console.log("Measurements + compare");
for (const [d, waist, arm] of [[dayAgo(14), "86", "37"], [today, "83,5", "38,2"]]) {
  await page.getByRole("button", { name: "Registrar medidas" }).click();
  await dlg().getByLabel("Cintura").fill(waist);
  await dlg().getByLabel("Brazo dcho.").fill(arm);
  await dlg().getByLabel("Fecha").fill(d);
  await dlg().getByRole("button", { name: "Guardar medidas" }).click();
  await toast("Medidas guardadas");
  await closed();
}
await page.reload();
body = await page.locator("main").innerText();
check(body.includes("−2,5") && body.includes("+1,2"), "comparison shows waist −2,5 cm and arm +1,2 cm");

console.log("Progress photo (private storage)");
await page.getByRole("button", { name: "Añadir foto" }).click();
await dlg().getByLabel("Foto").setInputFiles("screenshots/apple-icon.png");
await dlg().getByRole("img", { name: "Vista previa" }).waitFor();
await dlg().getByRole("button", { name: "Guardar foto" }).click();
await toast("Foto guardada de forma privada");
await closed();
const path = sql(`select storage_path from progress_photos where user_id='${uid}'`);
check(path.startsWith(`${uid}/`) && path.endsWith(".jpg"), "stored under <user_id>/ as JPEG (compressed in browser)");
await page.reload();
const loaded = await page.locator("main ul img").first().evaluate((img) => new Promise((r) => (img.complete ? r(img.naturalWidth) : img.addEventListener("load", () => r(img.naturalWidth)))));
check(loaded > 0, "photo displays via short-lived signed URL");
const anon = await fetch(`${SB}/storage/v1/object/public/progress-photos/${path}`);
check(anon.status >= 400, `public URL is refused (HTTP ${anon.status})`);
const other = await (await fetch(`${SB}/auth/v1/signup`, { method: "POST", headers: { apikey: KEY, "content-type": "application/json" }, body: JSON.stringify({ email: `intruder-${Date.now()}@test.local`, password: "password-123" }) })).json();
const steal = await fetch(`${SB}/storage/v1/object/authenticated/progress-photos/${path}`, { headers: { apikey: KEY, authorization: `Bearer ${other.access_token}` } });
check(other.access_token && steal.status >= 400, `another user cannot download it (HTTP ${steal.status})`);
await page.screenshot({ path: `${SHOTS}/p2-06-body.png`, fullPage: true });

console.log("Activity + cardio");
await page.goto(`${BASE}/health/activity`);
await page.getByRole("button", { name: "Cardio" }).click();
await dlg().getByLabel("Tipo").selectOption("run");
await dlg().getByLabel("Duración (min)").fill("32");
await dlg().getByLabel("Distancia (km)").fill("5,4");
await dlg().getByLabel("FC media (ppm)").fill("172");
await dlg().getByLabel("FC máxima (ppm)").fill("160");
await dlg().getByRole("button", { name: "Guardar sesión" }).click();
await dlg().getByText("Mayor que la máxima").waitFor();
check(true, "rejects average HR above max HR");
await dlg().getByLabel("FC máxima (ppm)").fill("186");
await dlg().getByRole("button", { name: "Guardar sesión" }).click();
await toast("Sesión de cardio guardada");
await closed();
await page.getByRole("button", { name: "Registrar pasos" }).click();
await dlg().getByLabel("Pasos").fill("11200");
await dlg().getByRole("button", { name: "Guardar actividad" }).click();
await toast("Actividad guardada");
await closed();
await page.reload();
body = await page.locator("main").innerText();
check(body.includes("Correr · 32 min") && body.includes("5,4") && body.includes("FC 172/186"), "cardio session listed with distance + HR");
check(body.includes("11.200"), "steps listed");
check(body.includes("no conectado"), "Apple Health shown honestly as not connected");
await page.screenshot({ path: `${SHOTS}/p2-07-activity.png`, fullPage: true });

check(errors.length === 0, `no browser errors${errors.length ? ": " + errors.join(" | ") : ""}`);
await browser.close();
console.log(failures ? `\n${failures} CHECK(S) FAILED` : "\nALL BODY/ACTIVITY CHECKS PASSED");
process.exit(failures ? 1 : 0);
