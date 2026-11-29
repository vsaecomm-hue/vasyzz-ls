// Phase 4 · Statistics + AI assistant E2E.
// Requires the app running with ANTHROPIC_BASE_URL pointing to tests/fake-anthropic.mjs
// (a protocol test double) and FAKE_LOG set to its log file.
// node tests/e2e/phase4-assistant.mjs [baseUrl] [shotsDir]
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
const { chromium, devices } = createRequire(import.meta.url)("playwright");
const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3] ?? "./screenshots";
const DB = process.env.DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const FAKE_LOG = process.env.FAKE_LOG ?? "./fake-anthropic.log.jsonl";
mkdirSync(SHOTS, { recursive: true });
const sql = (q) => execSync(`psql "${DB}" -At -c "${q.replace(/"/g, '\\"')}"`).toString().trim();
let failures = 0;
const check = (c, m) => { console.log(`${c ? "  ✓" : "  ✗"} ${m}`); if (!c) failures++; };
const fakeRequests = () => readFileSync(FAKE_LOG, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));

const browser = await chromium.launch();
const ctx = await browser.newContext({ ...devices["iPhone 15 Pro"], locale: "es-ES", timezoneId: "Europe/Madrid" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const text = async () => (await page.locator("main").innerText()).replace(/[  ]/g, " ");
const ready = async (path) => { await page.goto(`${BASE}${path}`); await page.locator("main h1").waitFor(); };

async function signup(prefix) {
  const email = `${prefix}-${Date.now()}@test.local`;
  await page.goto(`${BASE}/login`);
  await page.getByRole("button", { name: "¿Primera vez? Crear cuenta" }).click();
  await page.getByLabel("Nombre").fill("Vasyl"); await page.getByLabel("Email").fill(email); await page.getByLabel("Contraseña").fill("password-123");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await page.waitForURL(`${BASE}/`);
  return sql(`select id from auth.users where email='${email}'`);
}

// ---------------------------------------------------------------- user B (other user's data must never leak)
const otherUid = await signup("ai-other");
const otherConv = randomUUID();
const todaySql = "(now() at time zone 'Europe/Madrid')::date";
sql(`insert into public.food_entries (user_id, eaten_on, name, quantity, grams, kcal) values ('${otherUid}', ${todaySql}, 'ComidaSecretaDeOtro', 1, 100, 9999)`);
sql(`insert into public.ai_conversations (id, user_id, title) values ('${otherConv}', '${otherUid}', 'conv de otro')`);
await ctx.clearCookies();

// ---------------------------------------------------------------- user A
const uid = await signup("ai");
const q = (s) => sql(s.replaceAll(":uid", `'${uid}'`));
q(`insert into public.food_entries (user_id, eaten_on, meal, name, quantity, grams, kcal, protein_g) values (:uid, ${todaySql}, 'lunch', 'Pollo con arroz', 1, 400, 523, 41)`);
q(`insert into public.food_entries (user_id, eaten_on, meal, name, quantity, grams, kcal, protein_g) values (:uid, ${todaySql} - 7, 'lunch', 'Pasta', 1, 300, 400, 15)`);
q(`insert into public.body_weights (user_id, measured_on, weight_kg) values (:uid, ${todaySql}, 80.4)`);
q(`insert into public.transactions (user_id, kind, amount, occurred_on, description) values (:uid, 'expense', 42.5, ${todaySql}, 'Super')`);

console.log("Statistics");
await ready("/stats?p=week");
let t = await text();
check(/estadísticas/i.test(t) && /nutrición/i.test(t), "stats page renders sections");
check(/Calorías medias[\s\S]{0,40}?523/.test(t), "this week avg kcal = 523 (per logged day)");
check(/Último peso\s*80,4/.test(t), "last weight 80,4 kg");
check(/Gastos\s*42,50/.test(t), "expenses 42,50 €");
await page.screenshot({ path: `${SHOTS}/p4-stats.png` });
await page.getByRole("link", { name: "Informe" }).click();
await page.waitForURL(/\/stats\/report/);
await page.locator("main h1").waitFor();
t = await text();
check(t.includes("523"), "report shows the same figures");
const csv = await page.request.get(`${BASE}/api/stats/export?from=2026-01-01&to=2026-12-31`);
const csvText = await csv.text();
check(csv.status() === 200 && csvText.includes("Calorías medias") && !csvText.includes("9999"), "CSV export works and has no other-user data");
const bad = await page.request.get(`${BASE}/api/stats/export?from=2020-01-01&to=2026-12-31`);
check(bad.status() !== 200 || !(await bad.text()).includes("9999"), "oversized range does not leak");

console.log("Assistant: entry points");
await ready("/more");
await page.getByRole("link", { name: /Asistente IA/ }).click();
await page.waitForURL(`${BASE}/assistant`);
await page.locator("main h1").waitFor();
check((await text()).includes("Pregúntame sobre tus registros"), "empty state with suggestions");

console.log("Assistant: tool call over real data, streamed");
await page.getByRole("button", { name: "¿Cuánta proteína me falta hoy?" }).click();
await page.getByText("Dato de kcal recibido").waitFor({ timeout: 30000 });
await page.getByRole("button", { name: "Enviar" }).waitFor({ timeout: 30000 });
t = await text();
check(t.includes("**") === false && t.includes("Dato de kcal recibido: 523"), "reply rendered (markdown) with the user's real figure 523");
check(/\/assistant\?c=[0-9a-f-]{36}$/.test(page.url()), "URL points to the new conversation");
const convId = new URL(page.url()).searchParams.get("c");
let reqs = fakeRequests();
const r1 = reqs.at(-2).body, r2 = reqs.at(-1).body;
check(reqs.at(-1).headers["anthropic-beta"]?.includes("server-side-fallback-2026-07-01"), "fallback beta header sent");
check(r1.model === "claude-opus-5-5" && r1.output_config?.effort === "medium" && !r1.thinking, "model claude-opus-5-5, effort medium, adaptive default");
check(r1.system[0].cache_control?.type === "ephemeral" && r1.system[1].text.includes("Hoy es"), "cached instructions + volatile context");
check(r1.tools.length === 9 && !r1.tools.some((x) => x.name === "negocio") && r1.tools.every((x) => x.eager_input_streaming === true), "9 read-only tools (business tool off for this account), eager input streaming");
const toolResult = JSON.stringify(r2.messages.at(-1).content);
check(toolResult.includes("523") && !toolResult.includes("9999") && !toolResult.includes("ComidaSecretaDeOtro"), "tool result has own data only (RLS)");
check(!JSON.stringify(reqs).includes(uid), "user id never sent to the provider");
check(q(`select count(*) from ai_messages where user_id=:uid and conversation_id='${convId}'`) === "2", "user + assistant messages persisted");
check(q(`select provider || '/' || model || '/' || (tool_data->'tools'->0->>'name') from ai_messages where user_id=:uid and role='assistant'`) === "anthropic/claude-opus-5-5/resumen_dia", "provider, model and tool usage stored");
await page.screenshot({ path: `${SHOTS}/p4-assistant.png` });

console.log("Assistant: parallel tools + history");
await page.getByLabel("Mensaje para el asistente").fill("Resume mi semana");
await page.getByLabel("Mensaje para el asistente").press("Enter");
await page.getByText("He consultado 2 herramienta(s)").waitFor({ timeout: 30000 });
reqs = fakeRequests();
const followUp = reqs.at(-2).body;
check(followUp.messages.length === 3 && followUp.messages[0].content === "¿Cuánta proteína me falta hoy?", "history sent with prior turns");
check(reqs.at(-1).body.messages.at(-1).content.filter((b) => b.type === "tool_result").length === 2, "both parallel results in ONE user message");

console.log("Assistant: invalid tool input is rejected, not executed");
await page.getByLabel("Mensaje para el asistente").fill("Consulta inválida");
await page.getByRole("button", { name: "Enviar" }).click();
await page.getByText("La consulta falló").waitFor({ timeout: 30000 });
check((await text()).includes("Entrada no válida"), "zod validation error returned to the model");

console.log("Assistant: reload keeps the conversation");
await page.reload();
await page.locator("main h1").waitFor();
t = await text();
check(t.includes("Resume mi semana") && t.includes("He consultado 2 herramienta(s)"), "conversation reloads from the database");

console.log("Assistant: stop mid-stream");
await page.getByLabel("Mensaje para el asistente").fill("Respuesta lenta por favor");
await page.getByRole("button", { name: "Enviar" }).click();
await page.getByText("Respuesta larga").first().waitFor({ timeout: 30000 });
await page.getByRole("button", { name: "Detener respuesta" }).click();
await page.getByText("(Detenido.)").waitFor({ timeout: 10000 });
check(true, "stop button interrupts the stream");

console.log("Assistant: security and limits (API)");
const post = (body) => page.request.post(`${BASE}/api/assistant`, { data: body, failOnStatusCode: false });
const cid = randomUUID();
const other = await post({ conversationId: otherConv, clientId: randomUUID(), message: "hola" });
check(other.status() === 404, "another user's conversation → 404");
const first = await post({ conversationId: convId, clientId: cid, message: "hola" });
await first.text();
const dup = await post({ conversationId: convId, clientId: cid, message: "hola" });
check(first.status() === 200 && dup.status() === 409, "same client_id twice → stored once (409)");
check(q(`select count(*) from ai_messages where user_id=:uid and client_id='${cid}'`) === "1", "no duplicate row");
const tooLong = await post({ clientId: randomUUID(), message: "x".repeat(4001) });
check(tooLong.status() === 400, "message over 4000 chars → 400");
q(`insert into ai_messages (user_id, conversation_id, role, content) select :uid, '${convId}', 'user', 'relleno' from generate_series(1, 30)`);
const limited = await post({ conversationId: convId, clientId: randomUUID(), message: "hola" });
check(limited.status() === 429, "31st message within the hour → 429");
const anon = await browser.newContext();
const anonRes = await anon.request.post(`${BASE}/api/assistant`, { data: { clientId: cid, message: "hola" }, failOnStatusCode: false });
check(anonRes.status() === 401, "anonymous → 401");
await anon.close();

console.log("Assistant: history + delete");
await ready("/assistant/history");
t = await text();
check(/1 conversaciones/i.test(t), "history lists own conversation only");
check(!t.includes("conv de otro"), "other user's conversation not listed");
await page.getByRole("button", { name: /Eliminar conversación/ }).click();
await page.getByRole("button", { name: "Eliminar", exact: true }).click();
await page.getByRole("status").filter({ hasText: "Conversación eliminada" }).first().waitFor({ timeout: 15000 });
check(q(`select count(*) from ai_messages where user_id=:uid`) === "0", "deleting a conversation deletes its messages");
await page.screenshot({ path: `${SHOTS}/p4-history.png` });

check(errors.length === 0, `no console errors${errors.length ? `: ${errors.slice(0, 3).join(" | ")}` : ""}`);
await browser.close();
console.log(failures ? `\n${failures} FAILED` : "\nALL PASSED");
process.exit(failures ? 1 : 0);
