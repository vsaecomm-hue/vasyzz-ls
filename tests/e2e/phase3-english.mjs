// Phase 3 · English E2E. node tests/e2e/phase3-english.mjs [baseUrl] [shotsDir]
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
const closed = () => page.locator("dialog[open]").waitFor({ state: "detached", timeout: 15000 });
const text = async () => (await page.locator("main").innerText()).replace(/[  ]/g, " ");
const ready = async (path) => { await page.goto(`${BASE}${path}`); await page.locator("main h1").waitFor(); };

const email = `eng-${Date.now()}@test.local`;
await page.goto(`${BASE}/login`);
await page.getByRole("button", { name: "¿Primera vez? Crear cuenta" }).click();
await page.getByLabel("Nombre").fill("Vasyl"); await page.getByLabel("Email").fill(email); await page.getByLabel("Contraseña").fill("password-123");
await page.getByRole("button", { name: "Crear cuenta" }).click();
await page.waitForURL(`${BASE}/`);
const uid = sql(`select id from auth.users where email='${email}'`);
const q = (s) => sql(s.replaceAll(":uid", `'${uid}'`));
const ago = (n) => sql(`select ((now() at time zone 'Europe/Madrid')::date - ${n})`);

await ready("/settings");
await page.getByLabel("Inglés (min / semana)").fill("150");
await page.getByRole("button", { name: "Guardar objetivos" }).click();
await toast("Objetivos guardados");

console.log("Practice sessions + streak + goal");
await ready("/progress/goals");
await page.getByRole("button", { name: "Objetivo", exact: true }).click();
await dlg().getByLabel("Objetivo").fill("Inglés semanal");
await dlg().getByLabel("Cómo se mide").selectOption("english_minutes");
await dlg().getByLabel("Meta").fill("150");
await dlg().getByRole("button", { name: "Crear objetivo" }).click();
await toast("Objetivo creado"); await closed();

await ready("/english");
const logSession = async (min, act, day) => {
  await page.locator("dialog[open]").waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Registrar práctica" }).click();
  await dlg().getByText(`${min} min`, { exact: true }).click();
  await dlg().getByLabel("Actividad").selectOption(act);
  if (day) await dlg().getByLabel("Fecha").fill(day);
  await dlg().getByRole("button", { name: "Guardar práctica" }).click();
  await toast(`${min} min de inglés guardados`); await closed();
};
await logSession("30", "listening");
await logSession("20", "speaking", ago(1));
await logSession("15", "reading", ago(2));
await page.reload(); await page.locator("main h1").waitFor();
let t = await text();
const weekMin = Number(q("select coalesce(sum(minutes),0) from english_sessions where user_id=:uid and practiced_on >= date_trunc('week', (now() at time zone 'Europe/Madrid')::date)"));
check(t.includes(`${weekMin} min / 150`), `weekly minutes from real sessions (${weekMin} / 150)`);
check((await page.getByLabel(/Racha de/).getAttribute("aria-label")) === "Racha de 3 días, mejor 3", "3-day streak");
check(await page.locator(".recharts-bar-rectangle").first().waitFor({ timeout: 8000 }).then(() => true).catch(() => false), "8-week chart renders");
await page.screenshot({ path: `${SHOTS}/p3-07-english.png`, fullPage: true });
await ready("/progress/goals");
check((await text()).includes(`${weekMin} / 150 min`), "English goal measured automatically from sessions");

console.log("Vocabulary with spaced repetition");
await ready("/english/vocab");
for (const [w, m] of [["to grasp", "comprender, captar"], ["thrive", "prosperar"]]) {
  await page.getByRole("button", { name: "Palabra", exact: true }).click();
  await dlg().getByLabel("Palabra o expresión").fill(w);
  await dlg().getByLabel("Significado").fill(m);
  await dlg().getByRole("button", { name: "Añadir palabra" }).click();
  await toast("primer repaso mañana"); await closed();
}
check(q("select count(*) from english_vocab where user_id=:uid and next_review_on = (now() at time zone 'Europe/Madrid')::date + 1") === "2", "new words scheduled for tomorrow");
q("update english_vocab set next_review_on = (now() at time zone 'Europe/Madrid')::date where user_id=:uid"); // simulate: due today
await page.reload(); await page.locator("main h1").waitFor();
await page.getByRole("button", { name: "Mostrar significado" }).click();
await page.getByRole("button", { name: "Lo sabía", exact: true }).click();
await page.getByRole("button", { name: "Mostrar significado" }).click();
await page.getByRole("button", { name: "No lo sabía" }).click();
await page.getByText("¡Repaso de hoy terminado!").waitFor();
await page.waitForTimeout(800);
const steps = q("select string_agg(review_step || '@' || (next_review_on - (now() at time zone 'Europe/Madrid')::date), ',' order by review_step desc) from english_vocab where user_id=:uid");
check(steps === "1@3,0@1", `knew → next in 3 days; didn't → tomorrow (${steps})`);
await page.getByRole("button", { name: "Marcar thrive como dominada" }).or(page.getByRole("button", { name: "Marcar to grasp como dominada" })).first().click();
await toast("Marcada como dominada");

console.log("Journal");
await ready("/english/journal");
await page.getByRole("button", { name: "Entrada", exact: true }).click();
await dlg().getByLabel("Título").fill("My first entry");
await dlg().getByLabel("Entrada (en inglés)").fill("Today I trained legs and studied English for thirty minutes.");
await dlg().getByRole("button", { name: "Guardar entrada" }).click();
await toast("Entrada guardada"); await closed();
t = await text();
check(t.includes("My first entry") && t.includes("10 palabras"), "journal entry with word count (10)");

console.log("Integration");
await ready("/more");
check((await text()).includes("English Tracker") && !(await text()).includes("Business · VSA Trends"), "More menu lists English; business stays hidden for a new account");
await page.getByRole("button", { name: "Buscar" }).click();
await page.getByLabel("Buscar en tus datos").fill("thrive");
await page.getByRole("link", { name: /thrive/ }).waitFor();
check(true, "global search finds vocabulary");

check(errors.length === 0, `no browser errors${errors.length ? ": " + errors.join(" | ") : ""}`);
await browser.close();
console.log(failures ? `\n${failures} CHECK(S) FAILED` : "\nALL ENGLISH CHECKS PASSED");
process.exit(failures ? 1 : 0);
