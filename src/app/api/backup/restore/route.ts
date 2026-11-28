import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;
const MAX_BYTES = 4 * 1024 * 1024;

/**
 * Restores a VASYZZ LS JSON export into the signed-in account. Never deletes
 * or overwrites existing records (except profile/targets settings), so it is
 * safe to run more than once. Photos are not part of the file.
 */
export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const len = Number(request.headers.get("content-length") ?? 0);
  if (len > MAX_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const text = await request.text();
  if (text.length > MAX_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("restore_backup", { p_data: json as never });
  if (error) {
    if (error.code === "22023") return NextResponse.json({ error: "not_an_export" }, { status: 400 });
    console.error("[restore]", error.code, error.message);
    return NextResponse.json({ error: "restore_failed", detail: error.code === "23503" ? "references" : undefined }, { status: 500 });
  }
  return NextResponse.json({ ok: true, result: data });
}
