// TEST DOUBLE ONLY — never used by the app at runtime.
// Speaks the Messages API streaming protocol so the assistant's tool loop,
// route, persistence and UI can be tested end to end without a real key.
// Start: node tests/fake-anthropic.mjs [port] [logFile]
// Then run the app with ANTHROPIC_BASE_URL=http://127.0.0.1:<port> ANTHROPIC_API_KEY=test-key
import { createServer } from "node:http";
import { appendFileSync, writeFileSync } from "node:fs";

const PORT = Number(process.argv[2] ?? 4010);
const LOG = process.argv[3] ?? "./fake-anthropic.log.jsonl";
writeFileSync(LOG, "");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;

createServer(async (req, res) => {
  let body = "";
  for await (const c of req) body += c;
  if (req.method !== "POST" || !req.url.startsWith("/v1/messages")) {
    res.writeHead(404).end();
    return;
  }
  const json = JSON.parse(body);
  appendFileSync(LOG, JSON.stringify({ url: req.url, headers: { "x-api-key": req.headers["x-api-key"], "anthropic-beta": req.headers["anthropic-beta"] }, body: json }) + "\n");

  res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
  const ev = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
  const id = `msg_${++n}`;
  ev("message_start", { message: { id, type: "message", role: "assistant", model: json.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 100, output_tokens: 1 } } });

  const last = json.messages.at(-1);
  const question = typeof last.content === "string" ? last.content : null;
  const sendText = async (text, idx = 0, delay = 15) => {
    ev("content_block_start", { index: idx, content_block: { type: "text", text: "" } });
    for (const part of text.match(/.{1,12}/gs) ?? []) {
      ev("content_block_delta", { index: idx, delta: { type: "text_delta", text: part } });
      await sleep(delay);
    }
    ev("content_block_stop", { index: idx });
  };
  const sendTools = (calls) => {
    calls.forEach(([name, input], i) => {
      ev("content_block_start", { index: i, content_block: { type: "tool_use", id: `toolu_${n}_${i}`, name, input: {} } });
      ev("content_block_delta", { index: i, delta: { type: "input_json_delta", partial_json: JSON.stringify(input) } });
      ev("content_block_stop", { index: i });
    });
  };
  const end = (stop_reason) => {
    ev("message_delta", { delta: { stop_reason, stop_sequence: null }, usage: { output_tokens: 20 } });
    ev("message_stop", {});
    res.end();
  };

  if (question !== null) {
    const q = question.toLowerCase();
    const today = /Hoy es \S+ (\d{4}-\d{2}-\d{2})/.exec(json.system.map((s) => s.text).join("\n"))?.[1];
    if (q.includes("proteína")) { sendTools([["resumen_dia", {}]]); return end("tool_use"); }
    if (q.includes("semana")) { sendTools([["estadisticas_periodo", { desde: today, hasta: today }], ["registros_comida", { desde: today, hasta: today }]]); return end("tool_use"); }
    if (q.includes("inválida")) { sendTools([["registros_comida", { desde: "ayer", hasta: today }]]); return end("tool_use"); }
    if (q.includes("lent")) { await sendText("Respuesta larga ".repeat(80), 0, 120); return end("end_turn"); }
    await sendText("Hola. ¿Sobre qué datos quieres preguntar?");
    return end("end_turn");
  }

  // Tool results came back: summarise what was received, so tests can see data flow.
  const results = last.content.filter((b) => b.type === "tool_result");
  const errors = results.filter((b) => b.is_error).map((b) => b.content);
  const all = results.flatMap((r) => [...String(r.content).matchAll(/"kcal":\s*([\d.]+)/g)].map((m) => Number(m[1])));
  const kcal = all.length ? Math.max(...all) : null;
  const text = errors.length
    ? `La consulta falló: ${errors.join(" | ")}`
    : `He consultado **${results.length}** herramienta(s). Dato de kcal recibido: **${kcal ?? "ninguno"}**.\n\n- Punto uno\n- Punto dos`;
  await sendText(text);
  end("end_turn");
}).listen(PORT, "127.0.0.1", () => console.log(`fake anthropic on ${PORT}`));
