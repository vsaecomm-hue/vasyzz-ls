"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActionContext } from "@/features/profile/queries";
import { authedClient } from "@/lib/auth";
import { type ActionResult, fail, formToObject, handleError, ok, zClientId, zDate, zNum, zOptNum, zodFail } from "@/lib/actions";

const refresh = () => revalidatePath("/", "layout");
const id = z.uuid();
const money = (n: number) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------------------
// Transactions (edit — create lives in logging/actions.addTransaction)
// ---------------------------------------------------------------------------
const txnSchema = z.object({
  id,
  kind: z.enum(["income", "expense"]),
  amount: zNum(0.01, 99_999_999, "Importe no válido"),
  category_id: id.optional(),
  description: z.string().max(200).optional(),
  day: zDate,
});

export async function updateTransaction(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = txnSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  try {
    const { supabase } = await authedClient();
    const { error } = await supabase
      .from("transactions")
      .update({ kind: v.kind, amount: money(v.amount), category_id: v.category_id ?? null, description: v.description ?? null, occurred_on: v.day })
      .eq("id", v.id);
    if (error) throw error;
    refresh();
    return ok("Movimiento actualizado");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Categories + monthly budgets
// ---------------------------------------------------------------------------
const categorySchema = z.object({
  id: id.optional(),
  kind: z.enum(["income", "expense"]),
  name: z.string().trim().min(1, "Nombre obligatorio").max(60),
  monthly_budget: zOptNum(0, 10_000_000),
});

export async function saveCategory(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = categorySchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const { id: catId, ...v } = parsed.data;
  try {
    const { user, supabase } = await authedClient();
    const row = { ...v, monthly_budget: v.kind === "expense" && v.monthly_budget ? money(v.monthly_budget) : null };
    const res = catId
      ? await supabase.from("finance_categories").update(row).eq("id", catId)
      : await supabase.from("finance_categories").insert({ ...row, user_id: user.id });
    if (res.error?.code === "23505") return fail("Ya existe una categoría con ese nombre.", { name: "Duplicada" });
    if (res.error) throw res.error;
    refresh();
    return ok(catId ? "Categoría actualizada" : "Categoría creada");
  } catch (e) {
    return handleError(e);
  }
}

export async function archiveCategory(categoryId: string): Promise<ActionResult> {
  if (!id.safeParse(categoryId).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    // Archived, not deleted: past transactions keep their category.
    const { error } = await supabase.from("finance_categories").update({ archived: true }).eq("id", categoryId);
    if (error) throw error;
    refresh();
    return ok("Categoría archivada (tus movimientos la conservan)");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Subscriptions
// ---------------------------------------------------------------------------
const subscriptionSchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(1, "Nombre obligatorio").max(80),
  amount: zNum(0.01, 1_000_000, "Importe no válido"),
  billing_cycle: z.enum(["weekly", "monthly", "quarterly", "yearly"]),
  next_charge_on: zDate.optional(),
  category_id: id.optional(),
  active: z.enum(["on"]).optional(),
});

export async function saveSubscription(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = subscriptionSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const { id: subId, active, ...v } = parsed.data;
  try {
    const { user, supabase } = await authedClient();
    const row = { ...v, amount: money(v.amount), next_charge_on: v.next_charge_on ?? null, category_id: v.category_id ?? null, active: subId ? active === "on" : true };
    const res = subId
      ? await supabase.from("subscriptions").update(row).eq("id", subId)
      : await supabase.from("subscriptions").insert({ ...row, user_id: user.id });
    if (res.error) throw res.error;
    refresh();
    return ok(subId ? "Suscripción actualizada" : "Suscripción añadida");
  } catch (e) {
    return handleError(e);
  }
}

export async function chargeSubscription(subscriptionId: string, clientId: string): Promise<ActionResult> {
  if (!id.safeParse(subscriptionId).success || !zClientId.safeParse(clientId).success) return fail("Solicitud no válida");
  try {
    const { supabase, today } = await getActionContext();
    const { data, error } = await supabase.rpc("charge_subscription", { p_subscription_id: subscriptionId, p_day: today, p_client_id: clientId });
    if (error?.code === "P0002") return fail("La suscripción ya no existe.");
    if (error) throw error;
    refresh();
    return ok(data ? "Cobro registrado como gasto" : "Ese cobro ya estaba registrado");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Savings pots (Bali 2027, Ahorro personal, Tecnología, Capital de negocio…)
// ---------------------------------------------------------------------------
const slugify = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "hucha";

const goalSchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(1, "Nombre obligatorio").max(60),
  target_amount: zOptNum(1, 100_000_000, "Importe no válido"),
  target_date: zDate.optional(),
});

export async function saveSavingsGoal(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = goalSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const { id: goalId, ...v } = parsed.data;
  try {
    const { user, supabase } = await authedClient();
    const row = { name: v.name, target_amount: v.target_amount ? money(v.target_amount) : null, target_date: v.target_date ?? null };
    let res;
    if (goalId) {
      res = await supabase.from("savings_goals").update(row).eq("id", goalId);
    } else {
      const { count } = await supabase.from("savings_goals").select("id", { count: "exact", head: true });
      res = await supabase.from("savings_goals").insert({ ...row, user_id: user.id, slug: `${slugify(v.name)}-${Date.now().toString(36).slice(-4)}`, position: count ?? 0 });
    }
    if (res.error) throw res.error;
    refresh();
    return ok(goalId ? "Hucha actualizada" : "Hucha creada");
  } catch (e) {
    return handleError(e);
  }
}

export async function archiveSavingsGoal(goalId: string): Promise<ActionResult> {
  if (!id.safeParse(goalId).success) return fail("Solicitud no válida");
  try {
    const { supabase } = await authedClient();
    const { error } = await supabase.from("savings_goals").update({ archived: true }).eq("id", goalId);
    if (error) throw error;
    refresh();
    return ok("Hucha archivada (su historial se conserva)");
  } catch (e) {
    return handleError(e);
  }
}

const movementSchema = z.object({
  client_id: zClientId,
  goal_id: id,
  direction: z.enum(["deposit", "withdraw"]),
  amount: zNum(0.01, 100_000_000, "Importe no válido"),
  day: zDate,
  note: z.string().max(200).optional(),
});

export async function addSavingsMovement(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = movementSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  try {
    const { user, supabase, today } = await getActionContext();
    if (v.day > today) return fail("No puedes usar una fecha futura.", { day: "Fecha futura" });
    if (v.direction === "withdraw") {
      const { data } = await supabase.from("v_savings_balance").select("balance").eq("goal_id", v.goal_id).maybeSingle();
      if (!data || Number(data.balance) < v.amount) return fail("No puedes retirar más de lo que hay en la hucha.", { amount: `Saldo: ${Number(data?.balance ?? 0).toFixed(2)} €` });
    }
    const { error } = await supabase.from("savings_movements").upsert(
      { user_id: user.id, client_id: v.client_id, goal_id: v.goal_id, amount: money(v.direction === "deposit" ? v.amount : -v.amount), occurred_on: v.day, note: v.note ?? null },
      { onConflict: "user_id,client_id", ignoreDuplicates: true },
    );
    if (error) throw error;
    refresh();
    return ok(v.direction === "deposit" ? "Aportación guardada" : "Retirada guardada");
  } catch (e) {
    return handleError(e);
  }
}
