import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_BYTES = 256 * 1024;

/**
 * Apple Health → VASYZZ LS, via an iOS Shortcut (Atajos).
 * POST with `Authorization: Bearer <personal token>` and JSON:
 *   { "days": [ { "date": "2026-11-28", "steps": 8423, "active_kcal": 512,
 *                 "distance_km": 6.1, "resting_hr": 58, "weight_kg": 80.4,
 *                 "body_fat_pct": 15.2, "sleep_minutes": 432 } ] }
 * A single day may also be sent as the object itself (no "days" array).
 * Idempotent: sending the same day again updates it; manual entries win.
 */
export async function POST(request: NextRequest) {
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token.startsWith("vls_")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "not_configured" }, { status: 503 });

  const text = await request.text();
  if (text.length > MAX_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  const payload = { days: Array.isArray(body.days) ? body.days.map((d) => (d && typeof d === "object" ? normalizeShortcut(d as Record<string, unknown>) : d)) : [normalizeShortcut(body)] };

  const { data, error } = await admin.rpc("ingest_health", { p_token: token, p_payload: payload as never });
  if (error) {
    if (error.code === "28000") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    if (error.code === "22023" || error.code === "23514" || error.code === "22P02" || error.code === "22007" || error.code === "22008") {
      return NextResponse.json({ error: "invalid_data", detail: error.message }, { status: 400 });
    }
    console.error("[ingest]", error.code, error.message);
    return NextResponse.json({ error: "ingest_failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, saved: data });
}

/** Shortcuts send numbers as strings with a decimal comma in Spanish locale. */
function normalizeShortcut(d: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(d)) {
    if (v === "" || v === null || v === undefined) continue;
    out[k] = typeof v === "string" && k !== "date" ? v.replace(/\s/g, "").replace(",", ".") : v;
  }
  return out;
}
