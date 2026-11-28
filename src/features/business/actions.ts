"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActionContext } from "@/features/profile/queries";
import { authedClient } from "@/lib/auth";
import { type ActionResult, fail, formToObject, handleError, ok, zClientId, zDate, zNum, zOptNum, zodFail } from "@/lib/actions";

const refresh = () => revalidatePath("/", "layout");
const id = z.uuid();
const m2 = (n: number) => Math.round(n * 100) / 100;
const PLATFORMS = ["meta", "tiktok", "google", "other"] as const;

// ---------------------------------------------------------------------------
// Products & suppliers
// ---------------------------------------------------------------------------
const productSchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(1, "Nombre obligatorio").max(160),
  sku: z.string().trim().max(60).optional(),
  price: zOptNum(0, 1_000_000),
  unit_cost: zOptNum(0, 1_000_000),
  shipping_cost: zOptNum(0, 1_000_000),
  supplier_id: id.optional(),
  active: z.enum(["on"]).optional(),
});

export async function saveProduct(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = productSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const { id: pid, active, ...v } = parsed.data;
  try {
    const { user, supabase } = await authedClient();
    const row = {
      name: v.name, sku: v.sku ?? null, price: v.price ?? null, unit_cost: v.unit_cost ?? null,
      shipping_cost: v.shipping_cost ?? null, supplier_id: v.supplier_id ?? null, active: pid ? active === "on" : true,
    };
    const res = pid ? await supabase.from("biz_products").update(row).eq("id", pid) : await supabase.from("biz_products").insert({ ...row, user_id: user.id });
    if (res.error?.code === "23505") return fail("Ya tienes un producto con ese SKU.", { sku: "Duplicado" });
    if (res.error) throw res.error;
    refresh();
    return ok(pid ? "Producto actualizado" : "Producto creado");
  } catch (e) {
    return handleError(e);
  }
}

const supplierSchema = z.object({
  id: id.optional(),
  name: z.string().trim().min(1, "Nombre obligatorio").max(120),
  contact: z.string().max(200).optional(),
  website: z.string().max(300).optional(),
  notes: z.string().max(1000).optional(),
});

