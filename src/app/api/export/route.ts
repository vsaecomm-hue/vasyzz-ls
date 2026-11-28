import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Every user-owned table. Queried with the user's own client, so RLS
// guarantees the export only ever contains the caller's rows.
const TABLES = [
  "profiles", "user_targets", "dashboard_widgets", "integrations", "reminders",
  "foods", "food_entries", "saved_meals", "saved_meal_items",
  "activity_days", "cardio_sessions", "body_weights", "body_measurements", "progress_photos",
  "sleep_logs", "water_logs", "supplements", "supplement_logs",
  "routines", "routine_exercises", "workouts", "workout_exercises", "workout_sets",
  "finance_categories", "subscriptions", "transactions", "savings_goals", "savings_movements",
  "biz_suppliers", "biz_products", "biz_orders", "biz_order_items", "biz_campaigns", "biz_ad_spend", "biz_expenses",
  "goals", "tasks", "events", "habits", "habit_logs",
  "english_sessions", "english_journal", "english_vocab",
  "ai_conversations", "ai_messages",
] as const;

const PAGE = 1000;

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const supabase = await createClient();

  const data: Record<string, unknown[]> = {};
  for (const table of TABLES) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data: page, error } = await supabase.from(table).select("*").range(from, from + PAGE - 1);
      if (error) return NextResponse.json({ error: `export_failed:${table}` }, { status: 500 });
      rows.push(...(page ?? []));
      if (!page || page.length < PAGE) break;
    }
    data[table] = rows;
  }
  // User-created exercises only (the global library is not personal data).
  const { data: exercises } = await supabase.from("exercises").select("*").not("user_id", "is", null);
  data.exercises = exercises ?? [];

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify({ app: "VASYZZ LS", format: 1, exported_at: new Date().toISOString(), user_id: user.id, data }, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="vasyzz-ls-export-${stamp}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
