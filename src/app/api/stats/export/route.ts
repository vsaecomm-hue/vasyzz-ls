import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TZ, todayISO } from "@/lib/dates";
import { buildSections } from "@/features/stats/metrics";
import { getComparison, resolvePeriod } from "@/features/stats/queries";

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? "" : String(v);
  // Quote, escape quotes, and neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("timezone, show_business").eq("user_id", user.id).maybeSingle();
  const today = todayISO(profile?.timezone ?? DEFAULT_TZ);
  const sp = Object.fromEntries(request.nextUrl.searchParams.entries());
  const period = resolvePeriod({ ...sp, p: "custom" }, today);
  try {
    const { now, before, prev } = await getComparison(supabase, period, today);
    const rows = [["seccion", "metrica", `valor ${period.from}..${period.to}`, `valor ${prev.from}..${prev.to}`, "nota"]];
    for (const s of buildSections(now, before, { business: profile?.show_business ?? false })) for (const r of s.rows) rows.push([s.title, r.label, r.now === null ? "" : String(r.now), r.prev === null ? "" : String(r.prev), r.note ?? ""]);
    const csv = "﻿" + rows.map((r) => r.map(csvCell).join(";")).join("\r\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="vasyzz-ls-estadisticas-${period.from}_${period.to}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "export_failed" }, { status: 500 });
  }
}
