import "server-only";
import { getUserContext } from "@/features/profile/queries";

export type WidgetKey =
  | "nutrition" | "activity" | "training" | "weight" | "sleep" | "water"
  | "finance" | "goals" | "habits" | "business" | "tasks";

/** Shape returned by public.get_overview(day). Numbers come straight from stored rows. */
export type Overview = {
  day: string;
  targets: {
    kcal: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null;
    water_ml: number | null; steps: number | null; sleep_hours: number | null;
    target_weight_kg: number | null; workouts_per_week: number | null;
    english_minutes_week: number | null; monthly_savings: number | null;
  } | null;
  profile: { display_name: string | null; currency: string; timezone: string } | null;
  nutrition: { kcal: number; protein_g: number; carbs_g: number; fat_g: number; entries: number };
  kcal_7d: { day: string; kcal: number }[];
  water_ml: number;
  activity: { steps: number | null; distance_km: number | null; active_kcal: number | null; active_minutes: number | null; cardio_min: number };
  sleep: { duration_min: number; quality: number | null; night_of: string } | null;
  weight: {
    latest: { weight_kg: number; measured_on: string } | null;
    avg_7d: number | null;
    avg_prev_7d: number | null;
    series: { day: string; weight_kg: number }[];
  };
  training: { today: number; week: number; month: number; last: { name: string; performed_on: string; duration_min: number | null } | null };
  finance: { income: number; expense: number; balance: number; expense_today: number; savings_total: number; saved_this_month: number };
  goals: { active: number; items: { id: string; title: string; period: string; period_end: string; target_value: number | null; current_value: number; unit: string | null }[] };
  tasks: { pending: number; overdue: number; done_today: number; items: { id: string; title: string; due_on: string | null; priority: number }[] };
  habits: { total: number; done: number };
  business: { orders: number; net_revenue: number; gross_profit: number; ad_spend: number; net_profit: number };
  widgets: { key: WidgetKey; visible: boolean }[];
};

export async function getOverview() {
  const ctx = await getUserContext();
  const { data, error } = await ctx.supabase.rpc("get_overview", { p_day: ctx.today });
  if (error) throw new Error(`No se pudo cargar el resumen (${error.code ?? "error"})`);
  return { overview: data as unknown as Overview, ctx };
}