export async function saveSupplier(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = supplierSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const { id: sid, ...v } = parsed.data;
  try {
    const { user, supabase } = await authedClient();
    const row = { name: v.name, contact: v.contact ?? null, website: v.website ?? null, notes: v.notes ?? null };
    const res = sid ? await supabase.from("biz_suppliers").update(row).eq("id", sid) : await supabase.from("biz_suppliers").insert({ ...row, user_id: user.id });
    if (res.error) throw res.error;
    refresh();
    return ok(sid ? "Proveedor actualizado" : "Proveedor creado");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Orders. If a product + quantity is given and costs are left empty, the
// product's unit cost and shipping cost are used (stated in the UI).
// ---------------------------------------------------------------------------
const orderSchema = z.object({
  id: id.optional(),
  client_id: zClientId,
  ordered_on: zDate,
  order_number: z.string().trim().max(60).optional(),
  channel: z.enum(["shopify", "manual", "marketplace", "other"]),
  status: z.enum(["pending", "paid", "fulfilled", "refunded", "cancelled"]),
  revenue: zNum(0, 10_000_000, "Importe no válido"),
  refunds: zOptNum(0, 10_000_000),
  product_cost: zOptNum(0, 10_000_000),
  shipping_cost: zOptNum(0, 10_000_000),
  fees: zOptNum(0, 10_000_000),
  product_id: id.optional(),
  quantity: zOptNum(1, 10_000).pipe(z.number().int("Unidades enteras").optional()),
  note: z.string().max(500).optional(),
});

export async function saveOrder(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = orderSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  if ((v.refunds ?? 0) > v.revenue) return fail("Los reembolsos no pueden superar la facturación del pedido.", { refunds: "Mayor que la facturación" });
  try {
    const { user, supabase, today } = await getActionContext();
    if (v.ordered_on > today) return fail("No puedes registrar pedidos en el futuro.", { ordered_on: "Fecha futura" });
    const qty = v.quantity ?? 1;
    let product: { name: string; unit_cost: number | null; shipping_cost: number | null } | null = null;
    if (v.product_id) {
      const { data } = await supabase.from("biz_products").select("name, unit_cost, shipping_cost").eq("id", v.product_id).maybeSingle();
      product = data ? { name: data.name, unit_cost: data.unit_cost === null ? null : Number(data.unit_cost), shipping_cost: data.shipping_cost === null ? null : Number(data.shipping_cost) } : null;
    }
    const productCost = v.product_cost ?? (product?.unit_cost != null ? product.unit_cost * qty : 0);
    const shippingCost = v.shipping_cost ?? (product?.shipping_cost != null ? product.shipping_cost : 0);
    const row = {
      ordered_on: v.ordered_on, order_number: v.order_number ?? null, channel: v.channel, status: v.status,
      revenue: m2(v.revenue), refunds: m2(v.refunds ?? 0), product_cost: m2(productCost), shipping_cost: m2(shippingCost),
      fees: m2(v.fees ?? 0), note: v.note ?? null, source: "manual" as const,
    };

    let orderId = v.id;
    if (orderId) {
      const { error } = await supabase.from("biz_orders").update(row).eq("id", orderId);
      if (error) throw error;
      await supabase.from("biz_order_items").delete().eq("order_id", orderId);
    } else {
      const { data, error } = await supabase
        .from("biz_orders")
        .upsert({ ...row, user_id: user.id, client_id: v.client_id }, { onConflict: "user_id,client_id", ignoreDuplicates: true })
        .select("id")
        .maybeSingle();
      if (error) throw error;
      if (!data) return ok("Ese pedido ya estaba guardado");
      orderId = data.id;
    }
    if (product && v.product_id) {
      const { error } = await supabase.from("biz_order_items").insert({
        user_id: user.id, order_id: orderId, product_id: v.product_id, name: product.name, quantity: qty,
        unit_price: m2(v.revenue / qty), unit_cost: m2(productCost / qty),
      });
      if (error) throw error;
    }
    refresh();
    return ok(v.id ? "Pedido actualizado" : "Pedido guardado");
  } catch (e) {
    return handleError(e);
  }
}

// ---------------------------------------------------------------------------
// Advertising: one row per platform (+ optional campaign) per day; saving
// the same day again updates it instead of duplicating.
// ---------------------------------------------------------------------------
const adSchema = z.object({
  client_id: zClientId,
  platform: z.enum(PLATFORMS),
  campaign_id: id.optional(),
  day: zDate,
  spend: zNum(0, 10_000_000, "Importe no válido"),
  impressions: zOptNum(0, 1e9).pipe(z.number().int().optional()),
  clicks: zOptNum(0, 1e9).pipe(z.number().int().optional()),
  purchases: zOptNum(0, 1e7).pipe(z.number().int().optional()),
  attributed_revenue: zOptNum(0, 10_000_000),
});

export async function saveAdSpend(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = adSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  if (v.clicks !== undefined && v.impressions !== undefined && v.clicks > v.impressions) return fail("Hay más clics que impresiones.", { clicks: "Revisa los datos" });
  try {
    const { user, supabase, today } = await getActionContext();
    if (v.day > today) return fail("No puedes registrar gasto futuro.", { day: "Fecha futura" });
    // Unique per (platform, campaign, day): update if it already exists.
    let existing = supabase.from("biz_ad_spend").select("id").eq("platform", v.platform).eq("day", v.day);
    existing = v.campaign_id ? existing.eq("campaign_id", v.campaign_id) : existing.is("campaign_id", null);
    const { data: found } = await existing.maybeSingle();
    const row = {
      platform: v.platform, campaign_id: v.campaign_id ?? null, day: v.day, spend: m2(v.spend),
      impressions: v.impressions ?? null, clicks: v.clicks ?? null, purchases: v.purchases ?? null,
      attributed_revenue: v.attributed_revenue !== undefined ? m2(v.attributed_revenue) : null, source: "manual" as const,
    };
    const res = found
      ? await supabase.from("biz_ad_spend").update(row).eq("id", found.id)
      : await supabase.from("biz_ad_spend").upsert({ ...row, user_id: user.id, client_id: v.client_id }, { onConflict: "user_id,client_id", ignoreDuplicates: true });
    if (res.error) throw res.error;
    refresh();
    return ok(found ? "Publicidad del día actualizada" : "Gasto publicitario guardado");
  } catch (e) {
    return handleError(e);
  }
}

const campaignSchema = z.object({
  id: id.optional(),
  platform: z.enum(PLATFORMS),
  name: z.string().trim().min(1, "Nombre obligatorio").max(160),
  status: z.enum(["active", "paused", "ended"]),
  product_id: id.optional(),
});

export async function saveCampaign(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = campaignSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const { id: cid, ...v } = parsed.data;
  try {
    const { user, supabase } = await authedClient();
    const row = { ...v, product_id: v.product_id ?? null };
    const res = cid ? await supabase.from("biz_campaigns").update(row).eq("id", cid) : await supabase.from("biz_campaigns").insert({ ...row, user_id: user.id });
    if (res.error) throw res.error;
    refresh();
    return ok(cid ? "Campaña actualizada" : "Campaña creada");
  } catch (e) {
    return handleError(e);
  }
}

const expenseSchema = z.object({
  client_id: zClientId,
  occurred_on: zDate,
  category: z.enum(["apps", "tools", "samples", "content", "fees", "taxes", "other"]),
  amount: zNum(0.01, 10_000_000, "Importe no válido"),
  description: z.string().max(200).optional(),
});

export async function saveBizExpense(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = expenseSchema.safeParse(formToObject(formData));
  if (!parsed.success) return zodFail(parsed.error);
  const v = parsed.data;
  try {
    const { user, supabase, today } = await getActionContext();
    if (v.occurred_on > today) return fail("No puedes registrar gastos futuros.", { occurred_on: "Fecha futura" });
    const { error } = await supabase
      .from("biz_expenses")
      .upsert({ ...v, amount: m2(v.amount), description: v.description ?? null, user_id: user.id }, { onConflict: "user_id,client_id", ignoreDuplicates: true });
    if (error) throw error;
    refresh();
    return ok("Gasto del negocio guardado");
  } catch (e) {
    return handleError(e);
  }
}
