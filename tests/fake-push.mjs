// TEST DOUBLE ONLY — stands in for a browser push service (APNs/FCM web push
// endpoint) so the reminder pipeline can be tested end to end.
// node tests/fake-push.mjs <port> <cert.pem> <key.pem> <logFile>
// Endpoints: /push/<anything> → 201 Created; /push/gone → 410 Gone.
import { createServer } from "node:https";
import { readFileSync, appendFileSync, writeFileSync } from "node:fs";

const [port = "4443", cert, key, log = "./fake-push.log.jsonl"] = process.argv.slice(2);
writeFileSync(log, "");
createServer({ cert: readFileSync(cert), key: readFileSync(key) }, async (req, res) => {
  let size = 0;
  for await (const c of req) size += c.length;
  appendFileSync(log, JSON.stringify({ url: req.url, method: req.method, size, encoding: req.headers["content-encoding"], ttl: req.headers.ttl, auth: (req.headers.authorization ?? "").slice(0, 8) }) + "\n");
  res.writeHead(req.url === "/push/gone" ? 410 : 201).end();
}).listen(Number(port), "127.0.0.1", () => console.log(`fake push on ${port}`));
