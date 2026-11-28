import "server-only";
import type { ServerClient } from "@/lib/supabase/server";
import { toNumber } from "@/lib/format";
import type { Category, Pot } from "./components";

export async function getCategories(supabase: ServerClient): Promise<Category[]> {
  const { data } = await supabase.from("finance_categories").select("id, name, kind, monthly_budget").eq("archived", false).order("name");
  return (data ?? []).map((c) => ({ ...c, monthly_budget: c.monthly_budget === null ? null : toNumber(c.monthly_budget) }));
}

export async function getPots(supabase: ServerClient): Promise<Pot[]> {
  const { data } = await supabase.from("v_savings_balance").select("goal_id, name, balance, target_amount, target_date").order("position");
  return (data ?? []).map((p) => ({
    goal_id: p.goal_id!, name: p.name!, balance: toNumber(p.balance),
    target_amount: p.target_amount === null ? null : toNumber(p.target_amount), target_date: p.target_date,
  }));
}

/** Monthly amount that a subscription represents (for totals). */
export function monthlyEquivalent(amount: number, cycle: string): number {
  return cycle === "weekly" ? (amount * 52) / 12 : cycle === "quarterly" ? amount / 3 : cycle === "yearly" ? amount / 12 : amount;
}

/** Months between two ISO dates (≥ 0, rounded up), for "save X €/month". */
export function monthsUntil(from: string, to: string): number {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return Math.max(0, (ty - fy) * 12 + (tm - fm));
}
