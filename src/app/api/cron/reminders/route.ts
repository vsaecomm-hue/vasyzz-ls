import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { pushConfigured, sendPush } from "@/lib/push";

export const maxDuration = 60;

function authorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  if (!secret || secret.length < 24) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Sends due reminders. Called every 5 minutes by a scheduler (Supabase
 * pg_cron + pg_net, see README) with `Authorization: Bearer CRON_SECRET`.
 * Each reminder is claimed in the database before sending, so overlapping
 * runs never notify twice.
 */
async function run(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin || !pushConfigured()) return NextResponse.json({ error: "not_configured" }, { status: 503 });

  const { data: due, error } = await admin.rpc("claim_due_reminders", {});
  if (error) {
    console.error("[cron] claim", error.message);
    return NextResponse.json({ error: "claim_failed" }, { status: 500 });
  }
  if (!due?.length) return NextResponse.json({ reminders: 0, sent: 0 });

  const users = [...new Set(due.map((d) => d.user_id))];
  const { data: subs } = await admin.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth").in("user_id", users);
  let sent = 0;
  const gone: string[] = [];
  const used: string[] = [];
  for (const r of due) {
    const targets = (subs ?? []).filter((s) => s.user_id === r.user_id);
    if (!targets.length) continue;
    const res = await sendPush(targets, { title: r.title, body: r.body, url: r.url, tag: `reminder-${r.reminder_id}` });
    sent += res.sent.length;
    gone.push(...res.gone);
    used.push(...res.sent);
  }
  if (gone.length) await admin.from("push_subscriptions").delete().in("id", [...new Set(gone)]);
  if (used.length) await admin.from("push_subscriptions").update({ last_used_at: new Date().toISOString() }).in("id", [...new Set(used)]);
  return NextResponse.json({ reminders: due.length, sent, removed: gone.length });
}

export const GET = run;
export const POST = run;
